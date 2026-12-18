// Hangar da Turma (curso de PPH na EACAR): um link só para a turma. Cada um entra com o próprio Google;
// quem tem o código do grupo (o mesmo dos Gastos) vê estudo, revisão, treino, materiais, gastos e o próprio diário de voo.
// Banco: gastosConvites/{codigo} (grupo e pessoas) e gastosMembros/{uid} (nome, e-mail, chave `pix` e o progresso do estudo em `estudo`).
// O Início mostra o que cada um deve e a quem (com a chave Pix para copiar), lido de gastos/{id} (contas em src/gastos/contas.js).
// Os PDFs ficam numa pasta do Google Drive do Juan compartilhada com a turma; aqui só vão os links.
// Revisão, treino e acessos vêm do Hangar CCOA (repo hangar-ccoa) por scripts/hangar-turma/gerar.py, sem os dados pessoais.
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signOut } from 'firebase/auth';
import { entrarGoogle, navegadorRuim, avisoNavegador, ligarAviso } from '../entrar-google.js';
import { getFirestore, doc, getDoc, setDoc, updateDoc, addDoc, deleteDoc, collection, onSnapshot, serverTimestamp, arrayUnion, deleteField, query, where } from 'firebase/firestore';
import { FIREBASE_CONFIG, ADMINS } from '../firebase-config.js';
import { FONIA, ALFABETO, NUMEROS, PALAVRAS_PADRAO, TRANSPONDER } from '../data/fonia.js';
import { METAR } from '../data/quiz-teoria.js';
import { DRIVE_PASTA, DRIVE } from './materiais.js';
import { telaTutoriais } from './tutoriais.js';
import { cartaoHoras, ligarHoras, sincronizarHoras } from './horas.js';
import { telaNavegacao, ligarNavegacao } from './navegacao.js';
import { telaPlanoVoo, ligarPlanoVoo } from './planovoo.js';
import { telaPesoBal, ligarPesoBal } from './pesobal.js';
import { telaApps, ligarApps } from './apps.js';
import { telaMateriais, ligarMateriais, cartaoEstudando, redesenharDivisao, abrirDivisao, divisaoParaReabrir, divisaoAberta } from './matestudo.js';
import { nomesOcupados, opcoesNomes, entrarComNome, erroNome } from '../gastos/nomes.js';
import { calcular, caixaPix, alertaAcertos, ligarPix, digitandoPix } from '../gastos/contas.js';
import { telaCompras, ligarCompras, digitandoCompras } from './compras.js';
import { telaAnotacoes, ligarAnotacoes, digitandoAnotacoes } from './anotacoes.js';
import { telaMeus, ligarMeus, ouvirMeus, digitandoMeus, vendoMeus, temNotaMeus, assentarMeus, irMeus, criarNotaMeus, arquivoMeus, urlArquivoMeus, baixarDriveMeus, copiaMeus, criarCopiaMeus, lerMarcasMeus, gravarMarcasMeus, drivePronto } from './meus.js';
import { telaProvas, ligarProvas, emProva, totalQuestoes } from './provas.js';
import { telaContrato } from './contrato.js';
import { telaFotos, ligarFotos } from './fotos.js';
import { telaGoa, ligarGoa, prepararSemVoo } from './goaficha.js';
import { telaTempo, ligarTempo, resumoInicio, definirChaveTurma } from './tempo.js';
import { montarConversor } from './conversor.js';
import { telaDuvidas, ligarDuvidas, digitandoDuvidas, pontoDuvidas } from './duvidas.js';
import { limpar, limparNome, linkSeguro, ligarMascaras } from '../entrada.js';

const app = initializeApp(FIREBASE_CONFIG), auth = getAuth(app), db = getFirestore(app);
auth.languageCode = 'pt';
const DADOS = { FONIA, ALFABETO, NUMEROS, PALAVRAS_PADRAO, TRANSPONDER, METAR };
const ARQ = Object.fromEntries(Object.entries(DRIVE).map(([k, id]) => [k, `https://drive.google.com/file/d/${id}/view`]));
const CHAVE_CODIGO = 'gastos-codigo';
function codigosDoExercicio(s){
  const out = new Set(), re = /([A-Z]{2,5})-?\s*(\d{1,2}(?:\s*\/\s*\d{1,2})*)/g;
  const txt = String(s || '').toUpperCase();
  let m; while ((m = re.exec(txt))) m[2].split('/').forEach((n) => out.add(m[1] + '-' + String(+n).padStart(2, '0')));
  if (/\bAVX\b/.test(txt)) out.add('AVX');
  return out;
}
const hmin = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
const FIP = {
 "titulo": "FIP · Programa de Instrução do PPH",
 "escola": "EACAR · PI PPH001 · módulo prático · etapa II · R22 (HMNC) · VFR",
 "totalHoras": 35,
 "fases": [
  {
   "n": 1,
   "nome": "Introdução ao voo e controle da aeronave",
   "missoes": [
    {
     "cod": "INCT-01",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "INCT-02",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "INCT-03",
     "tipo": "DC",
     "min": 60
    }
   ]
  },
  {
   "n": 2,
   "nome": "Treinamento de manobras e operação no solo",
   "missoes": [
    {
     "cod": "TMS-01",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "TMS-02",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "TMS-03",
     "tipo": "DC",
     "min": 60,
     "pousos": 5,
     "preparo": {
      "objetivo": "Controlar a aeronave perto do solo com consciência do espaço usado para deslocar. Já aplicando pouso e decolagem, indo para o pairado e saindo dele.",
      "pre": "Ter sido aprovado na TMS-02.",
      "exercicios": [
       "Pairado com o aluno assumindo todos os comandos",
       "Táxi aéreo: velocidade e altura precisas",
       "Efeito da direção e da intensidade do vento na atitude e na margem de controle",
       "Giro de 360° em torno da posição do piloto, do mastro e do rotor de cauda",
       "Clarear a área em quadrantes",
       "Deslocamento lateral e à ré, aproado com o vento",
       "Quadrado de proa constante e de proa variável"
      ],
      "tolerancias": [
       "Táxi: ±1 m do traçado · ±5° da proa · ±20% da altura",
       "Giro de 360°: rolamento ±5° · altitude ±100 ft"
      ],
      "bizus": [
       "5 pousos previstos nesta missão: é a de maior repetição da fase.",
       "Pedal e coletivo andam juntos: ao subir o coletivo, o nariz vai para a direita e pede pedal esquerdo.",
       "No deslocamento à ré e lateral o perigo é o rotor de cauda, que você não vê. Clareie a área em quadrantes ANTES, não durante.",
       "Perto do solo, excesso de passo derruba a RPM e pode dar guinada incontrolável para a direita (SN-42, traduzida no Hangar)."
      ],
      "video": "pairado R22 táxi aéreo giro no ponto instrução helicóptero"
     }
    }
   ]
  },
  {
   "n": 3,
   "nome": "Treinamento de manobras em voo e aproximações",
   "missoes": [
    {
     "cod": "TMA-01",
     "tipo": "DC",
     "min": 60,
     "pousos": 10,
     "preparo": {
      "objetivo": "Aplicar o que veio das fases anteriores nos limites operacionais e na relação entre atitude e potência, em manobras em voo e nas aproximações.",
      "pre": "Ter sido aprovado na TMS-03.",
      "exercicios": [
       "Transição do pairado para a subida e da aproximação para o pairado",
       "Clarear a área",
       "Efeito solo e sustentação de deslocamento",
       "Efeitos do vento na transição, de e para o pairado",
       "Aproximação normal: rampa, potência, atitude e proa alinhada",
       "Decolagem vertical e cheque do pairado",
       "Riscos da movimentação lateral ou à ré próximo ao solo"
      ],
      "tolerancias": [
       "10 pousos previstos: a missão de mais repetição do curso até aqui."
      ],
      "bizus": [
       "A aproximação normal é o coração da missão: interceptar a rampa, manter o ângulo, e reconhecer a perda da sustentação de deslocamento no fim.",
       "Ao perder a translacional na final, o rotor rende menos: vai precisar de MAIS coletivo, e logo de mais pedal esquerdo.",
       "A ficha chama de LTE o efeito do vento no rotor de cauda. Cuidado: a SN-42 da Robinson diz que o rotor de cauda dela dificilmente sofre LTE, e que o nome certo é guinada inesperada, por pedal insuficiente. Vale conhecer as duas versões antes do briefing.",
       "Efeito solo: dentro dele precisa de menos potência; ao sair, precisa de mais. Em dia quente e com peso é onde falta margem."
      ],
      "video": "aproximação normal helicóptero R22 efeito solo sustentação translacional"
     }
    },
    {
     "cod": "TMA-02",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "TMA-03",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "TMA-04",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "TMA-05",
     "tipo": "DC",
     "min": 60
    }
   ]
  },
  {
   "n": 4,
   "nome": "Procedimentos avançados e de emergência",
   "missoes": [
    {
     "cod": "PE-01",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "PE-02",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "PE-03",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "PE-04",
     "tipo": "DC",
     "min": 60
    }
   ]
  },
  {
   "n": 5,
   "nome": "Treinamento de voo noturno",
   "missoes": [
    {
     "cod": "NOT-01",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "NOT-02",
     "tipo": "DC",
     "min": 60
    },
    {
     "cod": "NOT-03",
     "tipo": "DC",
     "min": 60
    }
   ]
  },
  {
   "n": 6,
   "nome": "Treinamento de voo solo",
   "missoes": [
    {
     "cod": "SOLO-01",
     "tipo": "DC",
     "min": 60,
     "endosso": true
    },
    {
     "cod": "SOLO-02",
     "tipo": "SOLO",
     "min": 60
    },
    {
     "cod": "SOLO-03",
     "tipo": "SOLO",
     "min": 60
    },
    {
     "cod": "SOLO-04",
     "tipo": "SOLO",
     "min": 60
    },
    {
     "cod": "SOLO-05",
     "tipo": "SOLO",
     "min": 60
    },
    {
     "cod": "SOLO-06",
     "tipo": "SOLO",
     "min": 60
    }
   ]
  },
  {
   "n": 7,
   "nome": "Procedimentos de navegação",
   "missoes": [
    {
     "cod": "NV-01",
     "tipo": "DC",
     "min": 150,
     "obs": "100 NM"
    },
    {
     "cod": "NV-02",
     "tipo": "DC",
     "min": 150,
     "endosso": true
    },
    {
     "cod": "NV-03",
     "tipo": "SOLO",
     "min": 150
    },
    {
     "cod": "NV-04",
     "tipo": "SOLO",
     "min": 150
    }
   ]
  },
  {
   "n": 8,
   "nome": "Endosso de aviônicos",
   "missoes": [
    {
     "cod": "AVX",
     "tipo": "DC",
     "min": 60,
     "endosso": true
    }
   ]
  }
 ],
 "rodape": "Resumo do Programa de Instrução da EACAR (PI PPH001). O que vale é a FIP oficial e o seu instrutor. Preparo e bizus são nossos (Hangar CCOA, by Claude), não são da escola."
};
const NOVIDADES = {
 "itens": [
  {
   "id": "eacarsn-2026-11-12",
   "data": "2026-11-12",
   "titulo": "Safety Notices da Robinson em português, pela EACAR",
   "desc": "19 avisos traduzidos e ilustrados, com fotos da frota da escola. Substitui a nossa tradução como referência.",
   "aba": "revisao",
   "arq": "eacarsn"
  },
  {
   "id": "eacarpoh27-2026-11-12",
   "data": "2026-11-12",
   "titulo": "POH do R22 Beta II 2026/2027, tradução da EACAR",
   "desc": "Versão nova da tradução do Manual de Operação do Piloto, 86 páginas.",
   "aba": "materiais",
   "arq": "eacarpoh27"
  },
  {
   "id": "eacarmanobras-2026-11-12",
   "data": "2026-11-12",
   "titulo": "Manual de Manobras da EACAR, edição revisada",
   "desc": "Padronização da instrução prática de voo no R22: 6 capítulos, 41 tópicos, 126 páginas.",
   "aba": "materiais",
   "arq": "eacarmanobras"
  },
  {
   "id": "eacarpeso-2026-11-12",
   "data": "2026-11-12",
   "titulo": "Peso e balanceamento do PR-HNE, passo a passo",
   "desc": "Guia do aluno com os dados de pesagem desta matrícula já preenchidos: peso vazio 887,60 lb, braço 103,69 in.",
   "aba": "materiais",
   "arq": "eacarpeso"
  },
  {
   "id": "fip-2026-11-12",
   "data": "2026-11-12",
   "titulo": "FIP do PPH: o curso inteiro, fase por fase",
   "desc": "As 29 missões, 35 h, com tempo e pousos previstos. Começou o preparo de cada missão: objetivo, o que é avaliado, tolerâncias e bizu.",
   "aba": "fip",
   "arq": "fip"
  }
 ]
};
// Turma (20/11/2026): material novo só da turma + regra dos 3 dias. No Início aparece só o que chegou há até 3 dias;
// depois o item fica apenas na aba Materiais, como os outros. (Fica no modelo, então sobrevive ao gerar.py.)
const NOVIDADES_TURMA = [
  { id: 'tutorial-prevoo-r22-p1-2026-12-18', data: '2026-12-18', titulo: 'Vídeo de estudo: pré-voo do R22, janela de inspeção', desc: 'Em Turma › Tutoriais: vídeo de quase 3 minutos com a primeira parte do pré-voo externo do R22, item por item do cartão da EACAR (master, teste das luzes de aviso, strobe, luzes de navegação, tanque auxiliar, transmissão, flexplate, roda livre e o resto da janela de inspeção), com narração e legenda.', aba: 'tutoriais' },
  { id: 'minimos-heli-2026-12-09', data: '2026-12-09', titulo: 'Tempo com os mínimos do helicóptero', desc: 'A aba Tempo e o decodificador de METAR passam a usar os mínimos do helicóptero da ICA 100-4 (item 3.3.1): teto de 600 ft e visibilidade de 1.500 m. Antes usavam os de avião (1.500 ft e 5 km). Abaixo de 1.500 ft de teto ou 5 km de visibilidade, o Tempo mostra atenção (amarelo). Onde a VAC publicar mínimos próprios, valem os da carta.', aba: 'tempo' },
  { id: 'marcar-pdf-2026-12-09', data: '2026-12-09', titulo: 'Marcar e escrever no PDF', desc: 'Ao estudar um PDF com o caderno ao lado, use a barra em cima do PDF: caneta, marca-texto (passe à mão ou selecione o trecho e toque em Marca-texto), texto e borracha. A marcação é só sua: ao marcar um material da turma, ele vira uma cópia sua em Estudo › Meus materiais, e as marcações ficam lá.', aba: 'materiais' },
  { id: 'tutorial-caderno-2026-12-08', data: '2026-12-08', titulo: 'Vídeo novo: o caderno e o PDF com o caderno ao lado', desc: 'Em Turma › Tutoriais: vídeo de 3 minutos mostrando Meus materiais, as ferramentas do caderno, o envio em PDF ou Word, o Estudar com caderno e como copiar um trecho do PDF para a sua nota (agora dá para selecionar o texto do PDF).', aba: 'tutoriais' },
  { id: 'estudar-pdf-2026-12-07', data: '2026-12-07', titulo: 'Seus PDFs com o caderno ao lado', desc: 'Em Estudo › Meus materiais: cada PDF ou imagem que você guardou tem o botão Estudar com caderno. O arquivo abre de um lado e o caderno do outro, para anotar enquanto lê. O PDF volta na página em que você parou e guarda sozinho a página enquanto você rola.', aba: 'meus' },
  { id: 'enviar-caderno-2026-12-05', data: '2026-12-05', titulo: 'Enviar caderno ou nota em PDF ou Word', desc: 'Em Estudo › Meus materiais: abra um caderno ou uma nota e toque em Enviar. Escolha PDF ou Word e mande pelo WhatsApp, e-mail ou baixe. O caderno com mais de uma nota vai com sumário: tocar no nome da nota leva direto à página dela. No PDF as folhas saem como estão na tela; no Word o texto vem editável, para continuar escrevendo, com os desenhos no mesmo lugar.', aba: 'meus' },
  { id: 'matestudo-2026-12-04', data: '2026-12-04', titulo: 'Materiais por assunto, com marcação do que você já estudou', desc: 'Em Estudo › Materiais: os PDFs agora ficam por assunto (manobras, R22, regulamentos, fonia...). Marque Estudando ou Estudado em cada um, guarde a página em que parou e veja quantos faltam. O que está em andamento fica fixo no topo e no Início. Só você vê a sua marcação.', aba: 'materiais' },
  { id: 'explodida-2026-12-04', data: '2026-12-04', titulo: 'Vista explodida: o R22 e o AW169 peça por peça', desc: 'Em Estudo › Vista explodida: gire o helicóptero em 3D, toque numa peça para ver o que é, para que serve e o que conferir no pré-voo, e separe o conjunto no botão Explodir. Tem tutorial guiado e teste. Entrou no lugar do Simulador.', aba: 'explodida' },
  { id: 'meus-2026-12-02', data: '2026-12-02', titulo: 'Meus materiais: o seu caderno de estudo, só seu', desc: 'Em Estudo › Meus materiais: crie notas e cadernos por assunto (Aula 1, Aula 2...). Cada nota é uma folha de caderno: letra em negrito, itálico, cor e tamanho, formas e setas, caixa de texto, imagens, folha pautada ou lisa e régua. Guarde também os seus PDFs. Ninguém da turma vê.', aba: 'meus' },
  { id: 'eacarfpl-2026-12-02', data: '2026-12-02', titulo: 'URGENTE: Guia de Plano de Voo no FPL BR, da EACAR', desc: 'Material novo da escola: o plano simplificado item a item (SISY ⇄ SBBI pela REH ECHO), o completo, erros comuns e treino com gabarito. Está no topo do Estudo, para estudar e revisar já.', aba: 'estudo', arq: 'eacarfpl' },
  { id: 'pesobal-2026-11-26', data: '2026-11-26', titulo: 'Peso e balanceamento do R22 e do Esquilo, com os dois gráficos', desc: 'Em Voo › Peso e balanceamento: escolha R22 Beta II, AS350 B2, B3 ou H125, digite a carga e veja a ficha calculada e os gráficos longitudinal e lateral, com a explicação de cada um. Em Voo › Apps de voo: o passo a passo do FPL BR, NexAtlas, Beyond EFB, Tool in the Cockpit e AeroMet.', aba: 'pesobal' },
  { id: 'planovoo-2026-11-25', data: '2026-11-25', titulo: 'Plano de voo: navegação pelos corredores de helicóptero de Curitiba', desc: 'Em Voo › Plano de voo: monte a rota pelas REH (AIC N 74/24), veja o navlog, os campos do plano como no FPL BR e a fonia de cada trecho, e treine a fonia.', aba: 'planovoo' },
  { id: 'navegacao-2026-11-24', data: '2026-11-24', titulo: 'Navegação visual: mapa com os pontos do levantamento do Meira', desc: 'Em Voo › Navegação visual: pistas e cabeceiras, helipontos, referências, proa e distância a partir de SISY, rota de treino e arquivos GPX/KML.', aba: 'navegacao' },
  { id: 'tutoriais-2026-11-20', data: '2026-11-20', titulo: 'Tutoriais: vídeo mostrando como usar o Hangar', desc: 'Em Turma › Tutoriais. O primeiro vídeo passa por todas as telas, com legenda.', aba: 'tutoriais' },
  { id: 'duvidas-2026-11-20', data: '2026-11-20', titulo: 'Dúvidas: pergunte ao atendente', desc: 'Ele responde com os manuais da turma e diz de onde tirou. O que não souber vai para o Juan.', aba: 'duvidas' },
  { id: 'eacaraprox-2026-11-20', data: '2026-11-20', titulo: 'Procedimento de aproximação normal (R22), da EACAR', desc: 'Novo material da escola para a aproximação normal.', aba: 'materiais', arq: 'eacaraprox' },
];
const NOVO_DIAS = 3;
NOVIDADES.itens = [...NOVIDADES_TURMA, ...(NOVIDADES.itens || [])]
  .filter((i) => {
    if (!i.data) return false;
    const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); // AAAA-MM-DD em Brasília
    return Math.round((Date.parse(hoje) - Date.parse(i.data)) / 864e5) <= NOVO_DIAS; // até 3 dias corridos
  });
