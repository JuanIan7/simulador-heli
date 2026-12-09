// Aba "Meus materiais" do Hangar: cadernos, notas e arquivos de estudo de cada um, visíveis só para o dono (substitui o Hangar particular do Juan, 02/12/2026).
// Banco: estudoPessoal/{uid}/cadernos/{id} = { nome, ordem, em }
//        estudoPessoal/{uid}/notas/{id}    = { titulo, texto, html, camada, pag, caderno ('' = nota solta), ordem, em, alt }
//          a nota é uma página de caderno (caderno.js): `html` = texto formatado, `camada` = formas, traços, caixas e imagens (JSON),
//          `pag` = tipo de folha, régua e tamanho (JSON); `texto` é a cópia sem formatação, para a busca e o resumo da lista.
//        estudoPessoal/{uid}/arquivos/{id} = { nome, mime, tamanho, partes, nota, caderno, mini, naPagina, em } + partes/{n} = { b64 }
//          naPagina = imagem colocada dentro da folha da nota (não aparece na lista de arquivos; some junto com a nota).
//        estudoPessoal/{uid}/arquivos/{id}/marcas/{página} = { camada, em }: marcações feitas no PDF (marcapdf.js), uma por página; `marcas: true` no arquivo.
//        Cópia de material da turma (09/12/2026): ao marcar um PDF da aba Materiais, ele vira um arquivo daqui com `origem` (chave do material),
//          `drive` (id do arquivo no Drive da turma) e `partes: 0`: a cópia guarda só as marcações e lê o PDF do Drive, sem duplicar o arquivo
//          no banco (o plano grátis tem 1 GB para a turma inteira, e os PDFs da escola chegam a 19 MB).
// Arquivos ficam no próprio Firestore, em partes de até 700 mil caracteres (mesmo esquema dos documentos do Diário de voo):
// o Firebase Storage exige o plano pago. PDF até 10 MB; imagem é comprimida no aparelho antes de subir; vídeo não entra.
import { doc, setDoc, updateDoc, deleteDoc, getDocs, collection, onSnapshot, serverTimestamp, writeBatch } from 'firebase/firestore';
import { criarCaderno } from './caderno.js';
import { FIGURAS_BOMBEIRO } from './figuras.js';
import { ligarAppCheck } from './goaficha.js';
import { divisaoAberta } from './matestudo.js';
import { DRIVE_CHAVE } from './materiais.js';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const limpa = (t, n) => String(t ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const PARTE = 700000, MAX_PARTES = 20, MAX_PDF = 10 * 1024 * 1024, MAX_HTML = 200000, MAX_CAMADA = 300000;
const dataTxt = (t) => t?.seconds ? new Date(t.seconds * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) : '';
const tam = (b) => b >= 1048576 ? (b / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';

// ---------- estado ----------
let dados = { cadernos: [], notas: [], arquivos: [], pronto: false, erro: '' };
let ver = { t: 'inicio', id: '' }; // inicio | caderno | nota
let sel = new Set(), selecionando = false, busca = '', enviando = '', salvando = '';
let timerSalvar = null, pendente = null, gravarPendente = null; // nota com texto ainda não gravado (grava ao sair da nota)
// A folha aberta (caderno.js) vive fora do desenho da aba: quando a aba é redesenhada, o mesmo editor volta para o lugar, sem perder o cursor nem o que foi feito.
let editor = null, agendarAtual = null, limparSoltas = null;
const urlsPagina = new Map(); // imagens da folha já montadas (id → endereço local)
function fecharEditor(gravar = true) {
  if (!editor) return;
  editor.assentar();
  if (gravar && pendente) gravarPendente?.();
  if (gravar) limparSoltas?.(editor.imagensSoltas());
  editor.destruir(); editor = null;
  urlsPagina.forEach((u) => URL.revokeObjectURL(u)); urlsPagina.clear();
}

// fechar o app ou trocar de aplicativo no celular também grava o que estava pendente
if (typeof window !== 'undefined') { const sai = () => { editor?.assentar(); if (pendente) gravarPendente?.(); }; window.addEventListener('pagehide', sai); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sai(); }); }
// Pontuação do ditado: o reconhecedor de voz do navegador entrega só as palavras. O Gemini do site (o mesmo das Dúvidas,
// Firebase AI Logic) devolve o trecho com vírgulas, pontos e interrogações. O caderno confere que as palavras voltaram iguais.
const SIS_PONTUAR = `Você pontua ditado em português do Brasil. Você recebe ANTES (o que já está escrito antes do cursor, só para contexto) e FALA (texto reconhecido por voz, sem pontuação).
Na FALA, o sinal | marca uma pausa de quem falou e o sinal ¶ marca uma quebra de linha pedida por quem falou.
Devolva somente a FALA pontuada, sem aspas e sem comentário:
- ponha vírgula, ponto, dois-pontos, interrogação e exclamação onde a frase pede; a pausa (|) é pista de vírgula ou de ponto, mas não é obrigatória;
- pergunta leva interrogação, mesmo sem palavra interrogativa, quando a construção for de pergunta;
- maiúscula no começo de frase, em nome próprio e em sigla;
- não troque, não acrescente, não retire e não corrija nenhuma palavra; não passe número por extenso para algarismo nem o contrário;
- mantenha a pontuação que já vier e mantenha cada ¶ no mesmo lugar; não devolva o sinal |;
- se a FALA terminar no meio de uma frase, não ponha ponto no fim;
- se ANTES não termina com ponto, interrogação ou exclamação, a FALA continua a mesma frase e começa com minúscula, salvo nome próprio.`;
let iaPontuar = null;
const modeloPontuar = (app) => iaPontuar ||= (async () => {
  await ligarAppCheck(app);
  const { getAI, getGenerativeModel, GoogleAIBackend } = await import('firebase/ai');
  return getGenerativeModel(getAI(app, { backend: new GoogleAIBackend() }), { model: 'gemini-3.5-flash-lite', systemInstruction: SIS_PONTUAR, generationConfig: { temperature: 0 } }, { timeout: 6000 });
})().catch((e) => { iaPontuar = null; throw e; });
function pontuador(app) {
  const f = async (fala, antes) => (await (await modeloPontuar(app)).generateContent(`ANTES: ${antes || '(nada)'}\nFALA: ${fala}`)).response.text();
  f.aquecer = () => { modeloPontuar(app).catch(() => {}); };
  return f;
}

