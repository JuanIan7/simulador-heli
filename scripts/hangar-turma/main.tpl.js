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
const FIP = /*@FIP@*/;
const NOVIDADES = /*@NOVIDADES@*/;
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
/*@NOVUI@*/
const TRAD = /*@TRAD@*/;
/*@TRADUI@*/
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
/*@ESQUILO@*/
];
/*@SN@*/
/*@CKDADOS@*/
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
/*@CHECKLISTS@*/
/*@REVISAO@*/
/*@TREINO@*/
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
/*@ACESSOS@*/
};

/*@METAR@*/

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
/*@LIGAR_TREINO@*/
/*@LIGAR_CK@*/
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