// ---------- novidades ----------
// Material novo chegando: pisca no Início de quem ainda não viu. O "já vi" é por aparelho (localStorage).
const novVistas = () => { try { return new Set(JSON.parse(localStorage.getItem('nov-vistas') || '[]')); } catch { return new Set(); } };
const novNovas = () => { const v = novVistas(); return (NOVIDADES.itens || []).filter(i => !v.has(i.id)); };
function novMarcar(){ try { localStorage.setItem('nov-vistas', JSON.stringify((NOVIDADES.itens || []).map(i => i.id))); } catch(e) {} }
// a FIP é aba própria no Hangar da Turma e um painel dentro de "Diário de voo" aqui
const ALIAS_ABA = { fip: 'voo' };
const abaDe = (k) => ABAS.some(a => a[0] === k) ? k : (ALIAS_ABA[k] || 'inicio');
const nomeAba = (k) => { const a = abaDe(k); return (ABAS.find(x => x[0] === a) || [a, a])[1]; };
// com arquivo, o título abre o PDF; embaixo, os dois caminhos separados e nomeados
const novItem = (i) => `<li><div class="txt">
  <div class="titulo">${i.arq && ARQ[i.arq] ? `<a href="${esc(ARQ[i.arq])}" target="_blank" rel="noopener">📄 ${esc(i.titulo)}</a>` : esc(i.titulo)}</div>
  <div class="sub">${dBR(i.data)} · ${esc(i.desc)}</div>
  <div class="linha-acao" style="margin-top:6px">${i.arq && ARQ[i.arq] ? `<a class="btn pri" href="${esc(ARQ[i.arq])}" target="_blank" rel="noopener">📄 Abrir o arquivo</a>` : ''}${i.aba ? `<button type="button" class="fantasma" data-ir="${esc(abaDe(i.aba))}">Ir para a aba ${esc(nomeAba(i.aba))}</button>` : ''}</div></div></li>`;