export const digitandoMeus = () => {
  const a = document.activeElement;
  if (document.querySelector('.cdn-modal') || editor?.ocupado()) return true;
  return !!(a && a.closest && a.closest('[data-painel="meus"]') && ((/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'file') || a.isContentEditable));
};

// Ouve as três coleções do dono. Devolve as funções para parar (o main guarda em `parar`).
export function ouvirMeus({ db, uid, aoMudar }) {
  fecharEditor(false); clearTimeout(timerSalvar); pendente = null;
  dados = { cadernos: [], notas: [], arquivos: [], pronto: false, erro: '' };
  ver = { t: 'inicio', id: '' }; sel = new Set(); selecionando = false; busca = '';
  const base = ['estudoPessoal', uid];
  const ordena = (l) => l.sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const erro = (e) => { dados.erro = e.code === 'permission-denied' ? 'A aba ainda está sendo ativada no banco. Tente daqui a pouco.' : 'Não deu para ler os seus materiais (' + (e.code || e.message) + ').'; aoMudar(); };
  let n = 0; const pronto = () => { if (++n >= 3) dados.pronto = true; };
  return [
    onSnapshot(collection(db, ...base, 'cadernos'), (s) => { dados.cadernos = ordena(s.docs.map((d) => ({ id: d.id, ...d.data() }))); dados.erro = ''; pronto(); aoMudar(); }, erro),
    onSnapshot(collection(db, ...base, 'notas'), (s) => { dados.notas = ordena(s.docs.map((d) => ({ id: d.id, ...d.data() }))); dados.erro = ''; pronto(); aoMudar(); }, erro),
    onSnapshot(collection(db, ...base, 'arquivos'), (s) => { dados.arquivos = s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.em?.seconds || 9e9) - (b.em?.seconds || 9e9)); dados.erro = ''; pronto(); aoMudar(); }, erro),
  ];
}

// ---------- usados pela tela dividida da aba Materiais (matestudo.js): o caderno ao lado do material (04/12/2026) ----------
export const vendoMeus = () => ({ ...ver });
export const temNotaMeus = (id) => dados.notas.some((n) => n.id === id);
export function assentarMeus() { editor?.assentar(); if (pendente) gravarPendente?.(); }
export function irMeus(t, id = '') { assentarMeus(); ver = { t, id }; sel = new Set(); selecionando = false; }
export async function criarNotaMeus({ db, uid, titulo, caderno = '' }) {
  const ref = doc(collection(db, 'estudoPessoal', uid, 'notas'));
  await setDoc(ref, { titulo: limpa(titulo, 120), texto: '', caderno, ordem: Date.now(), em: serverTimestamp() });
  return ref.id;
}

// ---------- telas ----------
const notasDe = (cid) => dados.notas.filter((n) => (n.caderno || '') === cid);
const arqsDe = ({ nota = '', caderno = '' }) => dados.arquivos.filter((a) => !a.naPagina && (a.nota || '') === nota && (nota || (a.caderno || '') === caderno));
const resumo = (t) => { const s = limpa(t, 160); return s.length >= 160 ? s.slice(0, 157) + '…' : s; };

function cartaoArquivo(a) {
  const img = a.mime.startsWith('image/');
  return `<div class="mm-arq">
    <button type="button" class="mm-arq-abre" data-mm-abrir="${esc(a.id)}" aria-label="Abrir ${esc(a.nome)}">${img && a.mini ? `<img src="${esc(a.mini)}" alt="" loading="lazy">` : `<span class="mm-ico">${img ? '🖼️' : '📄'}</span>`}</button>
    <div class="mm-arq-txt"><b>${esc(a.nome)}</b><span class="sub">${img ? 'imagem' : a.origem ? 'PDF da turma' : 'PDF'}${a.tamanho ? ' · ' + tam(a.tamanho) : ''}${a.em ? ' · ' + dataTxt(a.em) : ''}${a.marcas ? ' · ✏️ com suas marcações' : ''}</span>
      ${divisaoAberta() ? '' : `<button type="button" class="mini pri mm-estudar" data-mm-estudar="${esc(a.id)}" title="Abrir ${img ? 'a imagem' : 'o PDF'} de um lado e o caderno do outro, para anotar">📖 Estudar com caderno</button>`}</div>
    <button type="button" class="mini fantasma" data-mm-arqdel="${esc(a.id)}" aria-label="Apagar ${esc(a.nome)}">×</button></div>`;
}
const blocoArquivos = (lista, alvo) => `<div class="mm-arqs">${lista.map(cartaoArquivo).join('') || '<p class="sub">Nenhum arquivo ainda.</p>'}</div>
  <label class="btn mm-enviar">📎 Acrescentar PDF ou imagem<input type="file" accept="application/pdf,image/*" multiple hidden data-mm-arquivo="${esc(alvo)}"></label>`;

function linhaNota(n, { mover = false, marcar = false } = {}) {
  const na = arqsDe({ nota: n.id }).length;
  return `<div class="mm-nota">
    ${marcar ? `<input type="checkbox" class="mm-marca" data-mm-sel="${esc(n.id)}" ${sel.has(n.id) ? 'checked' : ''} aria-label="Selecionar ${esc(n.titulo || 'nota')}">` : ''}
    <button type="button" class="mm-nota-abre" data-mm-nota="${esc(n.id)}"><b>${esc(n.titulo || 'Sem título')}</b><span class="sub">${esc(resumo(n.texto)) || (n.camada ? 'Página com desenhos' : 'Nota vazia')}</span>
      <span class="sub mm-meta">${n.alt || n.em ? 'editada ' + dataTxt(n.alt || n.em) : ''}${na ? ` · 📎 ${na}` : ''}</span></button>
    ${mover ? `<span class="mm-mover"><button type="button" class="mini" data-mm-sobe="${esc(n.id)}" aria-label="Subir">↑</button><button type="button" class="mini" data-mm-desce="${esc(n.id)}" aria-label="Descer">↓</button></span>` : ''}</div>`;
}