function cartaoNovidades(){
  const n = novNovas(), todas = NOVIDADES.itens || [];
  // nada novo: a lista continua à mão, fechada e sem piscar, para nunca se perder
  if (!n.length) return todas.length ? `<details class="caixa"><summary class="rotulo">Materiais que já chegaram (${todas.length})</summary>
    <ul class="lista-check">${todas.map(novItem).join('')}</ul></details>` : '';
  return `<div class="caixa novo-aviso"><div class="cab"><h3><span class="novo-sino">🔔</span> ${n.length} ${n.length > 1 ? 'materiais novos' : 'material novo'} no Hangar</h3><span class="selo pe novo-selo">NOVO</span></div>
    <ul class="lista-check">${n.map(novItem).join('')}</ul>
    <div class="linha-acao"><button class="pri" id="novOk">Vi, obrigado</button></div></div>`;
}
const TRAD = {
"sn10": { "cod": "SN-10", "titulo": "Acidentes fatais causados por estol do rotor por baixa RPM", "datas": "Emitida: out/1982 · Revisada: fev/1989; jun/1994", "blocos": [
["p","Uma das principais causas de acidentes fatais em helicópteros leves é a falha em manter a RPM do rotor. Para evitar isso, todo piloto precisa ter o reflexo condicionado para, em qualquer emergência, abrir a manete e baixar o coletivo imediatamente, de modo a manter a RPM."],
["p","O R22 e o R44 demonstraram excelente capacidade de proteger os ocupantes no impacto, desde que o piloto voe a aeronave até o solo e execute um flare no final, para reduzir a velocidade e a razão de descida. Mesmo descendo em terreno acidentado, árvores, fios ou água, ele precisa se obrigar a baixar o coletivo para manter a RPM até pouco antes do impacto. A aeronave pode capotar e ficar gravemente danificada, mas os ocupantes têm excelente chance de sair andando, sem ferimentos."],
["p","A potência disponível no motor é diretamente proporcional à RPM. Se a RPM cai 10%, há 10% menos potência. Com menos potência o helicóptero começa a afundar e, se o coletivo for levantado para impedir que ele afunde, a RPM cai ainda mais, fazendo-o afundar mais rápido ainda. Se o piloto não apenas deixa de baixar o coletivo como ainda o puxa para cima, para impedir a descida, o rotor estola quase imediatamente. Quando estola, as pás ou sopram para trás (blow back) e cortam o cone de cauda, ou simplesmente deixam de voar, deixando o helicóptero cair a uma razão extrema. Nos dois casos, o acidente resultante provavelmente será fatal."],
["p","Não importa o que tenha causado a baixa RPM do rotor: o piloto deve primeiro abrir a manete e baixar o coletivo ao mesmo tempo, recuperar a RPM, e só depois investigar o problema. Isso tem de ser um reflexo condicionado. Em voo à frente, aplicar cíclico para trás, para perder velocidade, também ajuda a recuperar a RPM perdida."]]},

"sn11": { "cod": "SN-11", "titulo": "Pushover em baixo G: extremamente perigoso", "datas": "Emitida: out/1982 · Revisada: nov/2000; jul/2025", "blocos": [
["p","Empurrar o cíclico à frente depois de uma cabrada ou de uma subida rápida — e, em certas condições, até a partir do voo nivelado — pode produzir uma condição de baixo G (sem peso). Durante o baixo G, a tração do disco do rotor diminui, e com ela a capacidade de gerar os momentos necessários para controlar a atitude. Helicópteros têm baixa inércia de rotação no eixo de rolamento, e qualquer desequilíbrio nas forças aerodinâmicas leva a um rolamento que acelera. A severidade do rolamento aumenta muito com o aumento da velocidade e com a aeronave leve, e depende fortemente do tipo de estabilizador horizontal instalado:"],
["li",["Aeronaves com o estabilizador horizontal assimétrico (versão mais antiga, montado junto à caixa de transmissão do rotor de cauda) podem sofrer um rolamento rápido para a direita em baixo G.","Aeronaves com o estabilizador horizontal simétrico (versão mais nova, montado sob o cone de cauda, à frente do rotor de cauda) podem sofrer um rolamento menos severo, para a direita OU para a esquerda."]],
["p","Com a tração do rotor reduzida, a perda de eficácia dos comandos pode levar o piloto a fazer comandos amplos para conter o rolamento; é daí que vem o mast bumping em baixo G. Mast bumping severo em voo normalmente resulta na separação do eixo do rotor principal e/ou no choque de uma pá contra a fuselagem."],
["p","O rotor precisa ser recarregado antes que o cíclico lateral consiga parar qualquer rolamento. Para recarregar o rotor, aplique imediatamente um cíclico suave para trás, evitando comandos amplos."],
["p","Nunca tente demonstrar ou experimentar manobras em baixo G, qualquer que seja a sua habilidade ou experiência. Até pilotos de prova muito experientes já morreram investigando a condição de baixo G. Tenha sempre o máximo cuidado para evitar qualquer manobra ou condição que possa resultar em baixo G. Acidentes de mast bumping em baixo G são quase sempre fatais."],
["p","Pushovers não são a única causa de baixo G. A resposta inadequada do piloto à turbulência também pode gerar uma perda perigosa de carga no rotor. Veja a SN-32."],
["aviso","NUNCA FAÇA UM PUSHOVER EM BAIXO G!!"]]},

"sn22": { "cod": "SN-22", "titulo": "Anel de vórtice: como evitar, reconhecer e sair", "datas": "Emitida: jul/1986 · Revisada: jun/1994; out/2016; jan/2024", "blocos": [
["p","Uma descida vertical ou uma aproximação muito inclinada, principalmente com vento de cauda, pode fazer o rotor voar dentro do próprio downwash. Em certas razões de descida, formam-se vórtices grandes à medida que o downwash é recirculado pelo disco do rotor. Essa condição é conhecida como anel de vórtice (vortex ring state, VRS)."],
["p","Uma vez instalado o anel de vórtice, aumentar a potência (levantar o coletivo) pode, inesperadamente, aumentar a razão de descida, por causa do aumento do downwash recirculando pelo rotor. A saída só é possível tirando o disco do rotor de dentro do próprio downwash."],
["p","Para evitar o anel de vórtice, reduza a razão de descida antes de reduzir a velocidade. Uma boa regra: nunca deixe a velocidade cair abaixo de 30 kt enquanto a razão de descida não estiver abaixo de 300 ft/min."],
["p","Sinais de que o anel de vórtice está se formando: aumento da vibração, perda de autoridade dos comandos (comandos moles) e aumento rápido da razão de afundamento. O piloto deve estar sempre atento às condições de vento e planejar as descidas para evitar o anel de vórtice, com atenção redobrada em pairado fora do efeito solo (OGE) e em aproximações muito inclinadas."],
["p","A recuperação deve ser iniciada assim que se suspeite do anel de vórtice. Reconhecer cedo e sair imediatamente, tirando o rotor do próprio downwash, é essencial. Comandos amplos não são necessários e devem ser evitados. Depois de sair, aumentar o coletivo e/ou a velocidade ajuda a não entrar de novo."]]},

"sn24": { "cod": "SN-24", "titulo": "Estol do rotor por baixa RPM pode ser fatal", "datas": "Emitida: set/1986 · Revisada: jun/1994", "blocos": [
["p","O estol do rotor por baixa RPM causa uma porcentagem muito alta dos acidentes de helicóptero, fatais e não fatais. É frequentemente mal compreendido: não se deve confundir estol do rotor com estol da pá retrocedente, que ocorre apenas em velocidades altas, quando o estol se dá numa pequena porção da ponta da pá retrocedente. O estol da ponta da pá retrocedente causa vibração e problemas de controle, mas o rotor ainda é perfeitamente capaz de sustentar o peso do helicóptero."],
["p","O estol do rotor, por outro lado, pode ocorrer em qualquer velocidade e, quando ocorre, o rotor para de produzir a sustentação necessária e a aeronave literalmente cai do céu. Felizmente, os acidentes por estol de rotor acontecem com mais frequência perto do solo, na decolagem ou no pouso, e o helicóptero cai de apenas quatro ou cinco pés: a aeronave fica destruída, mas os ocupantes sobrevivem. O estol de rotor também ocorre em altitudes maiores e, quando acontece acima de 40 ou 50 pés AGL, é muito provavelmente fatal."],
["p","O estol do rotor é muito parecido com o estol da asa de um avião em baixa velocidade. À medida que a velocidade do avião diminui, o ângulo de nariz em cima — o ângulo de ataque da asa — tem de ser maior para a asa produzir a sustentação necessária. Num ângulo crítico (cerca de 15 graus), o fluxo sobre a asa se separa e estola, causando perda repentina de sustentação e grande aumento de arrasto. O piloto de avião recupera baixando o nariz, para reduzir o ângulo de ataque abaixo do estol, e aplica potência para recuperar a velocidade perdida."],
["p","O mesmo acontece no estol do rotor de um helicóptero, só que por baixa RPM do rotor, e não por baixa velocidade. À medida que a RPM do rotor cai, o ângulo de ataque das pás precisa ser maior para gerar a sustentação necessária. Mesmo que o piloto não levante o coletivo para dar esse ângulo maior, o helicóptero começa a descer até que o fluxo de ar de baixo para cima forneça o aumento necessário do ângulo de ataque das pás. Como na asa do avião, o perfil da pá estola num ângulo crítico, com perda repentina de sustentação e grande aumento de arrasto. O arrasto aumentado nas pás age como um freio de rotor enorme, fazendo a RPM cair rapidamente e agravando ainda mais o estol. À medida que o helicóptero começa a cair, o ar subindo continua aumentando o ângulo de ataque das pás, que giram devagar, tornando a recuperação praticamente impossível, mesmo com o coletivo todo embaixo."],
["p","Quando o rotor estola, não estola de forma simétrica: qualquer velocidade à frente produz fluxo maior na pá que avança do que na que retrocede. Isso faz a pá retrocedente estolar primeiro, mergulhando ao ir para trás, enquanto a pá que avança ainda sobe ao ir para a frente. A pá traseira baixa e a dianteira alta viram uma inclinação rápida do disco do rotor para trás, às vezes chamada de rotor blow-back. Além disso, à medida que o helicóptero começa a cair, o fluxo de ar de baixo para cima sob as superfícies de cauda tende a arfar a aeronave com o nariz para baixo. Esses dois efeitos, somados ao cíclico para trás do piloto tentando impedir que o nariz caia, frequentemente permitem que as pás soprem para trás e cortem o cone de cauda. Pela magnitude das forças envolvidas e pela flexibilidade das pás, os batentes de batimento do rotor não impedem esse corte. O corte, porém, é acadêmico: a aeronave e os ocupantes já estão condenados pelo rotor estolado antes de ele acontecer."]]},

"sn25": { "cod": "SN-25", "titulo": "Gelo no carburador", "datas": "Emitida: dez/1986 · Revisada: jul/2012", "blocos": [
["p","Acidentes evitáveis já foram atribuídos à parada do motor por gelo no carburador. Usados corretamente, o aquecimento do carburador e o sistema de assistência (carb heat assist) do R22 e do R44 evitam o gelo."],
["p","Quedas de pressão e a evaporação do combustível dentro do carburador causam resfriamento significativo. Por isso, o gelo de carburador pode ocorrer com temperatura externa (OAT) de até 30 °C. Mesmo em ar geralmente seco, condições locais — um corpo d'água por perto, por exemplo — podem favorecer o gelo. Na dúvida, presuma que as condições favorecem o gelo e aplique o aquecimento conforme necessário."],
["p","No R22 e no R44, o aquecimento do carburador pode ser necessário durante a decolagem. Diferente dos aviões, que decolam com a manete toda aberta, helicópteros decolam com a potência necessária, o que os deixa vulneráveis ao gelo. Use também aquecimento total durante o cheque de pré-decolagem (run-up), para preaquecer o sistema de admissão."],
["p","Nas aeronaves equipadas com o sistema de assistência, o botão de comando deve ficar destravado, a menos que seja evidente que as condições não favorecem o gelo."],
["p","O aquecimento do carburador reduz a potência do motor para uma dada pressão de admissão. São necessários cerca de 1,5 inHg a mais de MAP para gerar a potência máxima contínua (MCP) ou a potência de decolagem (TOP) com aquecimento total aplicado. Essa MAP adicional não sobrecarrega o motor nem o helicóptero, porque os limites de potência continuam sendo respeitados. Como o motor é derratado, ele produz TOP em altitudes mais baixas mesmo com aquecimento total. Ainda assim, evite usar mais aquecimento do que o necessário em altitudes elevadas, porque o motor pode chegar à manete toda aberta com menos do que MCP ou TOP."]]},

"sn29": { "cod": "SN-29", "titulo": "Pilotos de avião correm alto risco ao voar helicópteros", "datas": "Emitida: mar/1993 · Revisada: jun/1994", "blocos": [
["p","Houve vários acidentes fatais envolvendo pilotos experientes, com muitas horas de avião, mas com pouca experiência em helicóptero."],
["p","As reações arraigadas de um piloto de avião experiente podem ser mortais num helicóptero. Ele pode voar bem o helicóptero em manobras normais, em condições comuns, quando há tempo de pensar na resposta correta nos comandos. Mas, quando precisa reagir de repente, numa circunstância inesperada, pode voltar às reações de avião e cometer um erro fatal. Nessas condições, mãos e pés se movem por reação pura, sem pensamento consciente — e essas reações tendem a ser as da sua maior experiência, ou seja, as desenvolvidas voando avião."],
["p","Por exemplo: no avião, a reação dele a uma buzina de aviso (estol) seria ir imediatamente à frente com o manche e aplicar potência. No helicóptero, aplicar o cíclico à frente ao ouvir uma buzina (baixa RPM) levaria a RPM a cair ainda mais e poderia causar o estol do rotor, especialmente se ele também aplicasse potência (coletivo para cima). Em menos de um segundo o piloto poderia estolar o rotor e fazer o helicóptero cair do céu."],
["p","Outro exemplo é a reação necessária para fazer a aeronave descer. Se o piloto de helicóptero precisa descer de repente para evitar um pássaro ou outra aeronave, ele baixa rapidamente o coletivo, com pouquíssimo movimento do cíclico. Na mesma situação, o piloto de avião empurraria o manche à frente para mergulhar. Um movimento rápido do cíclico à frente, nessas condições, resultaria em condição de baixo G, que pode causar mast bumping e levar à separação do eixo do rotor ou ao choque de uma pá contra a fuselagem. Situação parecida existe ao terminar uma subida depois de uma cabrada: o piloto de avião faz isso com o manche à frente; o piloto de helicóptero tem de usar o coletivo, ou uma aplicação muito gradual e suave de cíclico à frente."],
["p","Para continuar vivo no helicóptero, o piloto de avião experiente precisa dedicar tempo e esforço consideráveis a desenvolver reações seguras de helicóptero. Essas reações têm de ser mais fortes e ter precedência sobre as reações de avião, porque no helicóptero tudo acontece mais rápido. O piloto não tem tempo de perceber que fez o movimento errado, pensar a respeito e corrigir: é tarde demais, o rotor já estolou ou uma pá já atingiu a estrutura, e não há chance de recuperação. Para desenvolver reações seguras, o piloto de avião precisa praticar cada procedimento repetidamente, com um instrutor competente, até que mãos e pés façam sempre o movimento certo sem exigir pensamento consciente. E, ACIMA DE TUDO, ELE NUNCA DEVE EMPURRAR O CÍCLICO À FRENTE DE FORMA ABRUPTA."],
["p","Veja também as Safety Notices SN-11 e SN-24."]]},

"sn32": { "cod": "SN-32", "titulo": "Vento forte ou turbulência", "datas": "Emitida: mar/1998 · Revisada: jun/2020; jul/2025", "blocos": [
["p","Voar com vento forte ou turbulência deve ser evitado. A aplicação inadequada de comandos pelo piloto, em resposta à turbulência ou ao vento forte, pode levar à perda de controle e/ou criar uma condição perigosa de baixo G. O piloto precisa conhecer as condições associadas à turbulência: atividade convectiva, ventos fortes de superfície sobre terreno de elevação variável, ondas orográficas e inversões fortes. Evite voar sobre terreno onde a turbulência provavelmente será severa. Se turbulência moderada ou maior for esperada ou encontrada, recomendam-se os seguintes procedimentos:"],
["li",["Reduza a potência e use uma velocidade de cruzeiro menor que a normal (60 a 70 kt). O mast bumping em baixo G é significativamente menos provável em velocidades menores.","Aperte o cinto e apoie o antebraço direito na perna direita, para minimizar comandos involuntários. Alguns pilotos preferem aplicar um pouco de fricção no cíclico, para reduzir ainda mais os comandos involuntários.","Desacople os modos superiores do piloto automático, como ALT, VS, IAS, HDG e NAV.","Não sobrecontrole. Deixe a aeronave acompanhar a turbulência e depois restabeleça a atitude com comandos suaves. Variações momentâneas de velocidade, proa, altitude e RPM são esperadas.","Se encontrar uma condição de baixo G, recarregue o rotor com um movimento suave do cíclico para trás antes de corrigir qualquer desvio de rolamento.","Se for o caso, altere a rota para evitar terreno que provoque turbulência, como o lado a sotavento de morros, cristas ou prédios altos."]],
["p","O helicóptero é mais suscetível à turbulência quando está leve. Reduza a velocidade e tenha cautela ao voar sozinho ou com pouca carga."],
["aviso","Não voe se forem previstas condições extremas."],
["p","Veja a SN-11 para mais informação sobre condições de baixo G."]]},

"sn38": { "cod": "SN-38", "titulo": "Autorrotações de treino causam muitos acidentes de instrução", "datas": "Emitida: jul/2003 · Revisada: jul/2019", "blocos": [
["p","As autorrotações de treino continuam sendo a causa número um dos acidentes de instrução em helicóptero. Muitos desses acidentes ocorrem porque o instrutor deixa de agir de forma decidida. O instrutor deve sempre executar o seguinte Cheque de Decisão dos 100 Pés:"],
["li",["RPM do rotor em aproximadamente 100%.","Velocidade estabilizada entre 60 e 70 KIAS.","Razão de descida estabilizada, normalmente menor que 1500 ft/min.","Curvas (se houver) concluídas."]],
["p","Antes de descer abaixo de 100 pés AGL, o instrutor precisa decidir assumir os comandos e fazer uma recuperação de potência imediata se qualquer um desses parâmetros não estiver correto. Não tente salvar a situação orientando o aluno nem corrigindo abaixo de 100 pés AGL. Em altitudes-densidade acima de 4000 pés, suba o cheque de decisão para 200 pés AGL ou mais."],
["p","Se a decisão for continuar, o instrutor deve anunciar: Cheque dos 100 pés completo, continua."],
["p","Uma alta porcentagem dos acidentes de instrução acontece depois de muitas autorrotações consecutivas. Para manter o foco do instrutor e reduzir a fadiga do aluno, limite a prática a no máximo 3 ou 4 autorrotações seguidas."],
["p","O objetivo da autorrotação de treino é ensinar controle e manobra durante o planeio, o uso correto do flare e a recuperação de potência (ou o pouso). Embora a prática de pane simulada / pouso forçado possa envolver uma redução de potência mais abrupta, as entradas em autorrotação de treino devem ser feitas de forma suave e lenta, conforme o Robinson Flight Training Guide."]]},

"sn41": { "cod": "SN-41", "titulo": "Distrações do piloto", "datas": "Emitida: mai/2013 · Revisada: jul/2021; jul/2025", "blocos": [
["p","Distrações do piloto já causaram ou contribuíram para inúmeros acidentes fatais. Exemplos de distração: uso de celular e de dispositivos eletrônicos portáteis, eventos inesperados, comer ou beber e atender passageiros."],
["p","As distrações podem ser visuais, físicas ou mentais — todas desviam a atenção do piloto do seu dever principal, que é voar o helicóptero. Diversos estudos mostraram que a distração ao dirigir um veículo equivale a dirigir sob efeito de substâncias, o que levou a leis proibindo esse comportamento. Operar uma aeronave distraído é afetado da mesma forma e é igualmente perigoso."],
["p","É sua responsabilidade, como piloto, manter o foco na operação do helicóptero, não se envolvendo em atividades que desviem desnecessariamente dessa responsabilidade."],
["p","O uso do piloto automático nunca libera o piloto da responsabilidade de monitorar e controlar a aeronave de perto. Não caia na complacência com o piloto automático acoplado, nem trate o seu uso como oportunidade para atividades não essenciais."],
["p","As orientações a seguir ajudam a garantir a sua segurança e a dos seus passageiros:"],
["li",["Mantenha as mãos disponíveis para assumir o controle da aeronave a qualquer momento.","Adie as atividades de menor prioridade até que seja seguro fazê-las, ou até depois do pouso.","Mantenha sempre a varredura visual fora da aeronave e dos instrumentos de voo.","Mantenha a consciência situacional e o engajamento mental com a operação do helicóptero.","Qualquer programação de aviônicos que leve mais do que alguns segundos deve ser feita no solo.","Se uma porta abrir em voo, pouse antes de tentar fechá-la.","No pairado, mantenha as duas mãos nos comandos. Se precisar sintonizar um rádio ou fazer outra tarefa, pouse primeiro e reduza o passo do coletivo."]]]},

"sn42": { "cod": "SN-42", "titulo": "Guinada inesperada", "datas": "Emitida: mai/2013 · Revisada: jul/2019", "blocos": [
["p","A falha do piloto em aplicar os pedais corretamente em resposta a vento forte ou de rajada, durante o pairado ou em voo de baixa velocidade, pode resultar em guinada inesperada. Alguns pilotos atribuem essa guinada, equivocadamente, à perda de efetividade do rotor de cauda (LTE), dando a entender que o rotor de cauda estolou ou não foi capaz de fornecer tração adequada. Os rotores de cauda dos helicópteros Robinson são projetados para ter mais autoridade que os de muitos outros helicópteros e dificilmente sofrem LTE."],
["p","Para evitar a guinada inesperada, o piloto deve estar atento às condições que podem exigir pedais amplos ou rápidos — vento cruzado pela esquerda, por exemplo. Praticar curvas de pedal no pairado, lentas e com razão constante, ajuda a manter a proficiência no controle da guinada. Treinar pairado com um instrutor qualificado, em diferentes condições de vento, também pode ajudar."],
["p","Note que a tração de qualquer rotor de cauda diminui significativamente conforme a RPM cai. Baixa RPM combinada com torque alto — como acontece no excesso de passo (over-pitching) — pode resultar em guinada incontrolável para a direita (veja também a Safety Notice SN-34)."]]}
};
// ---------- traducoes ----------
// blocos de texto: parágrafo, lista ou aviso em destaque
function blocosHTML(bs){
  return bs.map(b => b[0] === 'li' ? `<ul class="ck-passos">${b[1].map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
    : b[0] === 'aviso' ? `<div class="reflexo">${esc(b[1])}</div>` : `<p>${esc(b[1])}</p>`).join('');
}
// uma Safety Notice em português, com o original em inglês no fim (é o "trocar")
function traducaoSN(k, c, t){
  const tr = TRAD[k];
  const orig = ARQ[k] ? `<div class="links"><a class="pdf" href="${esc(ARQ[k])}" target="_blank" rel="noopener">📄 Original em inglês (Robinson)</a></div>` : '';
  if (!tr) return `<div class="mat-item"><span class="nome">${c} · ${esc(t)}</span>${ARQ[k] ? `<a class="btn mini" href="${esc(ARQ[k])}" target="_blank" rel="noopener">📄 EN</a>` : ''}</div>`;
  return `<details class="mat-grupo trad"><summary>${c} · ${esc(t)} <span class="selo la">PT</span></summary>
    <div class="rotulo">${esc(tr.titulo)}</div><div class="sub">${esc(tr.datas)}</div>
    ${blocosHTML(tr.blocos)}${orig}
    <div class="assina">Tradução do Hangar CCOA, by Claude. Não é documento oficial.</div></details>`;
}
const yt = (q) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);

// Cartão de conceito (fora do cronograma, sem marcação de progresso): autorrotação.
// Fonte: Manual de Manobras R22 da EACAR, cap. 6, p. 101-103. A física é explicação geral.
const VIDEOS_AUTORROTACAO = [
  ['IK2tSKgiK-A', 'Aula de Piloto Privado de Helicóptero: autorrotação (CAVOK, português)'],
  ['4O7FltBLAV4', 'Autorrotação no Esquilo, com a aerodinâmica explicada (português)'],
  ['C9VgGWlv2WQ', 'Autorrotação no R44, parecido com o R22 (português)'],
  ['tFPrd5aQVuo', 'Landing a Helicopter When the Engine Quits (instrutor, inglês)'],
  ['gi3N68xllME', 'How autorotation works (animação, inglês)'],
];
const cartaoAutorrotacao = () => `<div class="caixa destaque" style="margin-bottom:12px">
  <div class="rotulo">Conceito difícil · explicado</div><h3>Autorrotação: o que é e por que funciona</h3>
  <p><b>É o voo sem potência do motor.</b> O rotor continua girando só pelo ar que passa por ele, e o helicóptero desce de forma controlada até o pouso. É como o planeio de um avião, mas com o rotor no lugar da asa.</p>
  <p><b>Por que o rotor continua girando:</b> em voo normal o ar atravessa o rotor de cima para baixo. Em autorrotação o helicóptero está descendo, e o ar passa a subir através do rotor. Esse ar que sobe mantém as pás girando. <b>A energia vem da descida.</b> Por isso a RPM do rotor tem que ficar no arco verde: sem ela não há controle nem pouso.</p>
  <p><b>Passo a passo no R22 (Manual de Manobras da EACAR, cap. 6):</b></p>
  <ol>
    <li><b>Entrada:</b> baixar todo o coletivo, de forma suave, com pé direito e cíclico para trás para manter 65 kt. Os dois ponteiros de RPM se separam: é a confirmação.</li>
    <li><b>Planeio:</b> 65 kt, RPM do rotor no verde, fio de lã centrado. Aos 100 ft, confira tudo; se algo estiver fora, recupere a RPM e arremeta.</li>
    <li><b>Flare:</b> a cerca de 40 ft, cíclico para trás para reduzir a velocidade e a razão de descida.</li>
    <li><b>Nivelar e amortecer:</b> a cerca de 3 m, nivelar os esquis e usar o coletivo no final para amortecer. É aí que se gasta a energia guardada no rotor.</li>
  </ol>
  <p><b>A lógica dos erros comuns:</b> nariz mais baixo dá mais velocidade e mantém a RPM; segurar o nariz alto demais faz a RPM cair. O erro principal é o medo de manter o nariz na atitude de planeio, que parece íngreme. Coletivo para baixo pede pé direito; coletivo para cima pede pé esquerdo.</p>
  <p class="sub">Em uma frase para a prova: em autorrotação a energia vem da descida, o rotor gira pelo ar que sobe, e o coletivo guarda essa energia para amortecer o pouso. Nunca pratique sem instrutor a bordo.</p>
  <div class="links">${VIDEOS_AUTORROTACAO.map(([id, t]) => `<a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">▶ ${esc(t)}</a>`).join('')}</div>
</div>`;
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dBR = (iso) => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
function toast(t){ const d=document.createElement('div'); d.className='toast'; d.textContent=t; document.body.appendChild(d); setTimeout(()=>d.remove(),2400); }
const pdf = (k, rot) => ARQ[k] ? `<a class="pdf" href="${esc(ARQ[k])}" target="_blank" rel="noopener">📄 ${esc(rot)}</a>` : `<span class="sub">📄 ${esc(rot)}</span>`;

const ABAS = [['inicio','Início'],['goa','Form do GOA'],['tempo','Tempo'],['conversoes','Conversões'],['checklists','Checklists'],['estudo','Estudo'],['provas','Provas'],['revisao','Revisão R22'],['treino','Treino'],['materiais','Materiais'],['contrato','Contrato'],['gastos','Gastos'],['compras','Compras'],['anotacoes','Anotações'],['fotos','Fotos e vídeos'],['fip','FIP'],['diario','Diário de voo'],['acessos','Acessos e rotas'],['duvidas','Dúvidas'],['tutoriais','Tutoriais'],['navegacao','Navegação visual'],['planovoo','Plano de voo'],['pesobal','Peso e balanceamento'],['apps','Apps de voo'],['meus','Meus materiais'],['explodida','Vista explodida']];
// Importação de voos pelo link hangar.html#importar=<JSON em base64url> (o mesmo do Diário): abre a aba Diário já com a tela de conferência.
// Fica guardado na sessão para sobreviver ao login (que recarrega a página).
const lerImportar = () => { try { return sessionStorage.getItem('hangar-importar') || ''; } catch { return ''; } };
let importarHash = /^#importar=/.test(location.hash) ? location.hash : lerImportar();
if (importarHash) { try { sessionStorage.setItem('hangar-importar', importarHash); history.replaceState(null, '', location.pathname + location.search + '#diario'); } catch {} }
// Abas em dois níveis: 5 assuntos, cada um com suas abas (as 18 abas continuam as mesmas)
const GRUPOS = [['Hoje', ['inicio','goa','tempo','conversoes']], ['Voo', ['diario','navegacao','planovoo','pesobal','apps','checklists','fip','treino']], ['Estudo', ['estudo','materiais','meus','provas','explodida','revisao']], ['Turma', ['contrato','gastos','compras','acessos','tutoriais']], ['Pessoal', ['anotacoes','fotos']]];
const NOME_ABA = Object.fromEntries(ABAS);
// Dúvidas não pertence a nenhum assunto: tem botão próprio ao lado de Pessoal (grupo -1)
const grupoDe = (k) => k === 'duvidas' ? -1 : Math.max(0, GRUPOS.findIndex((g) => g[1].includes(k)));
const ultimoDoGrupo = {};
let aba = importarHash ? 'diario' : (location.hash || '').slice(1); if (!ABAS.some(a => a[0] === aba)) aba = 'inicio';
let horasTurma = null, voosProntos = false, horasProntas = false, erroHoras = '';   // ranking de horas: total de quem entrou; voosProntos = diário lido do servidor
const syncHoras = () => sincronizarHoras({ db, uid: user?.uid, nome: membro?.nome, voos: meusVoos, pronto: voosProntos && horasProntas, lista: horasTurma, aoFalhar: (e) => { if (erroHoras === e) return; erroHoras = e; if (aba === 'inicio' && !digitandoPix()) render(); } });
let user = null, membro = null, grupo = null, membros = [], mats = [], gastos = [], compras = [], errCompras = '', anotacoes = [], errAnotacoes = '', minhasDuvidas = [], faqDuvidas = [], pendDuvidas = null, errDuvidas = '', notasProvas = [], meusDocs = [], meusVoos = [], meusDias = [], diaOutro = '', parar = [], trocandoPix = false;

// ---------- conteúdo ----------
const CRONO = [
  // Urgente (02/12/2026): material novo da EACAR para estudar e revisar já. Fica no topo do Estudo e no Início até a pessoa marcar os três itens.
  { dia: 'urgente', urgente: true, nome: '⚠ URGENTE: Plano de voo no FPL BR (guia da EACAR)', meta: '≈ 2 h · chegou em 02/12', itens: [
    { id: 'u1', t: 'Regras, a nossa rota e o app (págs. 2 a 9)', d: 'Simplificado (PVS) x completo (PVC); prazos: enviar o PVS até 10 min antes da EOBT, validade EOBT + 45 min, DLA, CHG e CNL até EOBT + 35. A REH ECHO até o portão ATUBA, o R22 dentro do plano e o cadastro no SIGMA.', l: [['pdf','eacarfpl','Guia de Plano de Voo no FPL BR (EACAR)']] },
    { id: 'u2', t: 'O plano simplificado item a item (págs. 10 a 19)', d: 'Itens 7 a 19 com o voo SISY ⇄ SBBI: matrícula sem hífen, V G, R22/L, S/C, hora em UTC, rota em coordenadas, RMK/ com o corredor, autonomia mais 20 min. Depois: DLA, CHG, CNL e a primeira chamada.', l: [['pdf','eacarfpl','Guia, págs. 10 a 19']] },
    { id: 'u3', t: 'Completo, erros comuns e treino (págs. 20 a 27)', d: 'O que muda no completo (DOF/, níveis VFR), por que o plano volta, os exercícios e o verdadeiro ou falso (meta: 10 de 12). Preencha o "Meu plano" e mostre ao instrutor; imprima a cola de bolso.', l: [['pdf','eacarfpl','Guia, págs. 20 a 27']] },
  ]},
  { dia: 'base', nome: '1. Antes dos primeiros voos', meta: '≈ 3 h · comandos e aerodinâmica', itens: [
    { id: 'c1', t: 'Os quatro comandos do R22', d: 'Cíclico em "T", coletivo com correlador, manete com governador e pedais. Leia a aba Revisão R22 e o POH seção 7 (pág. 7-4 a 7-9).', l: [['pdf','r22poh','POH R22'], ['yt','helicopter controls explained cyclic collective pedals','Vídeos: comandos']] },
    { id: 'c2', t: 'Aerodinâmica que aparece no 1º voo', d: 'Torque e rotor de cauda, efeito solo (IGE/OGE), sustentação translacional (ETL), deriva de translação e dissimetria de sustentação.', l: [['pdf','delanir','Delanir PPH'], ['yt','helicopter translational lift ground effect explained','Vídeos: ETL e efeito solo']] },
    { id: 'c3', t: 'Ver o pairado antes de fazer', d: 'Assista a aulas de pairado no R22 prestando atenção aos pequenos movimentos: o cíclico "pressiona", não "empurra".', l: [['yt','R22 hovering lesson first lesson','Vídeos: pairado no R22']] },
  ]},
  { dia: 'limites', nome: '2. Limites, emergências, tráfego e fonia', meta: '≈ 3 h', itens: [
    { id: 'c4', t: 'Limitações do R22 (POH seção 2)', d: 'RPM verde 101–104%, buzina abaixo de 97%, Vne 102 KIAS, solo só no assento direito, sem baixo G.', l: [['pdf','r22poh','POH R22'], ['pdf','r22br','Suplemento Brasileiro']] },
    { id: 'c5', t: 'Reflexos de emergência', d: 'Pane de motor e autorrotação, baixa RPM, gelo no carburador, rolamento dinâmico, anel de vórtice, baixo G. Leia as Safety Notices 10, 11, 22, 24, 25, 38 e 42.', l: [['pdf','sn11','SN-11 baixo G'], ['pdf','sn10','SN-10 baixa RPM'], ['pdf','sn38','SN-38 autorrotação'], ['yt','Robinson R22 low G mast bumping safety','Vídeos: baixo G']] },
    { id: 'c6', t: 'Circuito de helicópteros e fonia básica', d: 'ICA 100-4 (regras para helicópteros) e MCA 100-16 (fraseologia). Depois, faça 3 cenários na aba Treino › Fonia.', l: [['pdf','ica1004','ICA 100-4'], ['pdf','mca10016','MCA 100-16']] },
    { id: 'c7', t: 'METAR de Curitiba', d: 'Decodifique os METAR de SBCT e SBBI do dia (aba Treino) e decida GO ou NO-GO para VFR.', l: [['pdf','codmet','Códigos meteorológicos']] },
  ]},
  { dia: 'prevoo', nome: '3. Pré-voo', meta: '≈ 1 h 30', itens: [
    { id: 'c9', t: 'Pré-voo do R22 (POH 4-1 a 4-6)', d: 'A volta na aeronave em 13 estações, antes da partida e o cheque de motor.', l: [['pdf','r22poh','POH R22'], ['yt','Robinson R22 preflight inspection','Vídeos: pré-voo']] },
  ]},
  { dia: 'curso', nome: 'Durante o curso', meta: 'depois de cada voo, 20 min', itens: [
    { id: 'c11', t: 'Lançar cada voo no Diário de voo no mesmo dia', d: 'Horário de início e fim, pousos e o que foi treinado (aba Diário de voo).', l: [] },
    { id: 'c12', t: 'Anotar o que o instrutor corrigiu', d: 'Rever antes do próximo voo e trocar ideia com a turma.', l: [] },
    { id: 'c13', t: 'Perguntar à EACAR', d: 'Prefixo e S/N do R22 de instrução, áreas de treino, se o programa cobre os 5 temas da SFAR 73 e quanto duplo comando antes do solo.', l: [] },
  ]},
  { dia: 'esquilo', nome: '2º momento: Esquilo (depois do PPH)', meta: 'sem pressa · livro Domínio da Máquina (Cmte Deccache, 2024)', itens: [
    { id: 'e1', t: 'Cap. 1 e 2: prática e procedimentos normais', d: 'Por que treinar emergência de verdade; táxi até 5 ft, decolagem com PMC sem entrar na curva do homem-morto e aproximação sem ficar "pendurado". Livro pág. 18 a 42.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e2', t: 'Cap. 3.1: falha do sistema hidráulico', d: 'Voe a máquina primeiro, 40 a 60 kt, corte SEMPRE pelo interruptor do coletivo (nunca pelo HYDR TEST no B2/B3) e pouso sem pairar. Livro pág. 48 a 66.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e3', t: 'Cap. 3.2: falhas do governador (B/B2)', d: 'Baixa e alta vazão de combustível: como manter a NR na faixa verde com manete e coletivo. Livro pág. 67 a 80.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e4', t: 'Cap. 3.3: falhas do rotor de cauda', d: 'Acionamento x comando de passo, teste com HYDR TEST para diferenciar, pouso sem pedais e arremetida. Livro pág. 81 a 106.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e5', t: 'Cap. 3.4: falha de motor e autorrotação', d: 'Entrada, descida controlada, flare e pouso; cruzeiro, pairados, táxi e decolagem por faixa de velocidade. Livro pág. 107 a 153.', l: [['pdf','dominio','Domínio da Máquina'], ['yt','HAI Autorotations Reality Exposed','Vídeo: Autorotations Reality Exposed']] },
    { id: 'e6', t: 'Cap. 3.5: transparência de servocomandos', d: 'Alta velocidade + peso + G: rolamento à direita e nariz para cima. Reação: baixar o coletivo e aliviar a arfagem. Livro pág. 155 a 163.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e7', t: 'Cap. 4: estudos de caso PT-HMS e PT-HYW', d: 'Dois acidentes de Esquilo ligados ao sistema hidráulico, com as lições para treino e procedimento. Livro pág. 165 a 186.', l: [['pdf','dominio','Domínio da Máquina']] },
    { id: 'e8', t: 'Decorar as emergências críticas do Esquilo do CBMERJ', d: 'Conferir cada pane com o manual de voo do B2 e do B3/H125 da corporação (o livro avisa que as versões de manual variam).', l: [] },
  ]},
];
const SN = [['sn10','SN-10','Baixa RPM: estol do rotor'],['sn11','SN-11','Baixo G: extremamente perigoso'],['sn22','SN-22','Anel de vórtice'],['sn24','SN-24','Estol de rotor por baixa RPM'],['sn25','SN-25','Gelo no carburador'],['sn29','SN-29','Piloto de avião em helicóptero'],['sn32','SN-32','Vento forte e turbulência'],['sn38','SN-38','Autorrotação de treino'],['sn41','SN-41','Distrações do piloto'],['sn42','SN-42','Guinada inesperada']];
// ---------- checklists ----------
// Cartões da EACAR (R22 Beta II), transcritos para marcar item a item. Vale o cartão da aeronave e o instrutor.
const CHECK = [
  { id: 'prevoo', nome: 'Pré-voo externo', pdf: 'eacarpre', grupos: [
    ['Janela de inspeção', [['Master switch','Ligada'],['Luzes pressão do óleo / alternador','Ligadas'],['Luzes de aviso','Checadas'],['Liquidômetro','Checado'],['Master switch','Desligada'],['Tanque aux.','Nível / tampa fechada / sem vazamentos'],['Transmissão principal','Nível do óleo / sem vazamentos'],['Freio rotor','Checado / solto'],['Flexplate','Sem rachaduras e porcas fixas'],['Yoke flanges','Sem rachaduras'],['Tela temp transmissão principal','Normal'],['Roda livre','Sem vazamentos'],['Tomada estática','Desobstruída / firme'],['Terminais esféricos','Livres e sem folgas'],['Treliças','Sem rachaduras / dobras'],['Braçadeiras','Apertadas'],['Controle do rotor de cauda','Livre'],['Janela de inspeção','Fechada']]],
    ['Motor, lado direito', [['Duto de ar','Fixo'],['Concha do aquecimento carb.','Fixa'],['Defletoras do motor','Sem rachaduras'],['Terminais elétricos','Checados'],['Linha de combustível','Sem vazamentos'],['Radiador de óleo','Desobstruído'],['Linhas de óleo','Sem vazamentos e atrito'],['Escapamento do motor','Sem rachaduras'],['Condição geral do motor','Checada'],['Correias em V','Tensão / condição'],['Roda livre','Sem vazamentos'],['Rolamento superior','Sem vazamentos / tela temp'],['Sulco da polia inferior','Suave e uniforme'],['Flexplate','Sem rachaduras e porcas fixas'],['Yoke flanges','Sem rachaduras'],['Treliças','Sem rachaduras / dobras'],['Controle do rotor de cauda','Livre']]],
    ['Motor, parte traseira', [['Porca central do fan','Frenada e alinhada'],['Fan','Sem rachaduras'],['Rolamento inferior','Tela temp']]],
    ['Empenagem', [['Estabilizadores','Sem rachaduras'],['Braçadeiras','Apertadas'],['Luzes','Checadas']]],
    ['Rotor de cauda', [['Caixa de 90°','Nível do óleo / sem vazamentos / tela temp'],['Pás','Limpas, sem danos ou rachaduras'],['Terminais esféricos','Livres e sem folgas'],['Porcas','Apertadas'],['Parafuso e rolamento do batimento','Checado'],['Bellcrank','Livre e sem folga']]],
    ['Cone de cauda', [['Rebites','Fixos'],['Superfície da cauda','Sem amassos / rachaduras'],['Luz da strobe','Fixa'],['Antena','Fixa'],['Parafusos de fixação','Apertados']]],
    ['Motor, lado esquerdo', [['Defletora do motor','Sem rachaduras'],['Escapamento do motor','Sem rachaduras'],['Nível do óleo do motor','Entre 4 e 6 qt'],['Linha de combustível','Sem vazamentos'],['Haste da manete','Atuando'],['Bateria e relay','Fixos'],['Correia do alternador','Tensão e condição'],['Treliças','Sem rachaduras / dobras'],['Condição geral do motor','Checada'],['Tanque de combustível','Nível / tampa fechada / sem vazamentos']]],
    ['Rotor principal (não puxe a pá para baixo: levante a oposta)', [['Pás','Limpas, sem danos ou rachaduras'],['Guarda-pó','Fixo e sem vazamentos'],['Parafusos da cabeça do rotor','Contrapinos instalados'],['Terminais esféricos','Livres e sem folgas'],['Porcas','Apertadas'],['Link de mudança de passo','Frenado'],['Braçadeiras','Apertadas'],['Tesoura da estrela rotativa','Sem folga excessiva']]],
    ['Fuselagem', [['Compartimento de bagagem','Checado'],['Comandos removíveis','Fixos ou armazenados'],['Comando do coletivo','Ambos desobstruídos'],['Cintos','Checados'],['Portas','Contrapinos instalados'],['Trem de pouso','Checado'],['Rodas de manobra','Removidas'],['Luzes de navegação e farol de pouso','Checados'],['Tubo de pitot','Desobstruído'],['Bolha (plex)','Checada e limpa'],['Abertura de ventilação','Desobstruída']]],
    ['Interior', [['Itens soltos','Removidos ou armazenados'],['Instrumentos, switches e controles','Checados']]],
  ]},
  { id: 'antes', nome: 'Antes do acionamento', pdf: 'eacaracio', grupos: [
    ['Antes do acionamento', [['Cintos','Afivelados'],['Fricção cíclico / coletivo','Solta'],['Cíclico / coletivo / pedais','Comandos livres'],['Manete','Toda livre'],['Coletivo todo embaixo','Fricção presa'],['Cíclico neutro','Fricção presa'],['Pedais','Neutros'],['Freio rotor','Solto'],['Luz de mapa','Apagada'],['Válvula de combustível','Aberta'],['Disjuntores','Todos para baixo'],['Governador','Desligado'],['Farol de pouso','Desligado'],['Aquecimento do carburador','Abaixado e destravado'],['Trim','Abaixado'],['Mistura','Rica'],['Guarda-mistura','Instalado'],['Aviônicos e switches','Desligados'],['Clutch','Desengrazada'],['Altímetro','Ajustado']]],
  ]},
  { id: 'acion', nome: 'Acionamento e táxi', pdf: 'eacaracio', grupos: [
    ['Acionamento e táxi', [['Master switch','Ligado'],['Girar manete para priming','Se necessário'],['Manete','Fechada'],['Área','Livre'],['Strobe','Ligada'],['Ignição','Start, depois Both'],['Luz starter on','Apagada'],['Marcha lenta','RPM 50 a 60%'],['Clutch','Engrazada'],['Alternador','Ligado'],['Pás girando','Menos de 5 s'],['Pressão do óleo em 30 s','Mín. 25 psi'],['Aviônicos e rádio','Ligados'],['Headset','Colocados'],['Luz da clutch','Apagada'],['Aquecimento','RPM 70 a 75%'],['Instrumentos','Todos no arco verde'],['Cheque de magnetos a 75%','Queda máx. 7% em 2 s'],['Aquecimento do carburador','Carb temp aumenta / diminui'],['Cheque de roda livre a 75%','Agulhas de RPM separam'],['Portas','Travadas'],['Placar de limite de VNE e P.A.','Checados'],['Fricção: cíclico, depois coletivo','Soltas'],['Governador ON','RPM 102 a 104%'],['Luzes de aviso','Todas apagadas'],['Levantar coletivo, reduzir RPM','Buzina / luz a 97%']]],
  ]},
  { id: 'corte', nome: 'Corte', pdf: 'eacaracio', grupos: [
    ['Corte', [['Coletivo','Todo para baixo'],['Cíclico / pedais','Neutros'],['Governador','Desligado'],['Ajustar manete','RPM 70 a 75%'],['Coletivo, depois cíclico','Travados'],['Aquecimento do carburador','Abaixado e travado'],['CHT','Abaixo de 350 °F'],['Manete','Fechada'],['Clutch','Desengrazada'],['Esperar 30 s','Cortar a mistura'],['Guarda-mistura','De volta na mistura'],['Magnetos / alternador / aviônicos','Desligados'],['Esperar 30 s','Aplicar freio rotor'],['Rotor parado / clutch apagada','Strobe e master switch OFF']]],
  ]},
];
const EMERG = [
  ['Falha de potência', ['Abaixe o coletivo, ajustando a RPM na faixa verde.','65 kt; reacionamento em voo se houver tempo.','A 40 ft inicie o flare; a 8 ft nivele.','Puxe o coletivo para amortecer o pouso.']],
  ['Falha de potência abaixo de 8 ft', ['Pedal direito para manter a proa.','Deixe o helicóptero descer.','Puxe o coletivo para amortecer o pouso.']],
  ['Perda do rotor de cauda em voo reto', ['Entre imediatamente em autorrotação.','Mantenha 70 kt se praticável.','Escolhido o local, manete além do batente e pouso em autorrotação normal.']],
  ['Perda do rotor de cauda no pairado', ['Feche a manete além do batente.','Deixe o helicóptero descer.','Puxe o coletivo para amortecer o pouso.']],
  ['Travamento do rotor de cauda', ['Use manete ou coletivo para orientar a proa: fechar a manete ou abaixar o coletivo guina para a esquerda; abrir a manete ou subir o coletivo guina para a direita.']],
  ['Fogo em voo', ['Autorrotação; se houver tempo: master bat OFF, ventilação da cabine ON, aquecimento da cabine OFF.','Motor funcionando: pouso normal e feche a válvula de combustível.','Motor parou: feche a válvula de combustível e pouse em autorrotação.']],
  ['Fogo elétrico', ['Master bat OFF e alternador OFF.','Pouse imediatamente, apague o fogo e inspecione os danos.']],
  ['Fogo no acionamento', ['Continue a partida para sugar as chamas e o combustível para dentro do motor.','Se pegar: 50 a 60% por pouco tempo, corte e inspecione.','Se não pegar: feche a válvula de combustível, master bat OFF, apague o fogo e inspecione.']],
  ['Pouso na água sem potência', ['Procedimento de pane de motor até tocar a água.','Cíclico para o lado ao tocar a água, para parar as pás.','Solte o cinto e saia quando as pás pararem.']],
  ['Pouso na água com potência', ['Pairado sobre a água: o passageiro sai e você se afasta.','Bat OFF, alt OFF, manete além do batente, pedal direito, coletivo todo em cima ao tocar a água.','Cíclico para o lado; solte o cinto e saia quando as pás pararem.']],
  ['Tacômetro com pane', ['Um só: use o que funciona.','Os dois: deixe o governador controlar a RPM e pouse assim que praticável.']],
  ['Pane do governador', ['Segure firme a manete para sobrepor o governador e passe o governador para OFF.']],
  ['Reacionamento em voo', ['Mistura toda rica, manete fechada.','Manete levemente aberta, starter com a mão esquerda.']],
];
const LUZES = [
  ['OIL','pe','Perda de pressão confirmada: pouse IMEDIATAMENTE. Continuar pode danificar o motor e causar falha.'],
  ['LOW FUEL','pe','Cerca de 1 US gal, uns 5 min de voo. Não use a luz como referência de combustível.'],
  ['CLUTCH','al','Acesa por mais de 10 s: puxe o disjuntor da clutch e pouse assim que praticável; com outra indicação de problema, pouse imediatamente.'],
  ['ALT','al','Desligue o que não é necessário, alternador OFF e ON após 1 s. Continuou acesa: pouse assim que praticável.'],
  ['BRAKE','al','Libere o freio do rotor imediatamente (em voo ou antes de dar partida).'],
  ['STARTER ON','al','Não apagou ao soltar a chave: corte a mistura e desligue a bateria na hora.'],
  ['GOV OFF','al','Governador desligado.'],
  ['LOW RPM','al','Abra a manete; se não bastar, alivie o coletivo (com altura) e, em voo à frente, cíclico para trás. Apaga com o coletivo todo embaixo.'],
  ['MR TEMP · MR CHIP · TR CHIP','al','Com ruído, vibração ou temperatura: pouse imediatamente. Sem outra indicação: pouse assim que praticável.'],
];
const VELOC = [['Decolagem e subida','60 kt'],['Maior razão de subida (Vy)','53 kt'],['Máximo alcance','83 kt'],['Autorrotação','65 kt']];
const VNE = [['SL',[102,102,102,102,102,102,102]],['2000',[102,102,102,102,102,99,96]],['4000',[102,102,102,98,94,91,87]],['6000',[102,98,94,90,87,82,77]],['8000',[94,90,86,80,75,69,64]],['10000',[86,80,74,68,62,57,0]],['12000',[74,67,61,0,0,0,0]],['14000',[61,0,0,0,0,0,0]]];
const MAPT = [['SL',['21.5','21.8','22.1','22.3','22.6','22.9','23.2']],['2000',['21.1','21.4','21.6','21.9','22.2','22.5','22.8']],['4000',['20.7','21.0','21.2','21.5','21.8','22.0','22.3']],['6000',['20.3','20.6','20.8','21.1','21.3','21.6','21.9']],['8000',['19.9','20.2','20.4','20.7','20.9','FT','FT']]];
const FONIA_SISY = [
  ['Táxi e circuito em SISY (coordenação 130,40)', ['Para coordenação 130,40, o PR-HMI acionado no spot da EACAR vai iniciar o táxi para a cabeceira 09 (ou 27, conforme o vento).','HMI alinha e decola da cabeceira 09 (ou alinha e mantém) no Graciosa.','HMI no través / na do vento / girando base / na final da 09 no Graciosa.']],
  ['Saindo para o Iraí ou área 531 (Controle Curitiba 119,95)', ['HMI decolado da cabeceira 09, segue com proa do Iraí, transfere Controle 119,95.','Controle Curitiba, bom dia, é o PR-HMI.','HMI decolado de SISY, notificado 1 hora, treinamento no Iraí 500 ft (ou na área 531, 500 ft).','Controle: acione o código transponder 0340. Você: 0340 para o HMI.']],
  ['Indo ao Bacacheri (Torre 118,90)', ['Ao Controle: HMI decolado de SISY, notificado 1 hora, intenções de toque e arremetida no Bacacheri.','Controle: acione 0340 e mantenha o setor do Iraí para coordenar com a Torre. Depois: coordene com a Torre em 118,90.','Torre Bacacheri, bom dia, é o PR-HMI. Torre: voe proa de Atuba e reporte na vertical.','Torre Bacacheri, o HMI está na vertical de Atuba. Torre: entre na perna do vento da 18 e reporte girando base.','HMI girando base da 18. Torre: autorizado o toque e arremetida na 18, vento 180° com 5 kt (o pedido varia: escute).','HMI arremeteu na 18, intenções de retornar ao SISY.']],
  ['Voltando a SISY', ['Controle Curitiba, o HMI arremeteu no Bacacheri. Controle: reporte no Iraí.','Controle, o HMI está na vertical do Iraí, visual com o local de pouso. Controle: frequência livre.','Para coordenação 130,40, o HMI se aproximando pelo setor X com proa tal; vai cruzar o ponto médio para ingressar na do vento da 09/27 (ou ingressa direto, conforme a cabeceira).','HMI na do vento / base / final da 09/27. HMI livrando o eixo da pista para o spot da EACAR.']],
];
let ckSel = 'prevoo';
const ckLer = (id) => { try { return JSON.parse(localStorage.getItem('ck-' + id) || '[]'); } catch { return []; } };
const ckGravar = (id, v) => { try { localStorage.setItem('ck-' + id, JSON.stringify(v)); } catch {} };
const ckCartao = () => `<div class="caixa destaque"><div class="rotulo">Antes de todo acionamento</div><h3>Checklists do R22 (EACAR)</h3>
      <p class="sub">Pré-voo externo, antes do acionamento, acionamento e táxi, corte, emergências e luzes de aviso, para marcar item a item.</p>
      <div class="linha-acao"><button class="pri" data-ckabrir="prevoo">✅ Pré-voo</button><button data-ckabrir="antes">Antes do acionamento</button><button data-ckabrir="acion">Acionamento</button><button data-ckabrir="corte">Corte</button><button data-ckabrir="emerg">🚨 Emergências</button></div></div>`;
const ckAbrir = (c) => c.querySelectorAll('[data-ckabrir]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); const v = b.dataset.ckabrir; if (v !== 'emerg') ckSel = v; irPara('checklists'); if (v === 'emerg') setTimeout(() => document.getElementById('ck-emerg')?.scrollIntoView({ behavior: 'smooth' }), 60); }));
const IDS = CRONO.flatMap(d => d.itens.map(i => i.id));
const feitos = (m) => IDS.filter(id => m?.estudo?.[id]).length;
// Materiais: marcação de estudo de cada um, em gastosMembros/{uid}.mat (ver matestudo.js)
const ehAdm = () => !!(user?.email && user.emailVerified && ADMINS.includes(user.email));
const ctxMat = () => ({ membro, ARQ, SN, mats, linkSeguro, uid: user?.uid, DRIVE_PASTA });
// O caderno de Meus materiais desenhado dentro da tela dividida dos Materiais (o material de um lado, o caderno do outro)
const cadernoAoLado = {
  desenhar(el) { el.innerHTML = `<section data-painel="meus">${telaMeus()}</section>`; ligarMascaras(el); ligarMeus(el, { db, user: () => user, toast, render: () => redesenharDivisao(true) }); },
  digitando: digitandoMeus, vendo: vendoMeus, ir: irMeus, assentar: assentarMeus, temNota: temNotaMeus,
  criarNota: (titulo, caderno) => criarNotaMeus({ db, uid: user.uid, titulo, caderno }),
};
// Marcações no PDF (09/12/2026): ficam em Meus materiais. PDF da turma marcado vira uma cópia lá (meus.js, copiaMeus).
const marcasMeus = {
  drivePronto, // sem a chave do Drive, o material da turma abre no leitor do Drive (sem marcação), como antes
  baixarDrive: (id, progresso) => baixarDriveMeus(id, progresso),
  copia: (origem) => copiaMeus(origem),
  criarCopia: (d) => criarCopiaMeus({ db, uid: user.uid, ...d }),
  ler: (id) => lerMarcasMeus(db, user.uid, id),
  gravar: (id, n, json) => gravarMarcasMeus(db, user.uid, id, n, json),
};
// PDF ou imagem de Meus materiais na tela dividida, com o caderno ao lado (página e nota guardadas em mat['p_' + id];
// a cópia de um material da turma usa a chave do material, para a página e a nota serem as mesmas dos dois lados)
function estudarArquivo(a, opc) {
  abrirDivisao({ k: a.origem || 'p_' + a.id, t: a.nome, arquivo: { id: a.id, url: () => urlArquivoMeus(db, user.uid, a), mime: a.mime, caderno: a.caderno || '' } },
    { membro: () => membro, hoje, toast, render: () => { if (aba === 'meus') render(); }, salvar: salvarMat, caderno: cadernoAoLado, meus: marcasMeus }, opc);
}
function salvarMat(k, v) {
  const m = { ...(membro.mat || {}) }; if (v) m[k] = v; else delete m[k]; membro.mat = m;
  return updateDoc(doc(db, 'gastosMembros', user.uid), { ['mat.' + k]: v || deleteField() });
}

// ---------- entrada ----------
const daUrl = new URLSearchParams(location.search).get('c');
if (daUrl) { try { localStorage.setItem(CHAVE_CODIGO, daUrl); } catch {} history.replaceState(null, '', location.pathname + location.hash); }
const codigoGuardado = () => { try { return localStorage.getItem(CHAVE_CODIGO); } catch { return null; } };

onAuthStateChanged(auth, async (u) => {
  user = u; parar.forEach((f) => f()); parar = []; definirChaveTurma(''); membro = null; grupo = null; membros = []; horasTurma = null; voosProntos = false; horasProntas = false; gastos = []; minhasDuvidas = []; faqDuvidas = []; pendDuvidas = null; errDuvidas = '';
  conta();
  if (!u) return telaLogin();
  try { const s = await getDoc(doc(db, 'gastosMembros', u.uid)); membro = s.exists() ? s.data() : null; }
  catch (e) { return aviso('Não foi possível abrir o Hangar (' + (e.code || e.message) + '). Recarregue a página.'); }
  if (!membro) return telaEntrar(daUrl || codigoGuardado());
  abrir();
});

function aviso(t) { $('#abas').innerHTML = ''; $('#conteudo').innerHTML = `<div class="caixa"><p>${esc(t)}</p></div>`; }
function conta() { $('#conta').innerHTML = user ? `<span>${esc(membro?.nome || user.displayName || '')}</span> <button class="mini" id="btSair">Sair</button>` : ''; $('#btSair')?.addEventListener('click', () => signOut(auth)); }

function telaLogin(erro) {
  $('#abas').innerHTML = '';
  $('#conteudo').innerHTML = `<div class="caixa destaque" style="align-items:center;text-align:center"><h2>Hangar da Turma</h2>
    <p class="intro">Estudo, revisão do R22, treino de METAR e fonia, materiais, gastos da turma e o seu diário de voo, num lugar só. Entre com a sua conta Google.</p>
    <button class="pri" id="btEntrar">Entrar com Google</button>${erro && erro !== 'navegador' ? `<p class="sub" style="color:var(--perigo)">${esc(erro)}</p>` : ''}${avisoNavegador(erro === 'navegador' || navegadorRuim(), location.origin + location.pathname + (codigoGuardado() ? '?c=' + codigoGuardado() : ''))}</div>`;
  ligarAviso();
  $('#btEntrar').onclick = async () => { const r = await entrarGoogle(auth); if (r) telaLogin(r); };
}

async function telaEntrar(codigo, erro) {
  $('#abas').innerHTML = '';
  let convite = null;
  if (codigo) { try { const s = await getDoc(doc(db, 'gastosConvites', codigo)); convite = s.exists() ? s.data() : null; } catch {} }
  if (!convite) {
    $('#conteudo').innerHTML = `<div class="caixa"><h2>Entrar na turma</h2>
      <p class="sub">${codigo ? 'Este código não é de nenhuma turma. Confira o link.' : 'Abra o link que o Juan mandou no grupo, ou cole aqui o código.'}</p>
      <form id="fCod" class="form"><label class="largo">Código ou link da turma<input id="cCod" required data-m="codigo" maxlength="300"></label><div class="largo linha-acao"><button class="pri" type="submit">Continuar</button></div></form></div>`;
    ligarMascaras($('#conteudo'));
    $('#fCod').onsubmit = (e) => { e.preventDefault(); const c = $('#cCod').value.trim().replace(/.*[?&]c=/, '').replace(/[&#].*$/, '').replace(/[^\w-]/g, '').slice(0, 64); if (!c) return; try { localStorage.setItem(CHAVE_CODIGO, c); } catch {} telaEntrar(c); };
    return;
  }
  const ocup = await nomesOcupados(db, codigo, convite.pessoas, user.uid);
  $('#conteudo').innerHTML = `<div class="caixa"><h2>${esc(convite.grupo)}</h2><p class="sub">Quem é você na turma?</p>
    <form id="fEntrar" class="form"><label class="largo">Seu nome<select id="eNome">${opcoesNomes(convite.pessoas, ocup)}</select></label>
      <label class="largo" id="eOutroL" hidden>Nome (como a turma te chama)<input id="eOutro" data-m="nome" maxlength="24"></label>
      <div class="largo linha-acao"><button class="pri" type="submit">Entrar</button></div></form><p class="sub" style="color:var(--perigo)">${esc(erro || '')}</p></div>`;
  const sel = $('#eNome');
  const outro = () => { $('#eOutroL').hidden = sel.value !== ''; }; sel.onchange = outro; outro(); ligarMascaras($('#conteudo'));
  $('#fEntrar').onsubmit = async (e) => {
    e.preventDefault();
    if (sel.value === '?' || !sel.value && !$('#eOutro').value.trim()) return telaEntrar(codigo, 'Escolha o seu nome na lista.');
    const nome = limparNome(sel.value || $('#eOutro').value, 24);
    if (nome.length < 2) return telaEntrar(codigo, 'Escreva o seu nome.');
    try {
      await entrarComNome(db, user, codigo, nome, convite.pessoas);
      membro = { nome, email: user.email, codigo }; abrir();
    } catch (e2) { telaEntrar(codigo, erroNome(e2)); }
  };
}

function abrir() {
  conta(); render();
  parar.push(onSnapshot(doc(db, 'gastosConvites', membro.codigo), (s) => { grupo = s.data() || null; if (aba === 'inicio' && !digitandoPix()) render(); }, () => {}));
  parar.push(onSnapshot(collection(db, 'gastosMembros'), (s) => {
    membros = s.docs.map((d) => ({ uid: d.id, ...d.data() }));
    const eu = membros.find((m) => m.uid === user.uid); if (eu) membro = eu;
    if ((aba === 'inicio' && !digitandoPix()) || aba === 'estudo') render();
  }, () => {}));
  parar.push(onSnapshot(collection(db, 'gastos'), (s) => {
    gastos = s.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (aba === 'inicio' && !digitandoPix()) render();
  }, () => {}));
  parar.push(onSnapshot(collection(db, 'compras'), (s) => {
    compras = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.em?.seconds || 9e9) - (a.em?.seconds || 9e9)); errCompras = '';
    if (aba === 'compras' && !digitandoCompras()) render();
  }, (e) => { errCompras = e.code === 'permission-denied' ? 'A lista de compras ainda está sendo ativada no banco. Tente daqui a pouco.' : 'Não deu para ler a lista (' + (e.code || e.message) + ').'; if (aba === 'compras') render(); }));
  // documentos dos voos do próprio piloto (aba DB e Ficha): para avisar no Início o que falta enviar
  parar.push(onSnapshot(collection(db, 'diario', user.uid, 'docs'), (s) => { meusDocs = s.docs.map((d) => ({ id: d.id, ...d.data() })); if (aba === 'inicio' && !digitandoPix()) render(); }, () => {}));
  parar.push(onSnapshot(collection(db, 'diario', user.uid, 'dias'), (s) => { meusDias = s.docs.map((d) => ({ iso: d.id, ...d.data() })); if (aba === 'inicio' && !digitandoPix() && !document.activeElement?.matches?.('#diaOutroTxt')) render(); }, () => {}));
  parar.push(onSnapshot(collection(db, 'diario', user.uid, 'voos'), { includeMetadataChanges: true }, (s) => { meusVoos = s.docs.map((d) => ({ id: d.id, ...d.data() })); if (!s.metadata.fromCache) voosProntos = true; syncHoras(); if (!s.docChanges().length) return; contagem(); if (aba === 'inicio' && !digitandoPix()) render(); }, () => {}));
  parar.push(onSnapshot(collection(db, 'horasTurma'), { includeMetadataChanges: true }, (s) => { const antes = horasTurma; horasTurma = s.docs.map((d) => ({ uid: d.id, ...d.data() })); if (!s.metadata.fromCache) horasProntas = true; syncHoras(); if ((!antes || s.docChanges().length) && aba === 'inicio' && !digitandoPix()) render(); }, () => { horasTurma = null; horasProntas = false; if (aba === 'inicio' && !digitandoPix()) render(); }));
  parar.push(onSnapshot(collection(db, 'provas'), (s) => {
    notasProvas = s.docs.map((d) => ({ uid: d.id, ...d.data() }));
    if (aba === 'provas' && !emProva()) render();
  }, () => {}));
  // Dúvidas: as minhas, as perguntas frequentes e (só para o Juan) as que esperam resposta
  const redDuv = () => { if (aba === 'duvidas' && !digitandoDuvidas()) render(); else pontoAbas(); };
  parar.push(onSnapshot(query(collection(db, 'duvidas'), where('uid', '==', user.uid)), (s) => { minhasDuvidas = s.docs.map((d) => ({ id: d.id, ...d.data() })); errDuvidas = ''; redDuv(); },
    (e) => { errDuvidas = e.code === 'permission-denied' ? 'A aba Dúvidas está sendo ativada no banco. Volte daqui a pouco.' : 'Não deu para ler as dúvidas (' + (e.code || e.message) + ').'; if (aba === 'duvidas') render(); }));
  parar.push(onSnapshot(collection(db, 'faq'), (s) => { faqDuvidas = s.docs.map((d) => ({ id: d.id, ...d.data() })); redDuv(); }, () => {}));
  parar.push(onSnapshot(query(collection(db, 'duvidas'), where('status', '==', 'aguardando')), (s) => { pendDuvidas = s.docs.map((d) => ({ id: d.id, ...d.data() })); redDuv(); }, () => { pendDuvidas = null; }));
  // Meus materiais: só os do próprio usuário (cadernos, notas e arquivos)
  // chave da REDEMET guardada pelo Juan para a turma toda (aba Tempo)
  parar.push(onSnapshot(doc(db, 'turmaConfig', 'redemet'), (s) => { definirChaveTurma(s.data()?.chave); if (aba === 'tempo') render(); }, () => definirChaveTurma('')));
  parar.push(...ouvirMeus({ db, uid: user.uid, aoMudar: () => { if (aba === 'meus' && !digitandoMeus()) render(); else redesenharDivisao(); } }));
  parar.push(onSnapshot(collection(db, 'anotacoes'), (s) => {
    anotacoes = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.em?.seconds || 9e9) - (a.em?.seconds || 9e9)); errAnotacoes = '';
    if (aba === 'anotacoes' && !digitandoAnotacoes()) render();
  }, (e) => { errAnotacoes = e.code === 'permission-denied' ? 'As anotações ainda estão sendo ativadas no banco. Tente daqui a pouco.' : 'Não deu para ler as anotações (' + (e.code || e.message) + ').'; if (aba === 'anotacoes') render(); }));
  parar.push(onSnapshot(collection(db, 'materiais'), (s) => {
    mats = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.titulo || '').localeCompare(b.titulo || ''));
    if (aba === 'materiais') render();
  }, () => {}));
}

// O que o atendente de dúvidas conhece do próprio Hangar: o texto que estas abas desenham, mais todos os checklists.
function conteudoParaDuvidas() {
  const out = [];
  for (const k of ['estudo', 'checklists', 'revisao', 'fip', 'contrato', 'acessos', 'materiais', 'tutoriais', 'navegacao', 'planovoo', 'pesobal', 'apps']) { try { out.push({ aba: NOME_ABA[k], html: TELAS[k]() }); } catch {} }
  try { CHECK.forEach((c) => out.push({ aba: 'Checklists', tit: c.nome, txt: c.grupos.map(([t, its]) => `${t}: ${its.map(([a, b]) => `${a} (${b})`).join('; ')}`).join('\n') })); } catch {}
  return out;
}

// ---------- telas ----------
function render() {
  // PDF de Meus materiais aberto com o caderno ao lado: a aba por trás não se redesenha, senão puxa a folha
  // do caderno (o editor é um só) para trás da tela dividida. Ao fechar a tela dividida, ela se redesenha.
  if (aba === 'meus' && divisaoAberta()) { redesenharDivisao(); return; }
  if (grupoDe(aba) >= 0) ultimoDoGrupo[grupoDe(aba)] = aba;
  pontoAbas();
  const c = $('#conteudo'), y = window.scrollY;
  c.innerHTML = `<section data-painel="${aba}">${(TELAS[aba]||TELAS.inicio)()}</section>`;
  ligarMascaras(c); (LIGAR[aba]||(()=>{}))(c);
  // o link de importação vale uma vez: o iframe do Diário já recebeu o hash
  if (aba === 'diario' && importarHash) { importarHash = ''; try { sessionStorage.removeItem('hangar-importar'); } catch {} }
  contagem(); window.scrollTo(0, y);
}
const estDuvidas = () => ({ minhas: minhasDuvidas, faq: faqDuvidas, pendentes: pendDuvidas, erro: errDuvidas });
// barra de assuntos e abas; o ponto vermelho marca material novo (Início) e resposta ou dúvida nova (Dúvidas)
function pontoAbas() {
  const nNovas = novNovas().length, nDuv = pontoDuvidas(estDuvidas()), g = grupoDe(aba);
  const ponto = (rot) => `<span class="novo-ponto" aria-label="${rot}"></span>`;
  $('#abas').innerHTML = `<div class="nv1" role="tablist" aria-label="Assuntos">${GRUPOS.map(([n, ks], i) => `<button role="tab" aria-selected="${i === g}" data-grupo="${i}">${n}<small>${ks.length} ${ks.length === 1 ? 'aba' : 'abas'}</small>${i === 0 && nNovas ? ponto('material novo') : ''}</button>`).join('')}<button class="nv-duv" role="tab" aria-selected="${g < 0}" data-aba="duvidas"><i aria-hidden="true">?</i>Dúvidas${nDuv ? ponto('dúvida nova') : ''}</button></div>
    ${g < 0 ? '' : `<div class="nv2" role="tablist" aria-label="Abas">${GRUPOS[g][1].map((k) => `<button class="aba" role="tab" aria-selected="${k === aba}" data-aba="${k}">${NOME_ABA[k]}${k === 'inicio' && nNovas ? ponto('material novo') : ''}</button>`).join('')}</div>`}`;
}
// Fim do curso: o Juan regressou de aeronave em 13/12/2026. Depois disso a contagem para e o cartão diário do GOA some.
const FIM_CURSO = '2026-12-13';
const cursoAcabou = () => hoje() > FIM_CURSO;
function contagem() {
  const dia = Math.floor((Date.parse(cursoAcabou() ? FIM_CURSO : hoje()) - Date.parse('2026-11-03')) / 864e5) + 1;
  // dias efetivos de voo: datas diferentes com voo no Diário (ou dia marcado "voou") do próprio piloto
  const voados = new Set([...meusVoos.map((v) => v.data), ...meusDias.filter((d) => d.voou).map((d) => d.iso)].filter(Boolean)).size;
  const efet = voados ? `<span class="efet"><b>${voados}</b> ${voados === 1 ? 'dia efetivo de voo' : 'dias efetivos de voo'}</span>` : '';
  if (cursoAcabou()) { $('#contagem').innerHTML = `<b>✅</b><span>curso concluído em 13/12 · ${dia} dias</span>` + efet; return; }
  $('#contagem').innerHTML = (dia < 1 ? `<b>${1 - dia}</b><span>dia(s) para o curso</span>` : dia <= 59 ? `<b>${dia}º</b><span>dia de curso</span>` : '') + (dia >= 1 ? efet : '');
}
function irPara(k) { aba = k; try { history.replaceState(null, '', '#' + k); } catch {} render(); window.scrollTo(0, 0); }
// allow="microphone": a página de gastos deixa falar o gasto (reconhecimento de voz do navegador)
// Formulário diário do GOA (Acompanhamento PPH/2026, Contrato 089/2026): um por atividade, todo dia, inclusive sem voo.
const FORM_GOA = 'https://forms.gle/vFepv8CD5RDd7Ret7';
function instrutoresConhecidos() {
  const m = new Map();
  for (const v of meusVoos) if (v.instrutor) m.set((v.canacInstrutor || v.instrutor).toString(), { nome: v.instrutor, canac: String(v.canacInstrutor || '') });
  return [...m.values()];
}
// Voos do Diário (registros de horas ou só documentos), na ordem, com o que falta: DB e/ou ficha
function pendenciasDocs() {
  const g = new Map();
  for (const v of meusVoos) g.set(v.id, { id: v.id, data: v.data, ini: v.inicio || '' });
  for (const d of meusDocs) if (!g.has(d.voo)) g.set(d.voo, { id: d.voo, data: d.data || d.voo.slice(0, 10), ini: d.voo.slice(11) });
  const lista = [...g.values()].sort((a, b) => (a.data + a.ini).localeCompare(b.data + b.ini));
  lista.forEach((x, i) => { x.aula = i + 1; x.falta = [['db', 'o DB'], ['ficha', 'a ficha']].filter(([t]) => !meusDocs.some((d) => d.voo === x.id && d.tipo === t)).map(([, n]) => n); });
  // dia marcado "voou" e sem nenhum documento daquela data: esqueceu os dois
  const semNada = meusDias.filter((d) => d.voou && !lista.some((x) => x.data === d.iso)).map((d) => ({ id: d.iso, data: d.iso, aula: null, falta: ['o DB', 'a ficha'] }));
  return { total: lista.length, pend: [...lista.filter((x) => x.falta.length), ...semNada].sort((a, b) => b.data.localeCompare(a.data)) };
}
// "Voou hoje?" (só para o próprio piloto): diario/{uid}/dias/{AAAA-MM-DD} = { voou, motivo, outro }.
// O motivo já diz o que marcar no "Registro de dia sem atividade" do formulário do GOA.
const MOTIVOS = { chuva: ['🌧️ Mau tempo / chuva', 'Condições meteorológicas'], vento: ['💨 Vento', 'Condições meteorológicas'], fds: ['📅 Fim de semana / sem voo programado', 'Folga / intervalo previsto no cronograma'], outro: ['Outro', 'Outro motivo'] };
const isoMenos = (n) => { const d = new Date(Date.parse(hoje() + 'T12:00:00')); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };
function perguntaDia(iso, rotulo) {
  const r = meusDias.find((d) => d.iso === iso), temDoc = meusDocs.some((d) => (d.data || d.voo.slice(0, 10)) === iso);
  if (r?.voou === false) { const m = MOTIVOS[r.motivo] || MOTIVOS.outro;
    return `<div class="dia-res">Sem voo ${rotulo}: <b>${esc(r.motivo === 'outro' && r.outro ? r.outro : m[0])}</b> <span class="sub">· no formulário do GOA: "Não" › motivo "${esc(m[1])}"</span> <button class="mini" data-goa-sem="${iso}">📋 Formulário já preenchido</button> <button class="mini fantasma" data-dia-mudar="${iso}">mudar</button></div>`; }
  if (r?.voou || temDoc) return temDoc ? '' : `<div class="dia-res">Voou ${rotulo}: guarde o DB e a ficha (está na lista acima). <button class="mini fantasma" data-dia-mudar="${iso}">mudar</button></div>`;
  const aberto = diaOutro === iso;
  return `<div class="dia-perg"><b>Voou ${rotulo}?</b>
    <div class="linha-acao"><button class="mini pri" data-dia="${iso}" data-voou="1">🚁 Sim</button>${Object.entries(MOTIVOS).map(([k, [t]]) => `<button class="mini" data-dia="${iso}" data-motivo="${k}">${k === 'outro' ? 'Não: outro motivo' : 'Não: ' + t}</button>`).join('')}</div>
    ${aberto ? `<div class="linha-acao"><input id="diaOutroTxt" maxlength="60" placeholder="Qual? (ex.: aeronave em manutenção)"><button class="mini pri" data-dia-outro="${iso}">Salvar</button></div>` : ''}</div>`;
}
function perguntaOntem() {
  const iso = isoMenos(1);
  return meusDias.some((d) => d.iso === iso) || meusDocs.some((d) => (d.data || d.voo.slice(0, 10)) === iso) ? '' : perguntaDia(iso, `ontem (${iso.split('-').reverse().join('/').slice(0, 5)})`);
}
async function marcarDia(iso, dados) {
  try { await setDoc(doc(db, 'diario', user.uid, 'dias', iso), { ...dados, em: serverTimestamp() }); diaOutro = ''; if (dados.voou) toast('Marcado: voou.'); }
  catch (e) { toast('Não salvou: ' + (e.code === 'permission-denied' ? 'o "voou hoje?" ainda está sendo ativado no banco.' : e.code || e.message)); }
}
const cartaoGoa = () => `<div class="caixa goa-cartao">
  <div class="goa-topo"><span class="goa-ico">📋</span><div><div class="rotulo">Todo dia · exigência do GOA</div><h3>Acompanhamento diário do curso</h3>
    <p class="sub">Uma resposta para cada atividade (dois voos = duas respostas). Dia sem voo também: marque "Não" e informe o motivo.</p></div></div>
  <div class="linha-acao"><button class="pri goa-bt" data-ir="goa">📷 Preencher pela foto da ficha</button><a class="btn" href="${FORM_GOA}" target="_blank" rel="noopener">Formulário em branco ↗</a><button data-ir="contrato">📜 O que diz o contrato</button></div>
  <p class="sub">Foto ou PDF da ficha → o Hangar lê e abre o formulário já preenchido na sua conta. Você confere as páginas e envia.</p>
  <div class="goa-docs ok">${perguntaDia(hoje(), 'hoje')}${perguntaOntem()}</div>
  <details class="goa-como"><summary>Como preencher (8 páginas)</summary><ol>
    <li><b>Identificação:</b> seu nome na lista, a data e se houve instrução. Se não houve, o formulário pula para "Dia sem atividade" (motivo, se a escola avisou e a nova data).</li>
    <li><b>Atividade:</b> tipo (voo de instrução, ground school, simulador...), se estava no cronograma, horários efetivos de início e fim, a fase (Fase 1 – Adaptação, por enquanto) e a missão como está na ficha (ex.: INCT-02).</li>
    <li><b>Dados do voo:</b> modelo e matrícula (R22, PR-HMI), instrutor e CANAC, saída e destino (SISY), horas de decolagem e pouso, tempo de voo lançado na ficha, natureza (duplo comando), decolagens, pousos e rota.</li>
    <li><b>Instrução:</b> briefing, debriefing, se o instrutor passou os pontos a melhorar, o grau da ficha, se precisa repetir e o parecer.</li>
    <li><b>Documentação:</b> a escola passou a enviar a Ficha de Avaliação e o Diário de Bordo automaticamente — não é mais preciso anexar foto nem PDF.</li>
    <li><b>Execução do contrato:</b> aeronave, instrutor e material disponíveis, se a atividade foi integral e se houve ocorrência.</li>
    <li><b>Declaração</b> e enviar.</li></ol></details>
</div>`;
const ctxProvas = { db, user: () => user, membro: () => membro, notas: () => notasProvas, arq: ARQ, toast, render: () => { if (aba === 'provas') render(); } };
const quadro = (pag, titulo, hash = '') => `<iframe class="quadro" src="${pag}?embed=1${hash}" title="${titulo}" loading="lazy" allow="microphone; fullscreen" allowfullscreen></iframe>`;

const TELAS = {
inicio(){
  const avisoNovo = cartaoNovidades();
  const f = feitos(membro), link = `${location.origin}${location.pathname}?c=${membro.codigo}`;
  const turma = membros.slice().sort((a,b) => (a.nome||'').localeCompare(b.nome||''));
  const faltam = (grupo?.pessoas || []).filter((p) => !membros.some((m) => m.nome === p));
  const pix = caixaPix(membro, trocandoPix);
  return `${avisoNovo}${cursoAcabou() ? '' : cartaoGoa()}${pix ? `<div class="caixa destaque">${pix}</div>` : ''}
  <div class="caixa"><div class="cab"><div class="rotulo">Seus acertos da turma</div><button class="mini" data-ir="gastos">Ver os gastos</button></div>
    ${alertaAcertos(calcular(gastos), membro.nome, membros, gastos)}
    ${membro.pix && !trocandoPix ? `<p class="sub">Sua chave Pix: <b>${esc(membro.pix)}</b> <button class="mini" data-pix-trocar>Trocar</button></p>` : ''}</div>
  <div class="grade hr-grade"><div class="caixa"><div class="cab"><div class="rotulo">Tempo agora</div><button class="mini" data-ir="tempo">METAR, TAF e previsão</button></div><div id="tpInicio" class="sub">buscando o METAR…</div></div>
  ${cartaoHoras({ lista: horasTurma, uid: user.uid, membros, erro: erroHoras })}</div>
  ${ckCartao()}<div class="grade">
    ${cartaoEstudando(ctxMat())}
    ${(() => { const u = CRONO.find((d) => d.urgente), falta = u ? u.itens.filter((i) => !membro?.estudo?.[i.id]).length : 0; return falta ? `<div class="caixa est-urgente"><div class="rotulo">⚠ Estudo urgente</div><h3>${esc(u.nome.replace(/^⚠ URGENTE: /, ''))}</h3><p class="sub">Material novo da escola para estudar e revisar já. Faltam ${falta} de ${u.itens.length} partes.</p><div class="linha-acao"><button class="pri" data-ir="estudo">Abrir no Estudo</button>${pdf('eacarfpl', 'Abrir o guia (PDF)')}</div></div>` : ''; })()}
    <div class="caixa destaque"><div class="rotulo">Olá, ${esc(membro.nome)}</div><h3>Seu estudo: ${f} de ${IDS.length} itens</h3><div class="barra"><i style="width:${f/IDS.length*100}%"></i></div>
      <p class="sub">Comandos, aerodinâmica, limites e emergências do R22, tráfego e fonia; depois, o Esquilo. Marque cada item ao terminar.</p>
      <div class="linha-acao"><button class="pri" data-ir="estudo">Abrir o cronograma</button><button data-ir="revisao">Revisão R22</button></div></div>
    <div class="caixa"><div class="rotulo">Atalhos</div><div class="linha-acao">
      <button class="pri" data-ir="diario">📒 Lançar voo</button><button data-ir="fip">🎯 FIP do curso</button><button data-ir="tempo">🌤️ Tempo</button><button data-ir="gastos">💸 Lançar gasto</button><button data-ir="compras">🛒 Lista de compras${compras.filter((x) => !x.feito).length ? ` (${compras.filter((x) => !x.feito).length})` : ''}</button><button data-ir="provas">✍️ Provas (${totalQuestoes()} questões)</button><button data-ir="meus">📚 Meus materiais</button><button data-ir="anotacoes">📝 Anotações${anotacoes.filter((x) => !x.feito).length ? ` (${anotacoes.filter((x) => !x.feito).length})` : ''}</button><button data-ir="fotos">📸 Fotos e vídeos</button><button data-ir="duvidas">❓ Tirar dúvida</button><button data-ir="tutoriais">🎬 Tutoriais</button><button data-ir="navegacao">🧭 Navegação visual</button><button data-ir="planovoo">🗺️ Plano de voo</button><button data-ir="pesobal">⚖️ Peso e balanceamento</button><button data-ir="apps">📱 Apps de voo</button><button data-ir="treino">🎧 Fonia e METAR</button><button data-ir="materiais">📄 Materiais</button><button data-ir="explodida">🚁 Vista explodida</button></div></div>
  </div>
  <div class="grade">
    <div class="caixa"><div class="rotulo">A turma</div>
      ${turma.map((m) => `<div class="membro"><span class="titulo">${esc(m.nome)}</span><span class="sub">${feitos(m)}/${IDS.length} do estudo</span></div>`).join('')}
      ${faltam.length ? `<p class="sub">Ainda não entraram: ${faltam.map(esc).join(', ')}.</p>` : ''}
      <div class="linha-acao"><button id="btLink">${navigator.share ? 'Compartilhar o link da turma' : 'Copiar o link da turma'}</button></div>
      <p class="sub">É um link só para tudo. Cada um entra com o próprio Google.</p><input type="hidden" id="lkTurma" value="${esc(link)}"></div>
    <div class="caixa"><div class="rotulo">O curso</div>
      <div class="titulo">Escola</div><div class="sub">EACAR – Escola de Aviação Civil Asas Rotativas · Aeródromo de Piraquara (SISY), R. Gerhard Von Scheidt, 29 · (41) 3669-3001</div>
      <div class="titulo">Aeronave</div><div class="sub">Robinson R22 Beta II (Lycoming O-360-J2A). O PPH no R22 sai com a classe HMNC.</div>
      <div class="titulo">Período</div><div class="sub">Formação prática de 03/11 a 31/12/2026.</div></div>
  </div>`;
},
tempo(){ return telaTempo({ admin: ehAdm() }); },
conversoes(){ return `<div class="cab"><h2>Conversões e calculadoras</h2></div><div id="cvSlot"></div>`; },
compras(){ return telaCompras(compras, errCompras); },
anotacoes(){ return telaAnotacoes(anotacoes, errAnotacoes); },
meus(){ return telaMeus(); },
duvidas(){ return telaDuvidas(estDuvidas()); },
tutoriais(){ return telaTutoriais(); },
navegacao(){ return telaNavegacao(); },
planovoo(){ return telaPlanoVoo(); },
pesobal(){ return telaPesoBal(); },
apps(){ return telaApps(); },
// Vista explodida (04/12/2026): entrou no lugar do botão do Simulador, que a turma não usava. É a página explodida.html aberta aqui dentro.
explodida(){ return `<p class="sub">Escolha a aeronave, toque nas peças para ver o que cada uma faz e use Explodir para separar o conjunto. Tem tutorial peça a peça e teste. <a href="explodida.html" target="_blank" rel="noopener">Abrir em página inteira</a></p>` + quadro('explodida.html', 'Vista explodida'); },
contrato(){ return telaContrato(ARQ); },
fotos(){ return telaFotos(); },
goa(){ return telaGoa(meusVoos); },
provas(){ return telaProvas(ctxProvas); },
estudo(){
  const f = feitos(membro);
  return `<div class="cab"><h2>Cronograma de estudo</h2><span class="selo la">${f}/${IDS.length} feitos</span></div>
  <p class="intro">Cada um marca o próprio progresso (a turma vê quantos itens cada um fez, na aba Início). Os PDFs abrem no Google Drive; os vídeos abrem a busca no YouTube.</p>
  ${cartaoAutorrotacao()}
  <div class="grade">${CRONO.map(d => `<div class="caixa${d.urgente ? ' est-urgente' : ''}"><div class="dia-cab"><b>${esc(d.nome)}</b><span class="sub">${esc(d.meta)}</span></div>
    <ul class="lista-check">${d.itens.map(i => { const ok = !!membro?.estudo?.[i.id]; return `<li class="${ok?'feito':''}"><button class="check" aria-pressed="${ok}" aria-label="Marcar ${esc(i.t)}" data-prog="${i.id}">✓</button><div class="txt"><div class="titulo">${esc(i.t)}</div><div class="sub">${esc(i.d)}</div><div class="links">${i.l.map(([tp,a,b]) => tp==='pdf' ? pdf(a,b) : `<a href="${yt(a)}" target="_blank" rel="noopener">▶ ${esc(b)}</a>`).join('')}</div></div></li>`; }).join('')}</ul></div>`).join('')}</div>`;
},
checklists(){
  const c = CHECK.find(x => x.id === ckSel) || CHECK[0], marc = ckLer(c.id), total = c.grupos.reduce((s, g) => s + g[1].length, 0);
  const OAT = [-20,-10,0,10,20,30,40], cabT = `<thead><tr><th>Alt. (ft)</th>${OAT.map(t => `<th class="n">${t}°</th>`).join('')}</tr></thead>`;
  let n = 0;
  return `<div class="cab"><h2>Checklists do R22</h2><span class="selo la">${marc.length}/${total} conferidos</span></div>
  <p class="intro">Cartões da EACAR para usar antes de todo acionamento. Toque em cada item ao conferir; "Zerar" limpa para o próximo voo. Vale o cartão da aeronave e o que o instrutor mandar.</p>
  <div class="chips">${CHECK.map(x => `<button class="chip" aria-pressed="${x.id===c.id}" data-cksel="${x.id}">${esc(x.nome)}</button>`).join('')}<button class="chip" data-ckir="ck-emerg">🚨 Emergências</button><button class="chip" data-ckir="ck-lim">Limites</button><button class="chip" data-ckir="ck-fonia">Fonia SISY</button></div>
  <div class="barra"><i style="width:${total ? marc.length/total*100 : 0}%"></i></div>
  <div class="linha-acao"><button data-ckzerar="1">Zerar este checklist</button><span class="links">${pdf(c.pdf, 'Cartão original')}</span></div>
  <div class="grade">${c.grupos.map(([t, its]) => `<div class="caixa"><h3>${esc(t)}</h3><ul class="lista-check">${its.map(([a, b]) => { const k = n++, ok = marc.includes(k); return `<li class="${ok?'feito':''}"><button class="check" aria-pressed="${ok}" aria-label="Conferir ${esc(a)}" data-ck="${k}">✓</button><div class="txt"><div class="titulo">${esc(a)}</div></div><div class="ck-val">${esc(b)}</div></li>`; }).join('')}</ul></div>`).join('')}</div>
  <div class="caixa destaque" id="ck-emerg"><h3>🚨 Procedimentos de emergência</h3><div class="grade">${EMERG.map(([t, ps]) => `<div><div class="titulo">${esc(t)}</div><ul class="ck-passos">${ps.map(p => `<li>${esc(p)}</li>`).join('')}</ul></div>`).join('')}</div><div class="links">${pdf('eacaremerg', 'Cartão de emergência')}</div></div>
  <div class="caixa"><h3>Luzes de aviso</h3>${LUZES.map(([l, cl, t]) => `<div class="ck-luz"><span class="selo ${cl}">${esc(l)}</span><span>${esc(t)}</span></div>`).join('')}</div>
  <div class="caixa" id="ck-lim"><h3>Limites e velocidades</h3><div class="linha-acao">${VELOC.map(([a, b]) => `<span class="selo la">${esc(a)}: ${esc(b)}</span>`).join('')}</div>
    <div class="rotulo">Vne (KIAS) por altitude-pressão e OAT</div><div class="tabela"><table>${cabT}<tbody>${VNE.map(([a, vs]) => `<tr><td class="titulo">${a}</td>${vs.map(v => `<td class="n">${v || '<span class="sub">sem voo</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="rotulo">Pressão de admissão máxima contínua (pol Hg) · decolagem (5 min): some 0,9</div><div class="tabela"><table>${cabT}<tbody>${MAPT.map(([a, vs]) => `<tr><td class="titulo">${a}</td>${vs.map(v => `<td class="n">${v === 'FT' ? '<span class="sub">acel. total</span>' : v}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>
  <div class="caixa" id="ck-fonia"><h3>Fonia do circuito SISY (EACAR)</h3><p class="sub">Exemplo com o PR-HMI; o transponder e as instruções variam. Escute o órgão.</p>${FONIA_SISY.map(([t, fs]) => `<div class="titulo">${esc(t)}</div><ul class="ck-passos">${fs.map(f => `<li>${esc(f)}</li>`).join('')}</ul>`).join('')}<div class="links">${pdf('eacarfonia', 'Roteiro de fonia')}</div></div>`;
},
revisao(){
  return `<h2>Revisão rápida do R22</h2><p class="intro">Resumo do POH (rev. 22/02/2024) e das Safety Notices, tirado da nota de estudo do cofre. Vale o POH da aeronave da escola.</p>
  <div class="caixa"><h3>Os comandos</h3><div class="tabela"><table><thead><tr><th>Comando</th><th>O que faz</th><th>Atenção no R22</th></tr></thead><tbody>
    <tr><td class="titulo">Cíclico em "T"</td><td>Inclina o disco do rotor: atitude e direção do deslocamento (à frente, ré, lados).</td><td>Barra única pivotando no poste central. Movimentos pequenos: pressão, não deslocamento. Trim lateral "RT TRIM"; passe a mão pela esquerda do poste para não puxar a mistura (SN-1).</td></tr>
    <tr><td class="titulo">Coletivo</td><td>Muda o passo de todas as pás juntas: sobe ou desce.</td><td>O correlador abre a manete ao subir o coletivo. Mais coletivo pede mais pedal esquerdo (torque).</td></tr>
    <tr><td class="titulo">Manete + governador</td><td>Mantém a RPM do motor/rotor.</td><td>Governador atua acima de 80% e segura 101–104%. Na pane: segurar a manete, governador OFF e voo manual.</td></tr>
    <tr><td class="titulo">Pedais</td><td>Passo do rotor de cauda: proa no pairado e coordenação em voo.</td><td>Rotor principal anti-horário: pane de motor guina a proa para a ESQUERDA; pane de rotor de cauda guina para a DIREITA.</td></tr>
    <tr><td class="titulo">Aquecimento do carburador</td><td>Evita gelo no carburador.</td><td>Abaixo de 18 inHg de MAP: calor total. O governador mascara o gelo (SN-31).</td></tr>
  </tbody></table></div></div>
  <div class="grade">
    <div class="caixa"><h3>Números que não podem faltar</h3><div class="tabela"><table><tbody>
      <tr><td>RPM com motor (arco verde)</td><td class="n mono">101–104%</td></tr><tr><td>Buzina e luz LOW RPM</td><td class="n mono">&lt; 97%</td></tr>
      <tr><td>RPM em autorrotação</td><td class="n mono">90–110%</td></tr><tr><td>Vne até 3000 ft DA</td><td class="n mono">102 KIAS</td></tr>
      <tr><td>Decolagem e subida / aproximação</td><td class="n mono">60 KIAS</td></tr><tr><td>Vy (melhor razão)</td><td class="n mono">53 KIAS</td></tr>
      <tr><td>Autorrotação</td><td class="n mono">60–70 KIAS</td></tr><tr><td>Planeio máximo</td><td class="n mono">≈ 75 KIAS · 90%</td></tr>
      <tr><td>Peso máximo de decolagem</td><td class="n mono">1370 lb (622 kg)</td></tr><tr><td>Máximo por assento</td><td class="n mono">240 lb (109 kg)</td></tr>
      <tr><td>Combustível utilizável (principal + aux.)</td><td class="n mono">16,9 + 9,4 gal</td></tr><tr><td>Consumo médio</td><td class="n mono">≈ 8 gal/h</td></tr>
      <tr><td>Altitude-densidade máxima</td><td class="n mono">14 000 ft</td></tr>
    </tbody></table></div><p class="sub">Solo só no assento DIREITO. Sem acrobacia e sem baixo G. Headset funcionando para cada piloto.</p></div>
    <div class="caixa"><h3>Reflexos de emergência</h3>
      <div class="reflexo">Buzina de baixa RPM: BAIXAR o coletivo + DAR manete; em voo à frente, cíclico para trás.</div>
      <div class="reflexo">Pane de motor: baixar o coletivo IMEDIATAMENTE, ~65 KIAS, RRPM 97–110%, flare a ~40 ft, nivelar a ~8 ft e amortecer com o coletivo.</div>
      <div class="reflexo">Baixo G: cíclico PARA TRÁS suave para recarregar o rotor; SÓ DEPOIS corrigir o rolamento.</div>
      <div class="reflexo">Rolamento dinâmico: coletivo para baixo, rápido. Cíclico contrário não basta.</div>
      <div class="reflexo">Anel de vórtice: sair da própria esteira (à frente ou lateral). Subir o coletivo piora.</div>
      <div class="reflexo">Perda do rotor de cauda em voo: autorrotação, ≥ 70 KIAS. No pairado: manete na mola de sobrecurso.</div>
      <p class="sub">Gelo no carburador é provável entre −4 e 30 °C com OAT − orvalho &lt; 15 °C: Rio e Curitiba se encaixam bem.</p></div>
  </div>
  <div class="caixa"><div class="cab"><h3>Safety Notices que mais pesam</h3><span class="selo la">${Object.keys(TRAD).length} em português</span></div>
    <div class="reflexo" style="border-left-color:var(--ok);background:var(--ok-claro)">A EACAR entregou em 12/11 a <b>tradução oficial dela</b>, com 19 avisos ilustrados e fotos da frota da escola. <b>É essa que vale.</b><div class="links" style="margin-top:6px">${pdf('eacarsn','Safety Notices da EACAR, em português')}</div></div>
    <p class="sub">Abaixo ficam as <b>nossas</b> traduções (Hangar CCOA · by Claude), feitas antes de a da escola chegar. Servem como leitura rápida aqui dentro, sem abrir PDF, e trazem o original em inglês no fim de cada uma. Em qualquer divergência, vale a da EACAR e depois o original da Robinson.</p>
    ${SN.map(([k,c,t]) => traducaoSN(k,c,t)).join('')}
    <p class="sub">Use a SFAR 73 dos EUA como padrão de segurança: gestão de energia, mast bumping, baixa RPM (estol de pá), baixo G e decaimento de RPM.</p></div>`;
},
treino(){
  const ex = DADOS.METAR;
  return `<h2>Treino</h2>
  <div class="grade">
    <div class="caixa"><h3>Decodificador de METAR</h3><p class="sub">Cole um METAR (do REDEMET ou do AISWEB) para ler por partes. Exemplos de Bacacheri abaixo.</p>
      <textarea id="mtIn" class="mono" data-m="maiusculo" maxlength="400" aria-label="METAR">${esc(ex[0].codigo)}</textarea><div class="linha-acao"><button class="pri" id="mtBtn">Decodificar</button><a class="btn" href="https://aviationweather.gov/data/metar/?ids=SBBI,SBCT,SBJR,SBRJ,SBGL&hours=0" target="_blank" rel="noopener">METAR de agora (SBBI, SBCT, SBJR, SBRJ, SBGL)</a></div>
      <div id="mtOut"></div></div>
    <div class="caixa"><h3>GO ou NO-GO?</h3><p class="sub">${ex.length} METAR de estudo. Leia e decida se dá para o voo VFR de instrução.</p><div id="mqBox"></div></div>
  </div>
  <div class="caixa"><div class="cab"><h3>Fonia (MCA 100-16)</h3><select id="fnSel" style="max-width:340px" aria-label="Cenário">${DADOS.FONIA.map((f,i)=>`<option value="${i}">${i+1}. ${esc(f.titulo)}</option>`).join('')}</select></div>
    <p class="sub">Cenário-modelo em Bacacheri (SBBI) com matrícula fictícia. No voo real, use frequências e pontos da carta do AISWEB.</p><div id="fnBox"></div></div>
  <div class="grade">
    <div class="caixa"><h3>Alfabeto e números</h3><div class="tabela"><table><tbody>${DADOS.ALFABETO.map(([l,p])=>`<tr><td class="mono titulo">${l}</td><td>${esc(p)}</td></tr>`).join('')}</tbody></table></div><p class="sub">${DADOS.NUMEROS.map(([n,p])=>`<b>${n}</b> ${esc(p)}`).join(' · ')}</p></div>
    <div class="caixa"><h3>Palavras padrão</h3><div class="tabela"><table><thead><tr><th>Português</th><th>Inglês</th><th>Significa</th></tr></thead><tbody>${DADOS.PALAVRAS_PADRAO.map(([a,b,c])=>`<tr><td class="titulo">${esc(a)}</td><td>${esc(b)}</td><td class="sub">${esc(c)}</td></tr>`).join('')}</tbody></table></div>
      <h3 style="margin-top:8px">Transponder</h3>${DADOS.TRANSPONDER.map(t=>`<div><span class="mono titulo">${esc(t.codigo)}</span> ${esc(t.significado)} <span class="sub">(${esc(t.dica)})</span></div>`).join('')}</div>
  </div>`;
},
// Materiais por assunto, com a marcação de estudo de cada um (04/12/2026): a tela fica em matestudo.js
materiais(){ return telaMateriais(ctxMat()); },
gastos(){ return quadro('gastos.html', 'Gastos da turma'); },
diario(){ return `<p class="sub">Só você vê os seus voos; a turma vê só o seu total de horas, no ranking do Início. <a href="fichas.html" target="_blank" rel="noopener">Arquivos antigos de DB e ficha</a> continuam guardados aí, caso você já tenha subido algum.</p>` + quadro('diario.html', 'Diário de voo', importarHash); },
fip(){
  // o que cada um já cumpriu sai dos próprios voos: o código da missão vem nas observações
  const feitas = new Set();
  meusVoos.forEach((v) => codigosDoExercicio((v.obs || '') + ' ' + (v.exercicios || []).join(' ')).forEach((c) => feitas.add(c)));
  const todas = FIP.fases.flatMap((f) => f.missoes), nFeitas = todas.filter((m) => feitas.has(m.cod)).length;
  const prox = todas.find((m) => !feitas.has(m.cod));
  const prevMin = todas.reduce((s, m) => s + m.min, 0), feitoMin = todas.filter((m) => feitas.has(m.cod)).reduce((s, m) => s + m.min, 0);
  const prep = (m) => { const p = m.preparo; if (!p) return '';
    return `<div class="tp-int"><b>Preparo para esta missão</b>
      <p>${esc(p.objetivo)}</p>${p.pre ? `<p class="sub">Pré-requisito: ${esc(p.pre)}</p>` : ''}
      ${p.exercicios ? `<b>O que vai ser avaliado</b><ul>${p.exercicios.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.tolerancias ? `<b>Tolerâncias</b><ul>${p.tolerancias.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.bizus ? `<b>Bizu</b><ul>${p.bizus.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      ${p.video ? `<div class="links"><a href="${yt(p.video)}" target="_blank" rel="noopener">▶ Vídeos sobre a missão</a></div>` : ''}</div>`; };
  const fase = (f) => { const ok = f.missoes.filter((m) => feitas.has(m.cod)).length;
    return `<details class="mat-grupo" ${f.missoes.some((m) => m.preparo && !feitas.has(m.cod)) ? 'open' : ''}><summary>Fase ${f.n} · ${esc(f.nome)} <span class="selo ${ok === f.missoes.length ? 'ok' : ok ? 'al' : 'la'}">${ok}/${f.missoes.length}</span></summary>
      ${f.missoes.map((m) => { const d = feitas.has(m.cod);
        return `<div class="tp-est"><div class="cab"><b>${d ? '✓ ' : ''}${esc(m.cod)}</b><span class="sub">${m.tipo === 'SOLO' ? 'solo' : 'duplo comando'} · ${hmin(m.min)}${m.pousos ? ' · ' + m.pousos + ' pousos' : ''}${m.endosso ? ' · endosso' : ''}${m.obs ? ' · ' + esc(m.obs) : ''}</span></div>${prep(m)}</div>`; }).join('')}</details>`; };
  // sem missão reconhecida não dá para dizer "você cumpriu 0h": o certo é dizer que falta lançar
  const semDados = !feitas.size;
  const topo = semDados
    ? `<div class="caixa destaque"><div class="rotulo">Ainda não dá para marcar o seu progresso</div>
        <p>O Hangar lê as missões cumpridas dos <b>seus voos no Diário de voo</b>, pelo código da missão nas observações (ex.: <b>INCT-01</b>, <b>TMS-01/02</b>).</p>
        <p class="sub">${meusVoos.length ? `Você tem ${meusVoos.length} voo(s) lançado(s), mas nenhum com o código da missão nas observações. Edite o voo e escreva o código, que o progresso aparece sozinho.` : 'Você ainda não lançou nenhum voo no Diário. Lance os seus voos (ou importe de uma vez) e esta aba passa a mostrar onde você está no curso.'}</p>
        <div class="linha-acao"><button class="pri" data-ir="diario">📒 Abrir o Diário de voo</button></div>
        <p class="sub">O curso inteiro continua listado abaixo, com o preparo de cada missão.</p></div>`
    : `<div class="caixa destaque"><div class="barra"><i style="width:${Math.round(feitoMin / prevMin * 100)}%"></i></div>
        <p class="sub">${prox ? `Sua próxima missão: <b>${esc(prox.cod)}</b> · ${prox.tipo === 'SOLO' ? 'solo' : 'duplo comando'} · ${hmin(prox.min)}${prox.endosso ? ' · voo de endosso' : ''}` : 'Todas as missões cumpridas.'}
          <br>Previsto na FIP: <b>${hmin(prevMin)}</b> · você cumpriu: <b>${hmin(feitoMin)}</b>.</p></div>`;
  return `<div class="cab"><h2>FIP · o curso inteiro</h2><span class="selo ${nFeitas ? 'al' : 'la'}">${semDados ? todas.length + ' missões' : nFeitas + ' de ' + todas.length + ' missões'}</span></div>
  <p class="intro">O Programa de Instrução do PPH: tudo o que a turma tem pela frente até o fim do curso, fase por fase. As missões que você já cumpriu são marcadas pelos seus próprios voos do Diário, pelo código da missão nas observações (ex.: INCT-01, TMS-01/02).</p>
  ${topo}
  ${FIP.fases.map(fase).join('')}
  <div class="caixa"><h3>A FIP em papel</h3>
    <p class="sub">Resumo em PDF para imprimir ou levar: o programa de instrução, uma ficha de avaliação de exemplo (frente e verso) e a Declaração de Realização de Voo Solo. As fichas das outras missões cada um recebe da escola.</p>
    <div class="links"><a class="pdf" href="fip-pph-resumo.pdf" target="_blank" rel="noopener">📄 FIP: programa, ficha modelo e declaração</a></div></div>
  <p class="sub">${esc(FIP.rodape || '')}</p>`;
},
acessos(){
  const ad = (c,n,s) => `<a href="https://aisweb.decea.mil.br/?i=aerodromos&codigo=${c}" target="_blank" rel="noopener"><b class="mono">${c}</b> ${n}</a>${s?`<span class="sub" style="align-self:center">${s}</span>`:''}`;
  return `<h2>Acessos e rotas</h2>
  <div class="grade">
    <div class="caixa"><h3>ANAC</h3><div class="links"><a href="https://sistemas.anac.gov.br/SACI/" target="_blank" rel="noopener">SACI · CIV Digital</a><a href="https://sistemas.anac.gov.br/SACI/CadAeronauta/Identificacao.asp" target="_blank" rel="noopener">SACI · cadastro do aeronauta</a><a href="https://www.gov.br/anac/pt-br/assuntos/regulados/profissionais-da-aviacao-civil" target="_blank" rel="noopener">Profissionais da aviação (gov.br)</a><a href="https://www.gov.br/anac/pt-br/assuntos/regulados/profissionais-da-aviacao-civil/arquivos/ManualdoSuperApp.pdf" target="_blank" rel="noopener">App ANAC (manual)</a></div></div>
    <div class="caixa"><h3>Meteorologia e informações</h3><div class="links"><a href="https://redemet.decea.mil.br/" target="_blank" rel="noopener">REDEMET (METAR, TAF, satélite, radar)</a><a href="https://aviationweather.gov/data/metar/?ids=SBBI,SBCT,SBJR,SBRJ,SBGL&hours=0" target="_blank" rel="noopener">METAR agora (5 aeródromos)</a><a href="https://aisweb.decea.mil.br/?i=notam" target="_blank" rel="noopener">NOTAM (AISWEB)</a><a href="https://aisweb.decea.mil.br/?i=cartas" target="_blank" rel="noopener">Cartas (AISWEB)</a><a href="https://www.windy.com/-25.47/-49.16" target="_blank" rel="noopener">Windy · Piraquara</a></div></div>
  </div>
  <div class="grade">
    <div class="caixa destaque"><h3>Curitiba (curso)</h3><div class="links">${ad('SISY','Piraquara','base da EACAR, privado')}${ad('SBBI','Bacacheri','aviação geral')}${ad('SBCT','Afonso Pena','comercial, TMA')}</div>
      <p class="sub">Bacacheri (ROTAER de 27/10/2026): Torre 118.900 · Solo 121.800 · ATIS 132.325 · pista 18/36. Confira sempre no AISWEB no dia do voo.</p>
      <p class="sub">Áreas de instrução e rotas de saída de Piraquara: não há publicação aberta; pergunte ao instrutor no 1º dia e anote em Anotações.</p></div>
    <div class="caixa"><h3>Rio de Janeiro</h3><div class="links">${ad('SBJR','Jacarepaguá','helicópteros, GOA')}${ad('SBRJ','Santos Dumont','')}${ad('SBGL','Galeão','')}</div>
      <p class="sub">Helicópteros voam em REH (Rotas Especiais de Helicópteros) visuais do DECEA. Segundo a imprensa (05/10/2026), a partir de novembro/2026 as REH <b>Boa Vista</b> e <b>Cristo (até Caiçara)</b> serão canceladas e a <b>REH Praia</b> será afastada da costa. Confirmar na carta vigente do AISWEB.</p></div>
  </div>
  `;
},
};

function decodificarMetar(txt){
  const t = txt.toUpperCase().replace(/=\s*$/,'').trim().split(/\s+/), r = [];
  let i = 0; if (/^(METAR|SPECI)$/.test(t[i])) r.push(['Tipo', t[i++]==='SPECI'?'SPECI (especial)':'METAR (rotina)']);
  if (/^[A-Z]{4}$/.test(t[i]||'')) r.push(['Aeródromo', t[i++]]);
  if (/^\d{6}Z$/.test(t[i]||'')) { const d=t[i++]; r.push(['Hora', `dia ${d.slice(0,2)}, ${d.slice(2,4)}:${d.slice(4,6)} UTC (${String((+d.slice(2,4)+21)%24).padStart(2,'0')}:${d.slice(4,6)} em Brasília)`]); }
  if (t[i]==='AUTO'||t[i]==='COR') r.push(['Obs.', t[i++]==='AUTO'?'automático':'corrigido']);
  let teto = null, vis = null, fen = [], nuvens = [];
  for (; i < t.length; i++) { const g = t[i]; let m;
    if ((m = /^(\d{3}|VRB)(\d{2,3})(G(\d{2,3}))?KT$/.exec(g))) r.push(['Vento', m[1]==='000'&&m[2]==='00' ? 'calmo' : `${m[1]==='VRB'?'variável':m[1]+'°'} ${+m[2]} kt${m[4]?`, rajadas de ${+m[4]} kt`:''}`]);
    else if ((m = /^(\d{3})V(\d{3})$/.exec(g))) r.push(['Variação', `direção entre ${m[1]}° e ${m[2]}°`]);
    else if (g==='CAVOK') { vis = 10000; r.push(['CAVOK','visibilidade ≥ 10 km, sem nuvem abaixo de 5000 ft ou da altitude mínima de setor, sem CB/TCU e sem tempo significativo']); }
    else if (/^\d{4}$/.test(g)) { vis = +g; r.push(['Visibilidade', g==='9999'?'10 km ou mais':`${+g} m`]); }
    else if ((m = /^(FEW|SCT|BKN|OVC)(\d{3})(CB|TCU)?$/.exec(g))) { const nome={FEW:'poucas (1–2/8)',SCT:'esparsas (3–4/8)',BKN:'nublado (5–7/8)',OVC:'encoberto (8/8)'}[m[1]], alt=+m[2]*100; nuvens.push(`${nome} a ${alt} ft${m[3]?' '+m[3]:''}`); if ((m[1]==='BKN'||m[1]==='OVC') && teto==null) teto = alt; }
    else if ((m = /^VV(\d{3})$/.exec(g))) { teto = teto ?? +m[1]*100; nuvens.push(`céu obscurecido, visibilidade vertical ${+m[1]*100} ft`); }
    else if (g==='NSC'||g==='SKC') nuvens.push('sem nuvens significativas');
    else if ((m = /^(M?\d{2})\/(M?\d{2})$/.exec(g))) { const c=(s)=>+s.replace('M','-'); r.push(['Temperatura', `${c(m[1])} °C, ponto de orvalho ${c(m[2])} °C (diferença ${c(m[1])-c(m[2])} °C)`]); }
    else if ((m = /^Q(\d{4})$/.exec(g))) r.push(['QNH', `${+m[1]} hPa`]);
    else if (/^(\+|-|VC)?(MI|BC|PR|DR|BL|SH|TS|FZ)?(DZ|RA|SN|SG|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PO|SQ|FC|SS|DS)+$/.test(g) || /^(\+|-)?(TS|SH)$/.test(g)) fen.push(g);
    else if (g==='RMK') break; }
  if (nuvens.length) r.push(['Nuvens', nuvens.join('; ')]); if (fen.length) r.push(['Tempo presente', fen.join(' ') + ' (BR névoa úmida, FG nevoeiro, RA chuva, DZ chuvisco, TS trovoada, SH pancada, HZ névoa seca)']);
  const ok = (vis==null||vis>=1500) && (teto==null||teto>=600); // mínimos de helicóptero, ICA 100-4 item 3.3.1
  return { r, vfr: ok, teto, vis };
}
function mostrarMetar(){
  const d = decodificarMetar($('#mtIn').value);
  $('#mtOut').innerHTML = `<dl class="decod">${d.r.map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>
    <div class="selo ${d.vfr?'ok':'pe'}" style="margin-top:6px">${d.vfr?'Acima dos mínimos VFR de helicóptero (teto ≥ 600 ft e visibilidade ≥ 1.500 m)':'Abaixo dos mínimos VFR de helicóptero: teto < 600 ft ou visibilidade < 1.500 m'}</div>
    <p class="sub">Mínimos de helicóptero da ICA 100-4 (item 3.3.1). Onde a VAC do aeródromo publicar mínimos próprios, valem os da carta (item 3.3.2). Avião usa teto de 1.500 ft e visibilidade de 5 km. A decisão é do instrutor.</p>`;
}
let mqI = 0;
function metarQuiz(){
  const m = DADOS.METAR[mqI % DADOS.METAR.length];
  $('#mqBox').innerHTML = `<div class="metar">${esc(m.codigo)}</div><div class="sub">${esc(m.aerodromo)}</div><div class="linha-acao"><button data-mq="GO">GO</button><button data-mq="NO-GO">NO-GO</button><button class="mini fantasma" data-mqprox="1">Próximo</button></div><div id="mqRes"></div>`;
}
let fnI = 0, fnP = 0;
function fonia(){
  const f = DADOS.FONIA[fnI], passos = f.passos || [];
  let h = `<div class="sub"><b>${esc(f.orgao||'')}</b> · ${esc(f.contexto||'')}</div>`;
  for (let k = 0; k <= Math.min(fnP, passos.length-1); k++) { const p = passos[k];
    if (p.quem === 'ATC') h += `<div class="fala atc"><span class="rotulo">ATC</span><div>${esc(p.t)}</div>${p.en?`<div class="en">${esc(p.en)}</div>`:''}</div>`;
    else { const resp = k < fnP; h += `<div class="fala pil"><span class="rotulo">Você${p.pergunta?' · '+esc(p.pergunta):''}</span>${(p.opcoes||[]).map((o,j)=>`<button class="opcao ${resp&&o.ok?'certa':''}" data-fn="${k}|${j}" ${resp?'disabled':''}>${esc(o.t)}</button>`).join('')}<div class="sub" data-fnexp="${k}"></div></div>`; } }
  if (fnP >= passos.length-1 && passos[passos.length-1]?.quem==='ATC' || fnP >= passos.length) h += `<div class="selo ok">Cenário concluído</div>`;
  $('#fnBox').innerHTML = h;
  const p = passos[fnP]; if (p && p.quem === 'ATC' && fnP < passos.length-1) { fnP++; fonia(); }
}


// ---------- ligações ----------
const LIGAR = {
  inicio(c){
    c.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); irPara(b.dataset.ir); })); ckAbrir(c);
    $('#novOk')?.addEventListener('click', () => { novMarcar(); render(); });
    ligarPix(c, { db, uid: user.uid, quem: membro.nome, gastos: () => gastos, toast, depois: (v, trocar) => { if (v) membro.pix = v; trocandoPix = !!trocar; render(); } });
    resumoInicio($('#tpInicio'));
    ligarHoras(c, { db, uid: user.uid, nome: membro.nome, voos: () => meusVoos, voosProntos: () => voosProntos, toast });
    LIGAR.linkTurma();
    c.querySelectorAll('[data-dia]').forEach((b) => b.onclick = () => {
      const iso = b.dataset.dia;
      if (b.dataset.voou) return marcarDia(iso, { voou: true, motivo: '', outro: '' });
      if (b.dataset.motivo === 'outro') { diaOutro = iso; render(); return $('#diaOutroTxt')?.focus(); }
      marcarDia(iso, { voou: false, motivo: b.dataset.motivo, outro: '' });
    });
    c.querySelectorAll('[data-dia-outro]').forEach((b) => b.onclick = () => marcarDia(b.dataset.diaOutro, { voou: false, motivo: 'outro', outro: limpar($('#diaOutroTxt').value, 60) }));
    c.querySelectorAll('[data-goa-sem]').forEach((b) => b.onclick = () => {
      const iso = b.dataset.goaSem, r = meusDias.find((d) => d.iso === iso) || {}, m = MOTIVOS[r.motivo] || MOTIVOS.outro;
      prepararSemVoo(iso, m[1], r.motivo === 'outro' ? r.outro || '' : m[0].replace(/^\S+\s/, ''), membro.nome); irPara('goa');
    });
    c.querySelectorAll('[data-dia-mudar]').forEach((b) => b.onclick = async () => { try { await deleteDoc(doc(db, 'diario', user.uid, 'dias', b.dataset.diaMudar)); } catch (e) { toast('Não deu: ' + (e.code || e.message)); } });
  },
  compras(c){ ligarCompras(c, { db, user: () => user, membro: () => membro, compras: () => compras, toast, render: () => { if (aba === 'compras') render(); } }); },
  provas(c){ ligarProvas(c, ctxProvas); },
  fotos(c){ ligarFotos(c, () => { if (aba === 'fotos') render(); }); },
  goa(c){ ligarGoa(c, { app, toast, hoje, nome: () => membro?.nome || '', instrutores: instrutoresConhecidos, voos: () => meusVoos, ir: irPara,
    // mesmo caminho e formato da tela de voo do Diário (diario/{uid}/voos/{id})
    salvarVoo: async (d, id) => { const novo = !id; id = id || d.data + '-' + (d.inicio || '').replace(':', '') + '-' + Math.random().toString(36).slice(2, 6);
      await setDoc(doc(db, 'diario', user.uid, 'voos', id), { ...d, ...(novo ? { criadoEm: serverTimestamp() } : {}), atualizadoEm: serverTimestamp() }, { merge: true });
      if (novo && /^\d{4}-\d{2}-\d{2}$/.test(d.data || '')) setDoc(doc(db, 'diario', user.uid, 'goa', d.data), { enviado: true, em: serverTimestamp() }, { merge: true }).catch(() => {}); // voo lançado = dia do GOA marcado como preenchido
      return id; },
    render: () => { if (aba === 'goa') render(); } }); },
  meus(c){
    ligarMeus(c, { db, user: () => user, toast, render: () => { if (aba === 'meus') render(); }, estudar: (a) => estudarArquivo(a) });
    // a página recarregou com um arquivo pessoal aberto na tela dividida: abre de novo (só depois de os arquivos chegarem)
    const k = membro && divisaoParaReabrir('p_'), a = k && arquivoMeus(k.slice(2));
    if (a) { estudarArquivo(a, { reaberta: true }); toast('A página recarregou. O arquivo e o caderno voltaram.'); }
  },
  anotacoes(c){ ligarAnotacoes(c, { db, user: () => user, membro: () => membro, anotacoes: () => anotacoes, toast, render: () => { if (aba === 'anotacoes') render(); } }); },
  conversoes(c){ montarConversor(c.querySelector('#cvSlot')); },
  navegacao(c){ ligarNavegacao(c, { toast }); },
  planovoo(c){ ligarPlanoVoo(c, { toast }); },
  pesobal(c){ ligarPesoBal(c, { toast }); },
  apps(c){ ligarApps(c); },
  duvidas(c){ ligarDuvidas(c, { db, app, user: () => user, membro: () => membro, minhas: () => minhasDuvidas, faq: () => faqDuvidas, pendentes: () => pendDuvidas, conteudo: conteudoParaDuvidas, toast, render: () => { if (aba === 'duvidas') render(); } }); },
  tempo(c){ ligarTempo(c, { decodificarMetar, toast, render: () => { if (aba === 'tempo') render(); },
    turma: ehAdm() ? { salvar: (chave) => setDoc(doc(db, 'turmaConfig', 'redemet'), { chave, em: serverTimestamp() }), tirar: () => deleteDoc(doc(db, 'turmaConfig', 'redemet')) } : null }); },
  // botão do link da turma (fica no Início; vale para qualquer tela que o tenha)
  linkTurma(){ const bt = $('#btLink'); if (!bt) return; bt.onclick = () => { const link = $('#lkTurma').value;
      if (navigator.share) navigator.share({ title: 'Hangar da Turma', text: 'Hangar da Turma do PPH: estudo, materiais, gastos e diário de voo. Entre com o seu Google:', url: link }).catch(() => {});
      else navigator.clipboard.writeText(link).then(() => toast('Link copiado'), () => toast(link)); };
  },
  estudo(c){ c.querySelectorAll('[data-prog]').forEach(b => b.onclick = () => {
    const id = b.dataset.prog, ok = !membro?.estudo?.[id];
    membro.estudo = { ...(membro.estudo || {}), [id]: ok ? hoje() : undefined }; render();
    updateDoc(doc(db, 'gastosMembros', user.uid), { ['estudo.' + id]: ok ? hoje() : deleteField() }).catch(() => toast('Não salvou. Tente de novo.'));
  }); },
  treino(){ $('#mtBtn').onclick = mostrarMetar; mostrarMetar(); metarQuiz(); fnI = 0; fnP = 0; fonia();
    $('#mqBox').onclick = (e) => { const b = e.target.closest('[data-mq],[data-mqprox]'); if (!b) return; if (b.dataset.mqprox) { mqI++; return metarQuiz(); } const m = DADOS.METAR[mqI % DADOS.METAR.length], ok = b.dataset.mq === m.decisao; $('#mqRes').innerHTML = `<div class="selo ${ok?'ok':'pe'}">${ok?'Certo':'Errado'}: ${esc(m.decisao)}</div><p class="sub">${esc(m.motivo)}</p><dl class="decod">${Object.entries(m.decod||{}).map(([a,b])=>`<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`; };
    $('#fnSel').onchange = (e) => { fnI = +e.target.value; fnP = 0; fonia(); };
    $('#fnBox').onclick = (e) => { const b = e.target.closest('[data-fn]'); if (!b) return; const [k,j] = b.dataset.fn.split('|').map(Number), o = DADOS.FONIA[fnI].passos[k].opcoes[j];
      if (o.ok) { fnP = k + 1; fonia(); } else { b.classList.add('errada'); const ex = $(`[data-fnexp="${k}"]`); if (ex) ex.textContent = o.erro || 'Não é a frase padrão.'; } }; },
  checklists(c){ c.firstElementChild.addEventListener('click', (e) => { const b = e.target.closest('[data-ck],[data-cksel],[data-ckzerar],[data-ckir]'); if (!b) return;
    if (b.dataset.cksel) { ckSel = b.dataset.cksel; return render(); }
    if (b.dataset.ckir) return document.getElementById(b.dataset.ckir)?.scrollIntoView({ behavior: 'smooth' });
    if (b.dataset.ckzerar) { ckGravar(ckSel, []); return render(); }
    const k = +b.dataset.ck, m = ckLer(ckSel), i = m.indexOf(k); if (i < 0) m.push(k); else m.splice(i, 1); ckGravar(ckSel, m); render(); }); },
  materiais(c){
    ligarMateriais(c, { membro: () => membro, dados: ctxMat, hoje, toast, render: () => { if (aba === 'materiais') render(); }, salvar: salvarMat, caderno: cadernoAoLado, meus: marcasMeus });
    c.querySelectorAll('[data-ir]').forEach(b => b.addEventListener('click', (e) => { e.preventDefault(); irPara(b.dataset.ir); }));
    c.querySelectorAll('[data-matdel]').forEach(b => b.onclick = () => { if (confirm('Tirar este material da lista?')) deleteDoc(doc(db, 'materiais', b.dataset.matdel)).catch(() => toast('Não deu para tirar.')); });
    $('#fMat').onsubmit = async (e) => {
      e.preventDefault(); const titulo = limpar($('#mTit').value, 120), link = linkSeguro($('#mLink').value);
      if (titulo.length < 2) { $('#mMsg').textContent = 'Escreva um título.'; return; }
      if (!link) { $('#mMsg').textContent = 'O link precisa começar com https://'; return; }
      try { await addDoc(collection(db, 'materiais'), { titulo, link, secao: $('#mSec').value, autor: user.uid, nome: membro.nome, em: serverTimestamp() }); toast('Material acrescentado'); }
      catch (e2) { $('#mMsg').textContent = 'Não salvou (' + (e2.code || e2.message) + ').'; }
    };
  },
};

document.getElementById('abas').addEventListener('click', (e) => { const g = e.target.closest('[data-grupo]'); if (g && membro) { const i = +g.dataset.grupo; irPara(ultimoDoGrupo[i] || GRUPOS[i][1][0]); return; } const b = e.target.closest('[data-aba]'); if (b && membro) irPara(b.dataset.aba); });
window.addEventListener('hashchange', () => { const h = location.hash.slice(1);
  if (/^importar=/.test(h)) { importarHash = '#' + h; try { sessionStorage.setItem('hangar-importar', importarHash); history.replaceState(null, '', location.pathname + location.search + '#diario'); } catch {} if (membro) { aba = 'diario'; render(); } return; } if (membro && ABAS.some(a=>a[0]===h) && h !== aba) { aba = h; render(); } });
// As páginas de gastos e diário, abertas aqui dentro, avisam a altura para o quadro crescer junto.
window.addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.tipo !== 'altura') return;
  document.querySelectorAll('iframe.quadro').forEach((f) => { if (f.contentWindow === e.source) f.style.height = Math.max(400, e.data.h + 20) + 'px'; });
});