function telaInicio() {
  const q = busca.trim().toLowerCase();
  const achadas = q ? dados.notas.filter((n) => (n.titulo + ' ' + n.texto).toLowerCase().includes(q)) : [];
  const soltas = notasDe(''), arqSoltos = arqsDe({});
  return `<div class="caixa destaque"><div class="linha-acao"><button class="pri" data-mm-novanota="">📝 Nova nota</button><button data-mm-novocad>📚 Novo caderno</button><label class="btn mm-enviar">📎 PDF ou imagem<input type="file" accept="application/pdf,image/*" multiple hidden data-mm-arquivo=""></label></div>
    <input type="search" id="mmBusca" value="${esc(busca)}" placeholder="Procurar nas minhas notas" autocomplete="off" maxlength="60">
    ${q ? `<div class="mm-lista">${achadas.map((n) => linhaNota(n)).join('') || '<p class="sub">Nada encontrado.</p>'}</div>` : ''}</div>
  <div id="mmNovoCad" hidden class="caixa"><form id="mmCadForm" class="linha-acao"><input id="mmCadNome" maxlength="80" placeholder="Nome do caderno (ex.: Teoria de voo)" style="flex:1 1 220px" autocomplete="off"><button class="pri" type="submit">Criar</button></form></div>
  <div class="caixa"><h3>Cadernos</h3>
    ${dados.cadernos.length ? `<div class="mm-cads">${dados.cadernos.map((c) => { const nn = notasDe(c.id).length, na = arqsDe({ caderno: c.id }).length + dados.arquivos.filter((a) => a.caderno === c.id && a.nota && !a.naPagina).length; return `<button type="button" class="mm-cad" data-mm-cad="${esc(c.id)}"><b>📚 ${esc(c.nome)}</b><span class="sub">${nn} ${nn === 1 ? 'nota' : 'notas'}${na ? ` · ${na} ${na === 1 ? 'arquivo' : 'arquivos'}` : ''}</span></button>`; }).join('')}</div>` : '<p class="sub">Crie um caderno por assunto (Teoria de voo, Emergências do R22...) e coloque as notas dentro, na ordem das aulas.</p>'}</div>
  <div class="caixa"><div class="cab"><h3>Notas soltas</h3>${soltas.length > 1 || selecionando ? `<button type="button" class="mini" data-mm-selecionar>${selecionando ? 'Cancelar' : 'Juntar num caderno'}</button>` : ''}</div>
    ${selecionando ? `<p class="sub">Marque as notas e escolha o caderno. Elas entram na ordem em que estão aqui.</p>
      <form id="mmJuntar" class="linha-acao"><select id="mmJuntarCad"><option value="">Caderno novo…</option>${dados.cadernos.map((c) => `<option value="${esc(c.id)}">${esc(c.nome)}</option>`).join('')}</select><input id="mmJuntarNome" maxlength="80" placeholder="Nome do caderno novo" style="flex:1 1 180px"><button class="pri" type="submit">Juntar ${sel.size || ''}</button></form>` : ''}
    <div class="mm-lista">${soltas.map((n) => linhaNota(n, { mover: !selecionando, marcar: selecionando })).join('') || '<p class="sub">Nenhuma nota solta.</p>'}</div></div>
  <div class="caixa"><h3>Arquivos soltos</h3>${blocoArquivos(arqSoltos, '')}</div>`;
}

function telaCaderno(c) {
  const ns = notasDe(c.id);
  return `<div class="linha-acao"><button class="mini" data-mm-volta>← Meus materiais</button></div>
  <div class="caixa destaque"><div class="cab"><h3 class="mm-cadtit">📚 <input class="mm-cadnome" id="mmCadRenome" value="${esc(c.nome)}" maxlength="80" aria-label="Nome do caderno"></h3><span class="sub">${ns.length} ${ns.length === 1 ? 'nota' : 'notas'}</span></div>
    <div class="linha-acao"><button class="pri" data-mm-novanota="${esc(c.id)}">📝 Nova nota neste caderno</button>${ns.length ? `<button type="button" data-mm-envio="c:${esc(c.id)}" title="Enviar o caderno em PDF ou Word${ns.length > 1 ? ', com sumário' : ''}">📤 Enviar caderno</button>` : ''}</div></div>
  <div class="caixa"><h3>Notas, na ordem</h3><div class="mm-lista">${ns.map((n) => linhaNota(n, { mover: true })).join('') || '<p class="sub">Caderno vazio. Crie a primeira nota (ex.: Aula 1).</p>'}</div></div>
  <div class="caixa"><h3>Arquivos do caderno</h3>${blocoArquivos(arqsDe({ caderno: c.id }), 'c:' + c.id)}</div>
  <div class="linha-acao"><button class="fantasma mm-perigo" data-mm-cadel="${esc(c.id)}">Apagar o caderno (as notas viram notas soltas)</button></div>`;
}

function telaNota(n) {
  const c = dados.cadernos.find((x) => x.id === n.caderno), tit = pendente?.id === n.id ? pendente.titulo : n.titulo;
  return `<div class="linha-acao"><button class="mini" data-mm-volta>← ${c ? esc(c.nome) : 'Meus materiais'}</button><span class="sub" id="mmSalvo">${salvando || (n.alt ? 'salva ' + dataTxt(n.alt) : '')}</span><span class="mm-folga"></span><button type="button" class="mini" data-mm-envio="n:${esc(n.id)}" title="Enviar esta nota em PDF ou Word">📤 Enviar</button></div>
  <div class="caixa mm-editor">
    <input id="mmTitulo" class="mm-titulo" value="${esc(tit)}" maxlength="120" placeholder="Título (ex.: Aula 1: aerodinâmica)" autocomplete="off">
    <label class="mm-cadsel">Caderno: <select id="mmNotaCad"><option value="">(nota solta)</option>${dados.cadernos.map((x) => `<option value="${esc(x.id)}" ${x.id === n.caderno ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></label></div>
  <div id="mmPagina"></div>
  <div class="caixa"><h3>Arquivos desta nota</h3>${blocoArquivos(arqsDe({ nota: n.id }), 'n:' + n.id)}</div>
  <div class="linha-acao"><button class="fantasma mm-perigo" data-mm-notadel="${esc(n.id)}">Apagar esta nota</button></div>`;
}

export function telaMeus() {
  let corpo;
  if (dados.erro) corpo = `<p class="sub" style="color:var(--perigo)">${esc(dados.erro)}</p>`;
  else if (!dados.pronto) corpo = '<p class="sub">Abrindo os seus materiais…</p>';
  else {
    const c = ver.t === 'caderno' && dados.cadernos.find((x) => x.id === ver.id), n = ver.t === 'nota' && dados.notas.find((x) => x.id === ver.id);
    corpo = c ? telaCaderno(c) : n ? telaNota(n) : telaInicio();
  }
  return `<div class="cab"><h2>Meus materiais de estudo</h2><span class="selo ok">🔒 só você vê</span></div>
  <p class="intro">Suas notas, cadernos e arquivos de estudo. Ninguém da turma vê o que está aqui. Cada nota é uma folha de caderno: dá para formatar a letra, desenhar formas, pôr caixas de texto e imagens. Aceita PDF (até 10 MB) e imagem (comprimida antes de subir); vídeo não.</p>
  ${enviando ? `<p class="mm-enviando">${esc(enviando)}</p>` : ''}${corpo}`;
}

// ---------- arquivos ----------
const lerDataUrl = (b) => new Promise((ok, ruim) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = ruim; r.readAsDataURL(b); });
// Imagem grande: lado maior até 1600 px em JPEG; se ainda passar de 700 KB, aperta mais. A miniatura (240 px) vai junto, para a lista.
async function comprimir(file, lado = 1600) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ruim) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ruim(new Error('imagem')); i.src = url; });
    const desenha = (lado, q) => {
      const w = img.naturalWidth || 300, h = img.naturalHeight || 300, k = Math.min(1, lado / Math.max(w, h));
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height);
      return new Promise((ok) => cv.toBlob(ok, 'image/jpeg', q));
    };
    let b = await desenha(lado, 0.82);
    if (b.size > 700e3) b = await desenha(lado * 0.875, 0.72);
    if (b.size > 1.2e6) b = await desenha(lado * 0.69, 0.65);
    const mini = await lerDataUrl(await desenha(240, 0.6));
    const k = Math.min(1, lado / Math.max(img.naturalWidth || 300, img.naturalHeight || 300));
    return { blob: b, mini: mini.length <= 40000 ? mini : '', w: Math.round((img.naturalWidth || 300) * k), h: Math.round((img.naturalHeight || 300) * k) };
  } finally { URL.revokeObjectURL(url); }
}

async function enviar(arqs, alvo, ctx) {
  const { db, uid, toast, render } = ctx;
  const nota = alvo.startsWith('n:') ? alvo.slice(2) : '', caderno = alvo.startsWith('c:') ? alvo.slice(2) : (nota ? (dados.notas.find((n) => n.id === nota)?.caderno || '') : '');
  let ok = 0;
  for (const [i, f] of [...arqs].entries()) {
    const rot = arqs.length > 1 ? ` (${i + 1} de ${arqs.length})` : '';
    if (/^video\//.test(f.type)) { toast(`${f.name}: vídeo não entra aqui.`); continue; }
    const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name), img = /^image\//.test(f.type);
    if (!pdf && !img) { toast(`${f.name}: só PDF ou imagem.`); continue; }
    if (pdf && f.size > MAX_PDF) { toast(`${f.name} tem ${tam(f.size)}: o limite é 10 MB.`); continue; }
    try {
      enviando = `Preparando ${f.name}${rot}…`; render();
      let blob = f, mini = '';
      if (img) ({ blob, mini } = await comprimir(f));
      const b64 = (await lerDataUrl(blob)).split(',')[1], n = Math.ceil(b64.length / PARTE);
      if (n > MAX_PARTES) { toast(`${f.name} ficou grande demais.`); continue; }
      const ref = doc(collection(db, 'estudoPessoal', uid, 'arquivos'));
      for (let p = 0; p < n; p++) {
        enviando = `Enviando ${f.name}${rot}: ${Math.round((p / n) * 100)}%`; render();
        await setDoc(doc(ref, 'partes', String(p)), { b64: b64.slice(p * PARTE, (p + 1) * PARTE) });
      }
      const nome = limpa(img ? f.name.replace(/\.(heic|heif|png|webp|gif|jpe?g)$/i, '') + '.jpg' : f.name, 120) || 'arquivo';
      await setDoc(ref, { nome, mime: img ? 'image/jpeg' : 'application/pdf', tamanho: blob.size, partes: n, nota, caderno, mini, em: serverTimestamp() });
      ok++;
      if (img && f.size > blob.size * 1.2) toast(`${f.name}: comprimida de ${tam(f.size)} para ${tam(blob.size)}.`);
    } catch (e) { toast(`Não deu para enviar ${f.name} (${e.code || e.message}).`); }
  }
  enviando = ''; render();
  if (ok) toast(ok === 1 ? 'Arquivo guardado.' : `${ok} arquivos guardados.`);
}

// Imagem colocada dentro da folha da nota: mesma guarda em partes, marcada com naPagina.
async function guardarNaPagina({ db, uid }, notaId, arq, nome) {
  if (/^video\//.test(arq.type || '')) throw new Error('vídeo não entra');
  const { blob, mini, w, h } = await comprimir(arq, 1200);
  const b64 = (await lerDataUrl(blob)).split(',')[1], n = Math.ceil(b64.length / PARTE);
  if (n > MAX_PARTES) throw new Error('imagem grande demais');
  const ref = doc(collection(db, 'estudoPessoal', uid, 'arquivos'));
  for (let p = 0; p < n; p++) await setDoc(doc(ref, 'partes', String(p)), { b64: b64.slice(p * PARTE, (p + 1) * PARTE) });
  const nota = dados.notas.find((x) => x.id === notaId);
  await setDoc(ref, { nome: limpa(String(nome || 'imagem').replace(/\.(heic|heif|png|webp|gif|svg|jpe?g)$/i, '') + '.jpg', 120), mime: 'image/jpeg', tamanho: blob.size, partes: n, nota: notaId, caderno: nota?.caderno || '', mini, naPagina: true, em: serverTimestamp() });
  const url = URL.createObjectURL(blob); urlsPagina.set(ref.id, url);
  return { id: ref.id, w, h, url };
}

// para a tela dividida: o arquivo pelo id e o blob dele
export const arquivoMeus = (id) => dados.arquivos.find((x) => x.id === id) || null;
export const urlArquivoMeus = (db, uid, a) => montar(db, uid, a);
async function montar(db, uid, a) {
  if (a.drive) return (await baixarDriveMeus(a.drive)).url;
  const s = await getDocs(collection(db, 'estudoPessoal', uid, 'arquivos', a.id, 'partes'));
  const b64 = s.docs.sort((x, y) => +x.id - +y.id).map((d) => d.data().b64).join('');
  const bin = atob(b64), u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u8], { type: a.mime }));
}

// ---------- marcações no PDF e cópia de material da turma (09/12/2026) ----------
// PDF da turma: o download comum do Drive recusa pedido vindo de outro site; só a API do Drive aceita, com uma chave
// que libera o Drive (DRIVE_CHAVE, em materiais.js; arquivo "qualquer pessoa com o link"). Sem a chave, quem chama volta ao leitor do Drive.
export const drivePronto = !!DRIVE_CHAVE;
export async function baixarDriveMeus(id, progresso = () => {}) {
  if (!DRIVE_CHAVE) throw new Error('falta a chave do Drive');
  const r = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(id) + '?alt=media&supportsAllDrives=true&key=' + DRIVE_CHAVE);
  if (!r.ok) throw new Error('o Drive respondeu ' + r.status);
  const total = +r.headers.get('content-length') || 0, partes = [];
  let veio = 0;
  if (r.body?.getReader) { const ler = r.body.getReader(); for (;;) { const { done, value } = await ler.read(); if (done) break; partes.push(value); veio += value.length; if (total) progresso(Math.round((veio / total) * 100)); } }
  else partes.push(new Uint8Array(await r.arrayBuffer()));
  const blob = new Blob(partes, { type: 'application/pdf' });
  const cab = new TextDecoder().decode(await blob.slice(0, 5).arrayBuffer());
  if (cab !== '%PDF-') throw new Error('o arquivo não está aberto a quem tem o link');
  return { url: URL.createObjectURL(blob), tamanho: blob.size };
}
export const copiaMeus = (origem) => dados.arquivos.find((a) => a.origem === origem && !a.naPagina) || null;
export async function criarCopiaMeus({ db, uid, nome, origem, drive, tamanho = 0 }) {
  const ref = doc(collection(db, 'estudoPessoal', uid, 'arquivos'));
  await setDoc(ref, { nome: limpa(nome, 120) || 'Material da turma', mime: 'application/pdf', tamanho, partes: 0, drive, origem: limpa(origem, 40), nota: '', caderno: '', mini: '', marcas: true, em: serverTimestamp() });
  return ref.id;
}
export async function lerMarcasMeus(db, uid, id) {
  const s = await getDocs(collection(db, 'estudoPessoal', uid, 'arquivos', id, 'marcas'));
  return new Map(s.docs.map((d) => [+d.id, d.data().camada || '']));
}
export async function gravarMarcasMeus(db, uid, id, n, json) {
  const ref = doc(db, 'estudoPessoal', uid, 'arquivos', id, 'marcas', String(n));
  if (!json) await deleteDoc(ref); else await setDoc(ref, { camada: json, em: serverTimestamp() });
  const a = dados.arquivos.find((x) => x.id === id);
  if (json && a && !a.marcas) { a.marcas = true; updateDoc(doc(db, 'estudoPessoal', uid, 'arquivos', id), { marcas: true }).catch(() => {}); }
}

function verImagem(url, nome) {
  const m = document.createElement('div'); m.className = 'mm-modal';
  m.innerHTML = `<div class="mm-modal-cx"><div class="linha-acao"><b style="flex:1;min-width:0;overflow-wrap:anywhere">${esc(nome)}</b><a class="btn mini" href="${url}" download="${esc(nome)}">Baixar</a><button class="mini pri" type="button">Fechar</button></div><img src="${url}" alt="${esc(nome)}"></div>`;
  const fechar = () => { m.remove(); URL.revokeObjectURL(url); };
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('button')) fechar(); });
  document.body.appendChild(m);
}

async function apagarArquivo(db, uid, a) {
  const s = await getDocs(collection(db, 'estudoPessoal', uid, 'arquivos', a.id, 'partes'));
  await Promise.all(s.docs.map((d) => deleteDoc(d.ref)));
  const mk = await getDocs(collection(db, 'estudoPessoal', uid, 'arquivos', a.id, 'marcas'));
  await Promise.all(mk.docs.map((d) => deleteDoc(d.ref)));
  await deleteDoc(doc(db, 'estudoPessoal', uid, 'arquivos', a.id));
}

// ---------- enviar caderno ou nota em PDF ou Word (exportar.js só é carregado quando alguém pede) ----------
// Caderno com mais de uma nota vai com sumário; nota sozinha vai sem. O arquivo é montado no próprio aparelho.
function abrirEnvio(alvo, { db, uid, toast }) {
  editor?.assentar(); if (pendente) gravarPendente?.();
  const cad = alvo.startsWith('c:') ? dados.cadernos.find((x) => x.id === alvo.slice(2)) : null;
  const lista = cad ? notasDe(cad.id) : dados.notas.filter((x) => x.id === alvo.slice(2));
  if (!lista.length) return toast(cad ? 'Este caderno ainda não tem nota.' : 'Nota não encontrada.');
  // a nota aberta vai como está na tela, mesmo que a última letra ainda não tenha chegado ao banco
  const notas = lista.map((n) => (editor && editor.id === n.id ? { ...n, ...editor.dados(), titulo: limpa(document.getElementById('mmTitulo')?.value ?? n.titulo, 120) } : n));
  const nome = cad ? cad.nome : (notas[0].titulo || 'Nota sem título'), comSum = !!cad && notas.length > 1;
  const m = document.createElement('div'); m.className = 'mm-modal';
  m.innerHTML = `<div class="mm-modal-cx mm-envio" role="dialog" aria-modal="true" aria-label="Enviar ${cad ? 'o caderno' : 'a nota'}">
    <h3>📤 Enviar ${cad ? 'o caderno' : 'a nota'}</h3>
    <p class="mm-envio-nome">${esc(nome)}</p>
    <p class="sub">${cad ? `${notas.length} ${notas.length === 1 ? 'nota' : 'notas'}. ` : ''}${comSum ? 'Vai com sumário na primeira página: tocar no nome de uma nota leva direto à página dela.' : cad ? 'Com uma nota só, vai sem sumário.' : 'Nota sozinha vai sem sumário.'}</p>
    <p class="sub"><b>PDF:</b> as folhas saem como estão na tela, com os desenhos no lugar. <b>Word:</b> o texto vem editável, para continuar escrevendo, e os desenhos, as imagens e as caixas de texto ficam no mesmo lugar da folha.</p>
    <div class="linha-acao"><button type="button" data-fmt="pdf" aria-pressed="false">📄 PDF</button><button type="button" data-fmt="docx" aria-pressed="false">📝 Word</button></div>
    <p class="mm-envio-st" role="status" aria-live="polite">Escolha o formato.</p>
    <div class="linha-acao mm-envio-pronto" hidden></div>
    <div class="linha-acao"><span class="mm-folga"></span><button type="button" class="mini fantasma" data-fechar>Fechar</button></div></div>`;
  const st = m.querySelector('.mm-envio-st'), pronto = m.querySelector('.mm-envio-pronto'), bts = m.querySelectorAll('[data-fmt]');
  const urls = new Map(); let urlArq = '', arq = null, ocupado = false, aberto = true;
  const soltar = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); };
  const fechar = () => { aberto = false; m.remove(); if (urlArq) URL.revokeObjectURL(urlArq); if (!ocupado) soltar(); };
  const imagens = { url: async (id) => { if (urlsPagina.has(id)) return urlsPagina.get(id); if (!urls.has(id)) urls.set(id, await montar(db, uid, { id, mime: 'image/jpeg' })); return urls.get(id); } };
  const gerar = async (fmt) => {
    if (ocupado) return; ocupado = true; pronto.hidden = true; bts.forEach((b) => { const sim = b.dataset.fmt === fmt; b.disabled = true; b.classList.toggle('pri', sim); b.setAttribute('aria-pressed', String(sim)); });
    try {
      st.textContent = 'Preparando…';
      const { gerarArquivo } = await import('./exportar.js');
      const r = await gerarArquivo({ titulo: nome, notas, formato: fmt, sumario: !!cad, imagens, progresso: (t) => { st.textContent = t; } });
      if (!aberto) return;
      if (urlArq) URL.revokeObjectURL(urlArq);
      arq = new File([r.blob], r.nome, { type: r.blob.type }); urlArq = URL.createObjectURL(arq);
      st.textContent = `Pronto: ${r.nome} · ${r.paginas} ${r.paginas === 1 ? 'página' : 'páginas'} · ${tam(r.blob.size)}`;
      const pode = !!navigator.canShare?.({ files: [arq] });
      pronto.innerHTML = `${pode ? '<button type="button" class="pri" data-compartilhar>📤 Enviar</button>' : ''}<a class="btn${pode ? '' : ' pri'}" href="${urlArq}" download="${esc(r.nome)}">⬇️ Baixar</a>`;
      pronto.hidden = false;
    } catch (e) { if (aberto) st.textContent = 'Não deu para montar o arquivo (' + (e.code || e.message || e) + ').'; }
    finally { ocupado = false; bts.forEach((b) => (b.disabled = false)); if (!aberto) soltar(); }
  };
  m.addEventListener('click', (e) => {
    if (e.target === m || e.target.closest('[data-fechar]')) return fechar();
    const f = e.target.closest('[data-fmt]'); if (f) return gerar(f.dataset.fmt);
    if (e.target.closest('[data-compartilhar]') && arq) navigator.share({ files: [arq], title: nome }).catch((er) => { if (er?.name !== 'AbortError') toast('Não deu para abrir o envio. Use o Baixar.'); });
  });
  document.body.appendChild(m);
}

// ---------- ações ----------
export function ligarMeus(c, { db, user, toast, render, estudar }) {
  const uid = user()?.uid; if (!uid) return;
  const ctx = { db, uid, toast, render };
  const col = (k) => collection(db, 'estudoPessoal', uid, k);
  const ir = (t, id = '') => { editor?.assentar(); if (pendente) gravarPendente?.(); ver = { t, id }; sel = new Set(); selecionando = false; render(); window.scrollTo(0, 0); };
  const q = (s) => c.querySelector(s), qa = (s, f) => c.querySelectorAll(s).forEach(f);

  qa('[data-mm-volta]', (b) => b.onclick = () => { const n = ver.t === 'nota' && dados.notas.find((x) => x.id === ver.id); n?.caderno && dados.cadernos.some((x) => x.id === n.caderno) ? ir('caderno', n.caderno) : ir('inicio'); });
  qa('[data-mm-cad]', (b) => b.onclick = () => ir('caderno', b.dataset.mmCad));
  qa('[data-mm-nota]', (b) => b.onclick = () => ir('nota', b.dataset.mmNota));
  qa('[data-mm-novanota]', (b) => b.onclick = async () => {
    const cad = b.dataset.mmNovanota || '', irmas = notasDe(cad), ref = doc(col('notas'));
    try { await setDoc(ref, { titulo: cad ? `Aula ${irmas.length + 1}` : '', texto: '', caderno: cad, ordem: Date.now(), em: serverTimestamp() }); ir('nota', ref.id); setTimeout(() => (cad ? editor?.focar() : document.getElementById('mmTitulo')?.focus()), 80); }
    catch (e) { toast('Não deu para criar a nota (' + (e.code || e.message) + ').'); }
  });
  q('[data-mm-novocad]')?.addEventListener('click', () => { const f = q('#mmNovoCad'); f.hidden = !f.hidden; if (!f.hidden) q('#mmCadNome').focus(); });
  q('#mmCadForm')?.addEventListener('submit', async (e) => {
    e.preventDefault(); const nome = limpa(q('#mmCadNome').value, 80); if (!nome) return;
    const ref = doc(col('cadernos'));
    try { await setDoc(ref, { nome, ordem: Date.now(), em: serverTimestamp() }); q('#mmCadNome').blur(); ir('caderno', ref.id); } catch (er) { toast('Não deu para criar o caderno (' + (er.code || er.message) + ').'); }
  });
  q('#mmBusca')?.addEventListener('input', (e) => { busca = e.target.value; const pos = e.target.selectionStart; render(); const i = document.getElementById('mmBusca'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch {} } });

  // ordem das notas (sequência de aulas): troca com a vizinha
  const trocar = async (id, d) => {
    const n = dados.notas.find((x) => x.id === id); if (!n) return;
    const lista = notasDe(n.caderno || ''), i = lista.indexOf(n), j = i + d; if (j < 0 || j >= lista.length) return;
    const o = lista[j], b = writeBatch(db);
    const oi = n.ordem === o.ordem ? o.ordem + d : o.ordem;
    b.update(doc(col('notas'), n.id), { ordem: oi }); b.update(doc(col('notas'), o.id), { ordem: n.ordem });
    try { await b.commit(); } catch (e) { toast('Não deu para mudar a ordem.'); }
  };
  qa('[data-mm-sobe]', (b) => b.onclick = () => trocar(b.dataset.mmSobe, -1));
  qa('[data-mm-desce]', (b) => b.onclick = () => trocar(b.dataset.mmDesce, 1));

  // juntar notas soltas num caderno
  q('[data-mm-selecionar]')?.addEventListener('click', () => { selecionando = !selecionando; sel = new Set(); render(); });
  qa('[data-mm-sel]', (x) => x.onchange = () => { x.checked ? sel.add(x.dataset.mmSel) : sel.delete(x.dataset.mmSel); const bt = q('#mmJuntar button'); if (bt) bt.textContent = 'Juntar ' + (sel.size || ''); });
  q('#mmJuntar')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!sel.size) return toast('Marque pelo menos uma nota.');
    let cad = q('#mmJuntarCad').value;
    const b = writeBatch(db);
    if (!cad) { const nome = limpa(q('#mmJuntarNome').value, 80); if (!nome) return toast('Dê um nome ao caderno novo.'); const r = doc(col('cadernos')); cad = r.id; b.set(r, { nome, ordem: Date.now(), em: serverTimestamp() }); }
    const base = Math.max(0, ...notasDe(cad).map((n) => n.ordem || 0)) + 1;
    notasDe('').filter((n) => sel.has(n.id)).forEach((n, i) => {
      b.update(doc(col('notas'), n.id), { caderno: cad, ordem: base + i });
      dados.arquivos.filter((a) => a.nota === n.id).forEach((a) => b.update(doc(col('arquivos'), a.id), { caderno: cad }));
    });
    try { await b.commit(); toast('Notas no caderno.'); ir('caderno', cad); } catch (er) { toast('Não deu para juntar (' + (er.code || er.message) + ').'); }
  });

  // caderno: renomear e apagar
  q('#mmCadRenome')?.addEventListener('change', async (e) => { const nome = limpa(e.target.value, 80); if (!nome) return render(); try { await updateDoc(doc(col('cadernos'), ver.id), { nome }); } catch { toast('Não deu para renomear.'); } });
  q('[data-mm-cadel]')?.addEventListener('click', async (e) => {
    const id = e.currentTarget.dataset.mmCadel, cc = dados.cadernos.find((x) => x.id === id);
    if (!confirm(`Apagar o caderno "${cc?.nome}"? As notas e os arquivos dele continuam, como soltos.`)) return;
    const b = writeBatch(db);
    notasDe(id).forEach((n) => b.update(doc(col('notas'), n.id), { caderno: '' }));
    dados.arquivos.filter((a) => a.caderno === id).forEach((a) => b.update(doc(col('arquivos'), a.id), { caderno: '' }));
    b.delete(doc(col('cadernos'), id));
    try { await b.commit(); ir('inicio'); } catch (er) { toast('Não deu para apagar (' + (er.code || er.message) + ').'); }
  });

  // nota: salva sozinha enquanto edita. O que falta gravar fica em `pendente`: sair da nota (voltar, outra aba, fechar o app) grava na hora.
  const gravar = async () => {
    clearTimeout(timerSalvar); const p = pendente; pendente = null; if (!p) return;
    const d = { titulo: p.titulo, alt: serverTimestamp() };
    if (p.pagina) Object.assign(d, p.pagina());
    const mostra = () => { const s = document.getElementById('mmSalvo'); if (s) s.textContent = salvando; };
    if ((d.html || '').length > MAX_HTML || (d.camada || '').length > MAX_CAMADA) { salvando = 'página cheia: não salvou'; mostra(); return toast('Esta página ficou cheia demais e não foi salva. Apague um pouco ou continue em outra nota.'); }
    try { await updateDoc(doc(col('notas'), p.id), d); salvando = 'salva'; }
    catch (e) { salvando = 'não salvou: ' + (e.code || e.message); toast('A nota não foi salva (' + (e.code || e.message) + ').'); }
    mostra();
  };
  gravarPendente = gravar;
  const agendar = () => {
    if (ver.t !== 'nota') return;
    const t = q('#mmTitulo'), ed = editor && editor.id === ver.id ? editor : null;
    pendente = { id: ver.id, titulo: t ? limpa(t.value, 120) : (pendente?.id === ver.id ? pendente.titulo : dados.notas.find((x) => x.id === ver.id)?.titulo || ''), pagina: ed ? () => ed.dados() : pendente?.id === ver.id ? pendente.pagina : null };
    salvando = 'salvando…'; const s = q('#mmSalvo'); if (s) s.textContent = salvando;
    clearTimeout(timerSalvar); timerSalvar = setTimeout(gravar, 900);
  };
  agendarAtual = agendar;
  limparSoltas = (ids) => ids.forEach((id) => apagarArquivo(db, uid, { id }).catch(() => {}));
  q('#mmTitulo')?.addEventListener('input', agendar); q('#mmTitulo')?.addEventListener('blur', gravar);
  // a folha: cria uma vez por nota e devolve o mesmo editor ao lugar a cada redesenho da aba
  const lugar = q('#mmPagina'), aberta = lugar && dados.notas.find((x) => x.id === ver.id);
  if (aberta) {
    if (!editor || editor.id !== aberta.id) {
      fecharEditor(); salvando = '';
      editor = criarCaderno({
        html: aberta.html, texto: aberta.texto, camada: aberta.camada, pag: aberta.pag, folhaPadrao: window.innerWidth < 700 ? 'cel' : 'a4', toast, pontuar: pontuador(db.app), figuras: FIGURAS_BOMBEIRO,
        aoMudar: () => agendarAtual?.(),
        imagens: {
          guardar: (arq, nome) => guardarNaPagina(ctx, aberta.id, arq, nome),
          mini: (id) => dados.arquivos.find((a) => a.id === id)?.mini || '',
          url: async (id) => { if (!urlsPagina.has(id)) urlsPagina.set(id, await montar(db, uid, { id, mime: 'image/jpeg' })); return urlsPagina.get(id); },
        },
      });
      editor.id = aberta.id;
      editor.el.addEventListener('focusout', (e) => { if (!editor?.el.contains(e.relatedTarget) && pendente) gravarPendente?.(); });
    }
    lugar.replaceWith(editor.el);
  } else fecharEditor();
  q('#mmNotaCad')?.addEventListener('change', async (e) => {
    const cad = e.target.value, b = writeBatch(db);
    b.update(doc(col('notas'), ver.id), { caderno: cad, ordem: Math.max(0, ...notasDe(cad).map((n) => n.ordem || 0)) + 1 });
    dados.arquivos.filter((a) => a.nota === ver.id).forEach((a) => b.update(doc(col('arquivos'), a.id), { caderno: cad }));
    try { await b.commit(); toast(cad ? 'Nota movida para o caderno.' : 'Agora é uma nota solta.'); } catch { toast('Não deu para mover.'); }
  });
  q('[data-mm-notadel]')?.addEventListener('click', async (e) => {
    const id = e.currentTarget.dataset.mmNotadel, n = dados.notas.find((x) => x.id === id), anexos = dados.arquivos.filter((a) => a.nota === id);
    const vis = anexos.filter((a) => !a.naPagina).length;
    if (!confirm(`Apagar a nota "${n?.titulo || 'sem título'}"${vis ? ` e os ${vis} arquivo(s) dela` : ''}? Não dá para desfazer.`)) return;
    clearTimeout(timerSalvar); pendente = null; fecharEditor(false);
    try { for (const a of anexos) await apagarArquivo(db, uid, a); await deleteDoc(doc(col('notas'), id)); ir(n?.caderno ? 'caderno' : 'inicio', n?.caderno || ''); }
    catch (er) { toast('Não deu para apagar (' + (er.code || er.message) + ').'); }
  });

  qa('[data-mm-envio]', (b) => b.onclick = () => abrirEnvio(b.dataset.mmEnvio, ctx));

  // arquivos
  qa('[data-mm-arquivo]', (inp) => inp.onchange = () => { const fs = [...inp.files]; inp.value = ''; if (fs.length) enviar(fs, inp.dataset.mmArquivo, ctx); });
  qa('[data-mm-abrir]', (b) => b.onclick = async () => {
    const a = dados.arquivos.find((x) => x.id === b.dataset.mmAbrir); if (!a) return;
    const img = a.mime.startsWith('image/');
    const w = img ? null : window.open('', '_blank'); // abre já no toque, senão o iPhone bloqueia a janela
    if (w) w.document.write('<p style="font:16px system-ui;padding:20px">Abrindo o PDF…</p>');
    try {
      toast('Abrindo…'); const url = await montar(db, uid, a);
      if (img) return verImagem(url, a.nome);
      if (w) w.location.href = url; else { const l = document.createElement('a'); l.href = url; l.download = a.nome; l.click(); }
    } catch (e) { w?.close(); toast('Não deu para abrir (' + (e.code || e.message) + ').'); }
  });
  qa('[data-mm-estudar]', (b) => b.onclick = () => { const a = arquivoMeus(b.dataset.mmEstudar); if (a && estudar) estudar(a); });
  qa('[data-mm-arqdel]', (b) => b.onclick = async () => {
    const a = dados.arquivos.find((x) => x.id === b.dataset.mmArqdel); if (!a || !confirm(`Apagar "${a.nome}"? Não dá para desfazer.`)) return;
    try { await apagarArquivo(db, uid, a); toast('Arquivo apagado.'); } catch (e) { toast('Não deu para apagar (' + (e.code || e.message) + ').'); }
  });
}
