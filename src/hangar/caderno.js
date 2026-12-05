// Caderno: editor de página das notas de "Meus materiais" (02/12/2026).
// Uma folha (A4 ou estreita, para o celular) com texto formatado e, por cima, uma camada de desenho:
// formas, traço à mão, caixas de texto, imagens e ícones. Medidas em px da folha a 96 dpi (1 cm = 37,8 px),
// então a régua mede de verdade e o que foi desenhado fica no mesmo lugar em qualquer tela (a folha inteira é que encolhe ou cresce).
// O texto fica em `html` (limpo por lista de permissão), a camada em `camada` (JSON) e as opções da folha em `pag` (JSON).

const NS = 'http://www.w3.org/2000/svg';
const CM = 37.795, LINHA = 30, ALT_MAX = 40000, RG = 26; // RG = largura da régua
const FOLHAS = { a4: { w: 794, h: 1110, ml: 76, mr: 38, nome: 'A4' }, cel: { w: 380, h: 660, ml: 16, mr: 14, nome: 'Estreita' } };
const FUNDOS = { pautada: 'Pautada', quadriculada: 'Quadriculada', pontilhada: 'Pontilhada', lisa: 'Lisa' };
const TAMS = [12, 14, 17, 20, 24, 30, 38, 48];
const FONTES = [['', 'Padrão'], ['Arial, Helvetica, sans-serif', 'Arial'], ['Times New Roman, Times, serif', 'Times'], ['Georgia, serif', 'Georgia'],
  ['Courier New, Courier, monospace', 'Courier'], ['Verdana, Geneva, sans-serif', 'Verdana'], ['Bradley Hand, Segoe Print, Comic Sans MS, cursive', 'Manuscrita']];
const CORES = [['auto', 'Automática (preto no claro, branco no escuro)'], ['#D32F2F', 'Vermelho'], ['#E8600A', 'Laranja'], ['#F2B807', 'Amarelo'], ['#1E8E3E', 'Verde'],
  ['#1A73E8', 'Azul'], ['#7B3FB0', 'Roxo'], ['#6B6B6B', 'Cinza'], ['#111111', 'Preto'], ['#FFFFFF', 'Branco']];
const CLARAS = [['rgba(255,221,0,0.45)', 'Amarelo claro'], ['rgba(0,200,83,0.35)', 'Verde claro'], ['rgba(255,82,130,0.35)', 'Rosa claro'], ['rgba(41,182,246,0.38)', 'Azul claro']];
const ESPESSURAS = [[1.5, 'Fina'], [3, 'Média'], [6, 'Grossa'], [10, 'Extra grossa']];
const TRACOS = [['', 'Contínuo'], ['trac', 'Tracejado'], ['pont', 'Pontilhado'], ['corda', 'Corda']];
const RAPIDAS = ['auto', '#D32F2F', '#1A73E8', '#1E8E3E', '#E8600A', '#F2B807'];
// traço à mão: lápis (fino e claro), caneta (firme), pincel (largura que varia) e marca-texto (largo e transparente)
const CANETAS = new Set(['lapis', 'caneta', 'pincel', 'marca']);
const FERR_MAO = ['lapis', 'caneta', 'pincel', 'marca', 'borracha'], FERR_FORMA = ['linha', 'seta', 'ret', 'eli', 'tri', 'los', 'caixa'];
const NOME_MAO = { lapis: 'Lápis', caneta: 'Caneta', pincel: 'Pincel', marca: 'Marca-texto', borracha: 'Borracha' };
const largMarca = (esp) => (esp <= 1.5 ? 10 : esp <= 3 ? 16 : esp <= 6 ? 24 : 32);
const TIPOS = new Set(['linha', 'seta', 'ret', 'eli', 'tri', 'los', 'traco', 'marca', 'caixa', 'img', 'ico']);
const linear = (e) => e.t === 'linha' || e.t === 'seta';
const livre = (e) => e.t === 'traco' || e.t === 'marca';

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (n) => Math.round(n * 10) / 10;
const emCm = (px) => (Math.abs(px) / CM).toFixed(1).replace('.', ',');
const novoId = () => 'e' + Math.random().toString(36).slice(2, 10);
const COR_OK = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.]+\s*)?\))$/i;
const corDe = (c, auto = 'currentColor') => (c === 'auto' ? auto : COR_OK.test(c || '') ? c : '');

// ---------- limpeza do HTML (o texto é do próprio dono, mas só entra o que está na lista) ----------
const TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'SPAN', 'FONT', 'DIV', 'P', 'BR', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'SUB', 'SUP']);
const FORA = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'SVG', 'MATH', 'TEMPLATE', 'NOSCRIPT', 'IMG', 'VIDEO', 'AUDIO', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'TITLE', 'HEAD']);
const COR_TXT = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%/]+\)|[a-z]{3,20}|var\(--cdn-tinta\))$/i;
const ESTILO_OK = {
  'color': COR_TXT, 'background-color': COR_TXT,
  'font-size': /^\d{1,3}(\.\d+)?(px|pt|em|rem|%)$|^(x{1,3}-)?(small|large)$|^(medium|smaller|larger)$/i,
  'font-family': /^(var\(--corpo\)|[\w\s",'-]{1,120})$/,
  'font-weight': /^(bold|normal|[1-9]00)$/i, 'font-style': /^(italic|normal)$/i,
  'text-decoration': /^[a-z\s-]{1,40}$/i, 'text-decoration-line': /^[a-z\s-]{1,40}$/i,
  'text-align': /^(left|center|right|justify|start|end)$/i, 'line-height': /^\d{1,3}(\.\d+)?(px)?$/i,
};
export function limparHtml(html) {
  const d = new DOMParser().parseFromString('<!doctype html><body>' + String(html || ''), 'text/html');
  const anda = (no) => {
    for (const f of [...no.childNodes]) {
      if (f.nodeType === 3) continue;
      if (f.nodeType !== 1 || FORA.has(f.tagName)) { f.remove(); continue; }
      anda(f);
      if (!TAGS.has(f.tagName)) { f.replaceWith(...f.childNodes); continue; }
      const guarda = [];
      for (const par of (f.getAttribute('style') || '').split(';')) {
        const i = par.indexOf(':'); if (i < 0) continue;
        const p = par.slice(0, i).trim().toLowerCase(), v = par.slice(i + 1).trim();
        if (ESTILO_OK[p]?.test(v)) guarda.push(p + ':' + v);
      }
      const face = f.tagName === 'FONT' ? f.getAttribute('face') : '', cor = f.tagName === 'FONT' ? f.getAttribute('color') : '';
      for (const a of [...f.attributes]) f.removeAttribute(a.name);
      if (face && ESTILO_OK['font-family'].test(face) && !guarda.some((g) => g.startsWith('font-family:'))) guarda.push('font-family:' + face);
      if (cor && COR_TXT.test(cor) && !guarda.some((g) => g.startsWith('color:'))) guarda.push('color:' + cor);
      if (guarda.length) f.setAttribute('style', guarda.join(';'));
    }
  };
  anda(d.body);
  return d.body.innerHTML;
}
const semTags = (h) => new DOMParser().parseFromString('<!doctype html><body>' + String(h || '').replace(/<(br|\/div|\/p|\/li)\b[^>]*>/gi, '$&\n'), 'text/html').body.textContent || '';
export const textoParaHtml = (t) => String(t || '').split('\n').map((l) => `<div>${esc(l) || '<br>'}</div>`).join('');

// ---------- camada: lê só o que conhece ----------
function lerCamada(json) {
  let l; try { l = JSON.parse(json || '[]'); } catch { return []; }
  if (!Array.isArray(l)) return [];
  const num = (v, d = 0) => (Number.isFinite(+v) ? Math.max(-ALT_MAX, Math.min(ALT_MAX, +v)) : d);
  const vistos = new Set();
  return l.slice(0, 600).map((o) => {
    if (!o || typeof o !== 'object' || !TIPOS.has(o.t)) return null;
    const e = { id: /^[\w-]{1,24}$/.test(o.id) && !vistos.has(o.id) ? o.id : novoId(), t: o.t, x: num(o.x), y: num(o.y), w: num(o.w, 80), h: num(o.h, 60) };
    vistos.add(e.id);
    e.cor = o.cor === 'auto' || COR_OK.test(o.cor || '') ? o.cor : (o.t === 'caixa' ? '' : 'auto');
    e.fundo = COR_OK.test(o.fundo || '') || o.fundo === 'auto' ? o.fundo : '';
    e.esp = Math.max(1, Math.min(20, num(o.esp, 3)));
    if (livre(e)) { e.pts = Array.isArray(o.pts) ? o.pts.slice(0, 4000).map((v) => Math.round(num(v))) : []; if (e.pts.length < 4) return null; }
    if (e.t === 'traco' && (o.p === 'lapis' || o.p === 'pincel')) e.p = o.p;
    if (e.p === 'pincel' && Array.isArray(o.ls)) e.ls = o.ls.slice(0, 2000).map((v) => Math.max(0, Math.min(100, Math.round(num(v, 60)))));
    if (e.t === 'marca' && o.mw) e.mw = Math.max(6, Math.min(40, num(o.mw, 16)));
    if ((o.tr === 'trac' || o.tr === 'pont' || o.tr === 'corda') && e.t !== 'marca' && e.t !== 'caixa' && e.t !== 'img' && e.t !== 'ico' && e.p !== 'pincel') e.tr = o.tr;
    if (e.t === 'caixa') e.html = limparHtml(String(o.html || '').slice(0, 20000));
    if (e.t === 'img') { if (!/^[\w-]{1,40}$/.test(o.arq || '')) return null; e.arq = o.arq; }
    if (e.t === 'ico') { if (typeof o.corpo !== 'string' || o.corpo.length > 30000 || !/^[\d.\s-]{3,60}$/.test(o.vb || '')) return null; e.corpo = o.corpo; e.vb = o.vb; }
    if (o.fonte) e.fonte = String(o.fonte).slice(0, 300);
    return e;
  }).filter(Boolean);
}

// ---------- ícones da barra ----------
const ic = (d, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICONE = {
  cursor: ic('<path d="M6 3l12 9-5.5 1L10 19z" fill="currentColor"/>'),
  lapis: ic('<path d="M4 20l1.2-4.6L15.8 4.8l3.4 3.4L8.6 18.8z"/><path d="M5.2 15.4l3.4 3.4"/><path d="M13.6 7l3.4 3.4"/>'),
  caneta: ic('<path d="M12 21l-4.5-9L12 3l4.5 9z"/><path d="M12 21v-8"/><circle cx="12" cy="11.4" r="1.4"/>'),
  pincel: ic('<path d="M20 4l-9.500 8.500 2 2z"/><path d="M10 13c-2.800 0-3.500 2.200-3.800 3.800-.2 1.200-1 2-2.200 2.700 3.500.6 7.500-.4 8-4.300"/>'),
  borracha: ic('<path d="M9 19l-5-5a1.500 1.500 0 0 1 0-2.100L12.500 3.500l8 8L13 19z"/><path d="M8 8l8 8"/><path d="M9 19h11"/>'),
  marca: ic('<path d="M9 14l-3 3v3h3l3-3"/><path d="M9 14l7-9 4 4-8 8z"/>'),
  linha: ic('<path d="M4 20L20 4"/>'),
  seta: ic('<path d="M4 20L19 5"/><path d="M11 5h8v8"/>'),
  ret: ic('<rect x="3.5" y="6" width="17" height="12" rx="1"/>'),
  eli: ic('<circle cx="12" cy="12" r="8.5"/>'),
  tri: ic('<path d="M12 4l9 16H3z"/>'),
  los: ic('<path d="M12 3l9 9-9 9-9-9z"/>'),
  caixa: ic('<rect x="3" y="4" width="18" height="16" rx="1" stroke-dasharray="3 2.5"/><path d="M8 9h8M12 9v7"/>'),
  frente: ic('<rect x="9" y="9" width="11" height="11" fill="currentColor"/><path d="M4 15V4h11"/>'),
  tras: ic('<rect x="4" y="4" width="11" height="11" fill="currentColor"/><path d="M20 9v11H9"/>'),
  dup: ic('<rect x="8" y="8" width="12" height="12" rx="1"/><path d="M4 16V4h12"/>'),
  lixo: ic('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
  desfaz: ic('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -5)"/>'),
  refaz: ic('<path d="M15 7l5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12" transform="translate(0 -5)"/>'),
};
const ROTULO = { cursor: 'Escrever e selecionar', lapis: 'Lápis: traço fino e claro, bom para esboço', caneta: 'Caneta: traço firme', pincel: 'Pincel: engrossa devagar e afina depressa (ou segue a pressão da caneta do tablet)', marca: 'Marca-texto à mão',
  borracha: 'Borracha: passe por cima de um traço feito à mão para apagar', linha: 'Linha reta', seta: 'Seta', ret: 'Retângulo', eli: 'Círculo ou elipse', tri: 'Triângulo', los: 'Losango', caixa: 'Caixa de texto' };

export function criarCaderno({ html = '', texto: puro = '', camada = '', pag = '', folhaPadrao = 'a4', aoMudar = () => {}, imagens = null, toast = () => {}, pontuar = null, figuras = [] } = {}) {
  // ---------- estado ----------
  const pg = { fundo: 'pautada', regua: false, folha: FOLHAS[folhaPadrao] ? folhaPadrao : 'a4', alt: 0, rh: 0, rv: 0 }; // rh, rv = onde estão a régua horizontal e a vertical
  try { const p = JSON.parse(pag || '{}'); if (p && typeof p === 'object') { if (FUNDOS[p.fundo]) pg.fundo = p.fundo; pg.regua = !!p.regua; if (FOLHAS[p.folha]) pg.folha = p.folha; pg.alt = Math.min(ALT_MAX, Math.max(0, +p.alt || 0)); pg.rh = Math.min(ALT_MAX, Math.max(0, +p.rh || 0)); pg.rv = Math.min(800, Math.max(0, +p.rv || 0)); } } catch {}
  let els = lerCamada(camada);
  let selId = null, ferr = 'cursor', aba = 'texto', zoom = 'auto', s = 1, menu = null, faixa = null, ultimo = 't', tintaFixa = '';
  let hist = [], futuro = [];
  const estilo = { cor: 'auto', fundo: '', esp: 3, tr: '' };
  const urls = new Map(), pedindo = new Set(), removidas = new Set();
  let sujo = false, vivo = true, arrastando = 0;

  // ---------- DOM ----------
  const raiz = document.createElement('div'); raiz.className = 'cdn';
  const bt = (attrs, conteudo, rot) => `<button type="button" class="cdn-bt" ${attrs} title="${esc(rot)}" aria-label="${esc(rot)}">${conteudo}</button>`;
  raiz.innerHTML = `
  <div class="cdn-barra" role="toolbar" aria-label="Ferramentas do caderno">
    <div class="cdn-guias">
      <button type="button" class="cdn-guia" data-guia="texto" aria-pressed="true">Texto</button>
      <button type="button" class="cdn-guia" data-guia="desenho" aria-pressed="false">Desenho</button>
      <button type="button" class="cdn-guia" data-guia="pagina" aria-pressed="false">Página</button>
      <span class="cdn-esp"></span>
      <button type="button" class="cdn-bt cdn-voz" data-ac="ditar" aria-pressed="false" title="Ditar: toque, fale e toque de novo para parar" aria-label="Ditar por voz">🎤 <span>Ditar</span></button>
      ${bt('data-ac="desfazer"', ICONE.desfaz, 'Desfazer')}${bt('data-ac="refazer"', ICONE.refaz, 'Refazer')}
    </div>
    <div class="cdn-fila" data-fila="texto">
      ${bt('data-menu="fonte"', 'Fonte ▾', 'Tipo de letra')}
      ${bt('data-ac="menor"', 'A−', 'Diminuir a letra')}<span class="cdn-tam" title="Tamanho da letra">17</span>${bt('data-ac="maior"', 'A+', 'Aumentar a letra')}
      <span class="cdn-sep"></span>
      ${bt('data-cmd="bold"', '<b>N</b>', 'Negrito')}${bt('data-cmd="italic"', '<i>I</i>', 'Itálico')}${bt('data-cmd="underline"', '<u>S</u>', 'Sublinhado')}${bt('data-cmd="strikeThrough"', '<s>T</s>', 'Riscado')}
      <span class="cdn-sep"></span>
      ${bt('data-menu="cor"', '<span class="cdn-a">A</span> ▾', 'Cor da letra')}${bt('data-menu="marca"', '<span class="cdn-m">ab</span> ▾', 'Marca-texto no trecho selecionado')}
      <span class="cdn-sep"></span>
      ${bt('data-cmd="insertUnorderedList"', '• Lista', 'Lista com marcadores')}${bt('data-cmd="insertOrderedList"', '1. Lista', 'Lista numerada')}
      ${bt('data-menu="alinhar"', 'Alinhar ▾', 'Alinhamento do parágrafo')}${bt('data-cmd="removeFormat"', 'Limpar', 'Tirar a formatação do trecho')}
    </div>
    <div class="cdn-fila" data-fila="desenho" hidden>
      ${bt('data-ferr="cursor" aria-pressed="true"', ICONE.cursor, ROTULO.cursor)}<span class="cdn-sep"></span>
      ${FERR_MAO.map((k) => bt(`data-ferr="${k}" aria-pressed="false"`, `${ICONE[k]}<span class="cdn-rot">${NOME_MAO[k]}</span>`, ROTULO[k])).join('')}<span class="cdn-sep"></span>
      ${FERR_FORMA.map((k) => bt(`data-ferr="${k}" aria-pressed="false"`, ICONE[k], ROTULO[k])).join('')}
      <span class="cdn-sep"></span>
      ${figuras.length ? bt('data-menu="figuras"', '🧩 Figuras', 'Figuras prontas: procure pelo nome e toque para pôr na folha') : ''}
      <label class="cdn-bt" title="Colocar uma imagem do aparelho na folha">🖼 Imagem<input type="file" accept="image/*" hidden data-arq></label>
      ${bt('data-ac="buscar"', '🔎 Buscar', 'Buscar imagem pequena ou ícone na internet')}
    </div>
    <div class="cdn-fila cdn-props" data-fila="props" hidden>
      ${bt('data-menu="linha"', '<span class="cdn-am" data-am="cor"></span> Linha ▾', 'Cor da linha ou do contorno')}
      ${bt('data-menu="fundo"', '<span class="cdn-am" data-am="fundo"></span> Fundo ▾', 'Preenchimento: sem fundo ou com cor')}
      ${bt('data-menu="esp"', 'Espessura ▾', 'Espessura da linha')}
      ${bt('data-menu="traco"', 'Traço ▾', 'Traço contínuo, tracejado, pontilhado ou em forma de corda')}
      <span class="cdn-rapidas">${RAPIDAS.map((v) => { const n = CORES.find((c) => c[0] === v)[1]; return `<button type="button" class="cdn-cor cdn-cor-mini${v === 'auto' ? ' cdn-cor-auto' : ''}" data-cor="${v}" title="${esc(n)}" aria-label="Cor: ${esc(n)}"${v === 'auto' ? '' : ` style="background:${v}"`}></button>`; }).join('')}</span>
      <span class="cdn-sep"></span>
      ${bt('data-ac="frente" data-so-sel', ICONE.frente, 'Trazer para a frente')}${bt('data-ac="tras" data-so-sel', ICONE.tras, 'Mandar para trás')}
      ${bt('data-ac="duplicar" data-so-sel', ICONE.dup, 'Duplicar')}${bt('data-ac="apagar" data-so-sel', ICONE.lixo, 'Apagar o que está selecionado')}
      <span class="cdn-credito sub"></span>
    </div>
    <div class="cdn-fila" data-fila="pagina" hidden>
      ${Object.entries(FUNDOS).map(([k, n]) => bt(`data-fundo="${k}"`, n, 'Folha ' + n.toLowerCase())).join('')}
      <span class="cdn-sep"></span>
      ${bt('data-ac="regua"', '📏 Régua', 'Régua em centímetros. Arraste a horizontal para cima ou para baixo e a vertical para os lados; o que você mover encosta nela. Com ela ligada, as linhas travam de 15 em 15 graus e aparece a medida. Toque de novo para tirar')}
      <span class="cdn-sep"></span>
      ${Object.entries(FOLHAS).map(([k, f]) => bt(`data-folha="${k}"`, f.nome, k === 'a4' ? 'Folha A4 (21 cm de largura)' : 'Folha estreita, boa para o celular (10 cm)')).join('')}
      <span class="cdn-sep"></span>
      ${bt('data-ac="zmenos"', '−', 'Diminuir o zoom')}<span class="cdn-zoomtxt">100%</span>${bt('data-ac="zmais"', '+', 'Aumentar o zoom')}${bt('data-ac="zauto"', 'Ajustar', 'Ajustar a folha à largura da tela')}
      <span class="cdn-sep"></span>
      ${bt('data-ac="imprimir"', '🖨 Imprimir', 'Imprimir ou salvar esta folha em PDF')}
    </div>
    <p class="cdn-dica sub" hidden></p>
    <p class="cdn-ouvindo" hidden aria-live="polite"></p>
  </div>
  <div class="cdn-area"><div class="cdn-zoom"><div class="cdn-folha">
    <div class="cdn-texto" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Texto da nota" lang="pt-BR" spellcheck="true" autocorrect="on" autocapitalize="sentences"></div>
    <svg class="cdn-svg" xmlns="${NS}"></svg>
    <div class="cdn-caixas"></div>
    <div class="cdn-reguas"></div>
    <div class="cdn-sel"></div>
  </div></div></div>
  <div class="cdn-pe"><button type="button" class="mini" data-mais>＋ Aumentar a folha</button><span class="sub">Salva sozinho. A folha cresce conforme você escreve.</span></div>`;
  const $ = (q) => raiz.querySelector(q), $$ = (q) => [...raiz.querySelectorAll(q)];
  const barra = $('.cdn-barra'), area = $('.cdn-area'), caixaZoom = $('.cdn-zoom'), folha = $('.cdn-folha'), texto = $('.cdn-texto'), svg = $('.cdn-svg'), caixas = $('.cdn-caixas'), reguas = $('.cdn-reguas'), selBox = $('.cdn-sel');
  texto.innerHTML = limparHtml(html || (puro ? textoParaHtml(puro) : '')) || '<div><br></div>';

  const el = (id) => els.find((e) => e.id === id);
  const F = () => FOLHAS[pg.folha];
  const mudou = (tipo = 'c') => { ultimo = tipo; sujo = true; raiz.classList.toggle('cdn-vazio', !texto.textContent.trim() && !els.length); aoMudar(); };
  const marcar = () => { sincCaixas(); hist.push(JSON.stringify(els)); if (hist.length > 60) hist.shift(); futuro = []; };
  const sincCaixas = () => { for (const d of caixas.children) { const e = el(d.dataset.cx); if (e) e.html = d.innerHTML; } };

  // ---------- folha: fundo, tamanho, zoom, régua ----------
  function pagina() {
    const f = F();
    folha.dataset.fundo = pg.fundo; folha.dataset.folha = pg.folha; folha.dataset.regua = pg.regua ? '1' : '0';
    folha.style.width = f.w + 'px'; folha.style.setProperty('--ml', f.ml + 'px'); folha.style.setProperty('--mr', f.mr + 'px');
    $$('[data-fundo]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.fundo === pg.fundo));
    $$('[data-folha]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.folha === pg.folha));
    $('[data-ac="regua"]').setAttribute('aria-pressed', pg.regua);
    altura(); escala();
  }
  function altura() {
    const baixo = els.reduce((m, e) => Math.max(m, caixaDe(e).y + caixaDe(e).h), 0);
    const h = Math.min(ALT_MAX, Math.ceil(Math.max(F().h, pg.alt, baixo + 90) / LINHA) * LINHA);
    folha.style.minHeight = h + 'px'; texto.style.minHeight = h + 'px';
  }
  function escala() {
    if (!raiz.isConnected || !area.clientWidth) return;
    const f = F(), cabe = (area.clientWidth - 6) / f.w;
    s = zoom === 'auto' ? Math.max(0.25, Math.min(pg.folha === 'cel' ? 1.5 : 1, cabe)) : zoom;
    folha.style.transform = `scale(${s})`; raiz.style.setProperty('--s', s);
    caixaZoom.style.width = f.w * s + 'px'; caixaZoom.style.height = folha.offsetHeight * s + 'px';
    $('.cdn-zoomtxt').textContent = Math.round(s * 100) + '%';
    $('[data-ac="zauto"]').setAttribute('aria-pressed', zoom === 'auto');
    const topo = document.querySelector('.abas'); raiz.style.setProperty('--cdn-topo', (topo && getComputedStyle(topo).position === 'sticky' ? topo.offsetHeight : 0) + 'px');
    desenharReguas();
  }
  let altReguas = -1;
  function posReguas() {
    const h = reguas.querySelector('[data-rg="h"]'), v = reguas.querySelector('[data-rg="v"]'); if (!h || !v) return;
    pg.rh = Math.max(0, Math.min(folha.offsetHeight - RG, pg.rh)); pg.rv = Math.max(0, Math.min(F().w - RG, pg.rv));
    h.style.top = f1(pg.rh) + 'px'; v.style.left = f1(pg.rv) + 'px';
  }
  function desenharReguas() {
    if (!pg.regua) { reguas.innerHTML = ''; altReguas = -1; return; }
    const W = F().w, H = folha.offsetHeight;
    if (H !== altReguas || reguas.dataset.w !== String(W)) {
      altReguas = H; reguas.dataset.w = String(W);
      // marcas nas duas bordas (dá para encostar e medir de um lado ou do outro) e os centímetros no meio; o zero é a borda da folha
      const traco = (n, vert) => { let d = '', t = ''; for (let mm = 0; mm * CM / 10 <= n; mm++) { const p = f1(mm * CM / 10), c = mm % 10 === 0 ? 8 : mm % 5 === 0 ? 6 : 3.5; d += vert ? `M0 ${p}h${c}M${RG} ${p}h${-c}` : `M${p} 0v${c}M${p} ${RG}v${-c}`; if (mm % 10 === 0 && mm) t += vert ? `<text x="${RG / 2}" y="${p + 3}" text-anchor="middle">${mm / 10}</text>` : `<text x="${p}" y="${RG / 2 + 3}" text-anchor="middle">${mm / 10}</text>`; } return `<path d="${d}"/>${t}`; };
      reguas.innerHTML = `<svg class="cdn-regua cdn-regua-h" data-rg="h" xmlns="${NS}" width="${W}" height="${RG}" viewBox="0 0 ${W} ${RG}"><title>Régua: arraste para cima ou para baixo</title>${traco(W, false)}</svg>
        <svg class="cdn-regua cdn-regua-v" data-rg="v" xmlns="${NS}" width="${RG}" height="${H}" viewBox="0 0 ${RG} ${H}"><title>Régua: arraste para os lados</title>${traco(H, true)}</svg>`;
    }
    posReguas();
  }
  // a régua fica onde for solta; perto de uma linha da pauta (ou do quadriculado) ela gruda
  function moverRegua(ev, qual) {
    const p0 = pt(ev), o = qual === 'h' ? pg.rh : pg.rv; let mexeu = false;
    ouvir((m) => {
      const p = pt(m); let v = o + (qual === 'h' ? p.y - p0.y : p.x - p0.x);
      const passo = qual === 'h' ? LINHA : 15, g = Math.round(v / passo) * passo; if (Math.abs(g - v) < 4) v = g;
      if (qual === 'h') pg.rh = v; else pg.rv = v;
      mexeu = true; posReguas();
    }, () => { if (mexeu) mudou(ultimo); });
  }
  // encostar na régua: as duas bordas da horizontal (para a altura) e as duas da vertical (para os lados)
  const naRegua = (v, qual) => { if (!pg.regua) return v; const a = qual === 'h' ? pg.rh : pg.rv, m = 7 / s; return Math.abs(v - a) < m ? a : Math.abs(v - a - RG) < m ? a + RG : v; };
  let quadroRo = 0; // no quadro seguinte, para o observador não se chamar em laço
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => { cancelAnimationFrame(quadroRo); quadroRo = requestAnimationFrame(escala); }) : null;
  ro?.observe(area); ro?.observe(folha);

  // ---------- desenho da camada ----------
  const tinta = () => tintaFixa || getComputedStyle(folha).color || '#111';
  const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function hrefDe(e) {
    if (e.t === 'ico') return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="${NS}" viewBox="${e.vb}" style="color:${corDe(e.cor, tinta()) || '#111'}">${e.corpo}</svg>`);
    if (urls.has(e.arq)) return urls.get(e.arq);
    if (imagens && !pedindo.has(e.arq)) {
      pedindo.add(e.arq);
      imagens.url(e.arq).then((u) => { if (!vivo) return; urls.set(e.arq, u); els.filter((x) => x.arq === e.arq).forEach(pintar); }).catch(() => {});
    }
    return imagens?.mini(e.arq) || PIXEL;
  }
  function caminho(e, abs) {
    const P = []; for (let i = 0; i + 1 < e.pts.length; i += 2) P.push(abs ? [e.pts[i], e.pts[i + 1]] : [e.x + (e.pts[i] / 1000) * e.w, e.y + (e.pts[i + 1] / 1000) * e.h]);
    if (!P.length) return '';
    let d = `M${f1(P[0][0])} ${f1(P[0][1])}`;
    for (let i = 1; i < P.length - 1; i++) d += `Q${f1(P[i][0])} ${f1(P[i][1])} ${f1((P[i][0] + P[i + 1][0]) / 2)} ${f1((P[i][1] + P[i + 1][1]) / 2)}`;
    const u = P[P.length - 1]; return d + `L${f1(u[0])} ${f1(u[1])}`;
  }
  // pincel: o traço vira uma mancha fechada, mais larga onde "ls" é maior (0 a 100 por ponto)
  function contorno(e) {
    const n = e.pts.length >> 1, sw = e.esp || 3, X = [], Y = [], M = [];
    for (let i = 0; i < n; i++) { X.push(e.x + (e.pts[2 * i] / 1000) * e.w); Y.push(e.y + (e.pts[2 * i + 1] / 1000) * e.h); M.push(sw * (0.22 + 0.95 * ((e.ls?.[i] ?? 60) / 100))); }
    if (n < 2) return '';
    const E = [], D = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); let dx = X[b] - X[a], dy = Y[b] - Y[a]; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
      E.push([X[i] - dy * M[i], Y[i] + dx * M[i]]); D.push([X[i] + dy * M[i], Y[i] - dx * M[i]]);
    }
    const suave = (P) => { let d = ''; for (let i = 1; i < P.length - 1; i++) d += `Q${f1(P[i][0])} ${f1(P[i][1])} ${f1((P[i][0] + P[i + 1][0]) / 2)} ${f1((P[i][1] + P[i + 1][1]) / 2)}`; const u = P[P.length - 1]; return d + `L${f1(u[0])} ${f1(u[1])}`; };
    const rf = f1(M[n - 1]), ri = f1(M[0]); D.reverse();
    return `M${f1(E[0][0])} ${f1(E[0][1])}${suave(E)}A${rf} ${rf} 0 0 0 ${f1(D[0][0])} ${f1(D[0][1])}${suave(D)}A${ri} ${ri} 0 0 0 ${f1(E[0][0])} ${f1(E[0][1])}Z`;
  }
  function svgDe(e) {
    const c = corDe(e.cor) || 'none', fd = corDe(e.fundo) || 'none', sw = e.esp || 3;
    const x = f1(e.x), y = f1(e.y), w = f1(e.w), h = f1(e.h), x2 = f1(e.x + e.w), y2 = f1(e.y + e.h), mx = f1(e.x + e.w / 2), my = f1(e.y + e.h / 2);
    const abre = `<g data-id="${e.id}"${e.id === selId ? ' class="sel"' : ''}>${e.fonte ? `<title>${esc(e.fonte)}</title>` : ''}`;
    if (e.t === 'img' || e.t === 'ico') return `${abre}<image href="${esc(hrefDe(e))}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="none"/></g>`;
    let geo, ponta = '';
    if (e.t === 'ret') geo = (a) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" ${a}/>`;
    else if (e.t === 'eli') geo = (a) => `<ellipse cx="${mx}" cy="${my}" rx="${f1(e.w / 2)}" ry="${f1(e.h / 2)}" ${a}/>`;
    else if (e.t === 'tri') geo = (a) => `<polygon points="${mx},${y} ${x2},${y2} ${x},${y2}" ${a}/>`;
    else if (e.t === 'los') geo = (a) => `<polygon points="${mx},${y} ${x2},${my} ${mx},${y2} ${x},${my}" ${a}/>`;
    else if (e.t === 'linha') geo = (a) => `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" ${a}/>`;
    else if (e.t === 'seta') {
      const L = Math.hypot(e.w, e.h) || 1, ux = e.w / L, uy = e.h / L, t = Math.min(L, Math.max(12, sw * 4)), bx = e.x + e.w - ux * t, by = e.y + e.h - uy * t, l = t * 0.5;
      geo = (a) => `<line x1="${x}" y1="${y}" x2="${f1(bx + ux * 2)}" y2="${f1(by + uy * 2)}" ${a}/>`;
      ponta = `<polygon points="${x2},${y2} ${f1(bx - uy * l)},${f1(by + ux * l)} ${f1(bx + uy * l)},${f1(by - ux * l)}" fill="${c}" stroke="${c}" stroke-width="1" stroke-linejoin="round"/>`;
    } else geo = (a) => `<path d="${caminho(e)}" ${a}/>`;
    const fecha = !linear(e) && !livre(e);
    const toque = geo(`fill="none" stroke="transparent" stroke-width="${Math.max(18, sw + 12)}" stroke-linecap="round"`);
    const tr = e.tr === 'trac' ? ` stroke-dasharray="${f1(sw * 3)} ${f1(sw * 2.4)}"` : e.tr === 'pont' ? ` stroke-dasharray="0.1 ${f1(sw * 2.2)}"` : '';
    const vis = e.t === 'marca' ? geo(`fill="none" stroke="${c}" stroke-width="${e.mw || 16}" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"`)
      : e.p === 'pincel' ? `<path d="${contorno(e)}" fill="${c}" stroke="${c}" stroke-width="0.6" stroke-linejoin="round"/>`
      // corda: faixa grossa na cor escolhida e, por dentro, gomos na cor do papel; acompanha qualquer linha, forma ou traço à mão
      : e.tr === 'corda' ? geo(`fill="${fecha ? fd : 'none'}" stroke="${c}" stroke-width="${f1(sw * 2.2)}" stroke-linecap="round" stroke-linejoin="round"`)
        + geo(`fill="none" stroke="var(--cdn-papel)" stroke-width="${f1(sw * 0.8)}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${f1(sw * 1.3)} ${f1(sw * 2)}" pointer-events="none"`)
      : e.p === 'lapis' ? geo(`fill="none" stroke="${c}" stroke-width="${f1(Math.max(1, sw * 0.6))}" stroke-linecap="round" stroke-linejoin="round" opacity="0.72"${tr}`)
      : geo(`fill="${fecha ? fd : 'none'}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"${tr}`);
    return `${abre}${toque}${vis}${ponta}</g>`;
  }
  function divCaixa(e) {
    let d = [...caixas.children].find((x) => x.dataset.cx === e.id);
    if (!d) { d = document.createElement('div'); d.className = 'cdn-caixa'; d.dataset.cx = e.id; d.contentEditable = 'true'; d.lang = 'pt-BR'; d.spellcheck = true; d.setAttribute('autocorrect', 'on'); d.setAttribute('autocapitalize', 'sentences'); d.setAttribute('role', 'textbox'); d.setAttribute('aria-label', 'Caixa de texto'); d.innerHTML = limparHtml(e.html || ''); caixas.appendChild(d); }
    d.style.left = f1(e.x) + 'px'; d.style.top = f1(e.y) + 'px'; d.style.width = f1(e.w) + 'px';
    d.style.borderColor = corDe(e.cor, 'var(--cdn-tinta)') || 'transparent'; d.style.backgroundColor = corDe(e.fundo, 'var(--cdn-tinta)') || 'transparent'; d.style.borderWidth = (e.esp || 3) / 2 + 'px';
    return d;
  }
  function pintar(e) {
    if (e.t === 'caixa') { divCaixa(e); return; }
    const g = svg.querySelector(`[data-id="${e.id}"]`); if (!g) return;
    const t = document.createElementNS(NS, 'g'); t.innerHTML = svgDe(e); g.replaceWith(t.firstChild);
  }
  function pintarTudo() {
    svg.innerHTML = els.filter((e) => e.t !== 'caixa').map(svgDe).join('');
    const vivas = new Set(els.filter((e) => e.t === 'caixa').map((e) => e.id));
    [...caixas.children].forEach((d) => { if (!vivas.has(d.dataset.cx)) d.remove(); });
    els.filter((e) => e.t === 'caixa').forEach(divCaixa);
  }
  // caixa do elemento em coordenadas da folha (sempre com largura e altura positivas)
  function caixaDe(e) {
    if (e.t === 'caixa') { const d = [...caixas.children].find((x) => x.dataset.cx === e.id); return { x: e.x, y: e.y, w: e.w, h: d ? d.offsetHeight : 34 }; }
    return { x: Math.min(e.x, e.x + e.w), y: Math.min(e.y, e.y + e.h), w: Math.abs(e.w), h: Math.abs(e.h) };
  }

  // ---------- seleção ----------
  let chaveQuadro = '';
  function quadro() {
    const e = el(selId);
    if (!e) { selBox.innerHTML = ''; chaveQuadro = ''; return; }
    const b = caixaDe(e), chave = e.id + e.t + pg.regua;
    const pos = { q: [b.x - 4, b.y - 4, b.w + 8, b.h + 8] };
    if (linear(e)) { pos.p1 = [e.x, e.y]; pos.p2 = [e.x + e.w, e.y + e.h]; }
    else if (e.t === 'caixa') { pos.w = [b.x - 4, b.y + b.h / 2]; pos.e = [b.x + b.w + 4, b.y + b.h / 2]; pos.mover = [b.x - 4, b.y - 4]; }
    else { pos.nw = [b.x, b.y]; pos.ne = [b.x + b.w, b.y]; pos.sw = [b.x, b.y + b.h]; pos.se = [b.x + b.w, b.y + b.h]; }
    if (chave !== chaveQuadro) {
      chaveQuadro = chave;
      selBox.innerHTML = '<div class="cdn-quadro"></div>' + Object.keys(pos).filter((k) => k !== 'q').map((k) => k === 'mover' ? '<div class="cdn-pega" data-alca="mover" title="Arraste para mover a caixa">✥</div>' : `<div class="cdn-alca" data-alca="${k}"></div>`).join('') + (pg.regua ? '<div class="cdn-med"></div>' : '');
    }
    const q = selBox.firstChild; q.style.cssText = `left:${f1(pos.q[0])}px;top:${f1(pos.q[1])}px;width:${f1(pos.q[2])}px;height:${f1(pos.q[3])}px`;
    selBox.querySelectorAll('[data-alca]').forEach((a) => { const p = pos[a.dataset.alca]; a.style.left = f1(p[0]) + 'px'; a.style.top = f1(p[1]) + 'px'; });
    const med = selBox.querySelector('.cdn-med');
    if (med) { med.textContent = linear(e) ? emCm(Math.hypot(e.w, e.h)) + ' cm' : `${emCm(b.w)} × ${emCm(b.h)} cm`; med.style.left = f1(b.x) + 'px'; med.style.top = f1(b.y + b.h + 8) + 'px'; }
  }
  function selecionar(id, { manterFoco = false } = {}) {
    const ant = selId; selId = id && el(id) ? id : null;
    if (ant !== selId) [ant, selId].forEach((k) => k && svg.querySelector(`[data-id="${k}"]`)?.classList.toggle('sel', k === selId));
    const e = el(selId);
    if (e && e.t !== 'caixa' && !manterFoco) { const a = document.activeElement; if (a && raiz.contains(a) && a.isContentEditable) a.blur(); guia('desenho'); }
    quadro(); props();
  }
  function props() {
    const e = el(selId), ref = e || estilo;
    const am = (k) => { const a = $(`[data-am="${k}"]`), v = ref[k]; a.className = 'cdn-am' + (v === 'auto' ? ' cdn-cor-auto' : !v ? ' cdn-cor-sem' : ''); a.style.background = v && v !== 'auto' ? v : ''; };
    am('cor'); am('fundo');
    $$('[data-so-sel]').forEach((b) => { b.disabled = !e; });
    $('[data-fila="props"]').hidden = aba !== 'desenho' || (!e && (ferr === 'cursor' || ferr === 'borracha')); // só aparece com algo selecionado ou uma ferramenta de desenho na mão
    $('.cdn-credito').textContent = e?.fonte ? 'Fonte: ' + e.fonte : '';
  }
  function aplicar(prop, val) {
    const e = el(selId);
    if (e) {
      if (prop === 'cor' && !val && (linear(e) || livre(e) || e.t === 'ico')) return toast('Linha e traço precisam de uma cor.');
      if (e.t === 'img') return toast('Cor e espessura não se aplicam a imagem.');
      if (prop === 'tr' && (e.t === 'ico' || e.t === 'caixa' || e.t === 'marca' || e.p === 'pincel')) return toast('O tipo de traço vale para linhas, formas, lápis e caneta.');
      marcar(); e[prop] = val; if (prop === 'tr' && !val) delete e.tr; if (prop === 'esp' && e.t === 'marca') e.mw = largMarca(val); pintar(e); quadro(); mudou();
    }
    if (!e || e.t !== 'caixa') { if (prop !== 'cor' || val) estilo[prop] = val; }
    props();
  }
  function apagarSel() {
    const e = el(selId); if (!e) return;
    marcar(); if (e.arq) removidas.add(e.arq);
    els = els.filter((x) => x !== e); selId = null; pintarTudo(); quadro(); props(); mudou();
  }
  function duplicar() {
    const e = el(selId); if (!e) return;
    marcar(); const n = { ...JSON.parse(JSON.stringify(e)), id: novoId(), x: e.x + 16, y: e.y + 16 };
    els.push(n); pintarTudo(); selecionar(n.id); altura(); mudou();
  }
  function ordem(frente) {
    const e = el(selId); if (!e || e.t === 'caixa') return;
    marcar(); els = els.filter((x) => x !== e); frente ? els.push(e) : els.unshift(e); pintarTudo(); mudou();
  }
  function restaurar(json) { els = lerCamada(json); caixas.innerHTML = ''; selId = null; pintarTudo(); quadro(); props(); altura(); }
  function desfazer() {
    if (ultimo === 'c' && hist.length) { sincCaixas(); futuro.push(JSON.stringify(els)); restaurar(hist.pop()); mudou('c'); }
    else { retomar(); document.execCommand('undo'); mudou('t'); }
  }
  function refazer() {
    if (ultimo === 'c' && futuro.length) { sincCaixas(); hist.push(JSON.stringify(els)); restaurar(futuro.pop()); mudou('c'); }
    else { retomar(); document.execCommand('redo'); mudou('t'); }
  }

  // ---------- ponteiro: desenhar, mover, redimensionar ----------
  const pt = (ev) => { const r = folha.getBoundingClientRect(); return { x: (ev.clientX - r.left) / s, y: (ev.clientY - r.top) / s }; };
  // régua ligada (ou Shift): a linha trava de 15 em 15 graus
  const encaixa = (fixo, p, shift) => {
    if (!pg.regua && !shift) return p;
    const L = Math.hypot(p.x - fixo.x, p.y - fixo.y), a = Math.round(Math.atan2(p.y - fixo.y, p.x - fixo.x) / (Math.PI / 12)) * (Math.PI / 12);
    return { x: fixo.x + L * Math.cos(a), y: fixo.y + L * Math.sin(a) };
  };
  const ouvir = (mov, fim) => {
    arrastando++;
    const acaba = (ev) => { arrastando--; window.removeEventListener('pointermove', mov); window.removeEventListener('pointerup', acaba); window.removeEventListener('pointercancel', acaba); fim(ev); };
    window.addEventListener('pointermove', mov); window.addEventListener('pointerup', acaba); window.addEventListener('pointercancel', acaba);
  };
  function medidaSolta(e, p) {
    if (!pg.regua) return;
    let m = selBox.querySelector('.cdn-med-solta'); if (!m) { m = document.createElement('div'); m.className = 'cdn-med cdn-med-solta'; selBox.appendChild(m); }
    m.textContent = linear(e) ? emCm(Math.hypot(e.w, e.h)) + ' cm' : `${emCm(e.w)} × ${emCm(e.h)} cm`; m.style.left = f1(p.x + 14) + 'px'; m.style.top = f1(p.y + 14) + 'px';
  }
  function arrastar(ev, modo) {
    const e = el(selId); if (!e) return;
    const p0 = pt(ev), o = { ...e }, ob = caixaDe(e), W = F().w; let mexeu = false;
    const no = e.t === 'caixa' ? null : svg.querySelector(`[data-id="${e.id}"]`);
    ouvir((m) => {
      const p = pt(m), dx = p.x - p0.x, dy = p.y - p0.y;
      if (!mexeu) { if (Math.hypot(dx, dy) * s < 3) return; mexeu = true; marcar(); }
      if (modo === 'mover') {
        e.x = Math.max(20 - ob.w - (ob.x - o.x), Math.min(W - 20 - (ob.x - o.x), o.x + dx)); e.y = Math.max(-(ob.y - o.y), o.y + dy);
        if (pg.regua) {
          const bx = ob.x + (e.x - o.x), by = ob.y + (e.y - o.y);
          let ny = naRegua(by + ob.h, 'h'); if (ny !== by + ob.h) e.y += ny - (by + ob.h); else e.y += naRegua(by, 'h') - by;
          let nx = naRegua(bx + ob.w, 'v'); if (nx !== bx + ob.w) e.x += nx - (bx + ob.w); else e.x += naRegua(bx, 'v') - bx;
        }
        if (no) no.setAttribute('transform', `translate(${f1(e.x - o.x)} ${f1(e.y - o.y)})`); else divCaixa(e);
      } else {
        if (modo === 'p1') { const q = encaixa({ x: o.x + o.w, y: o.y + o.h }, p, m.shiftKey); e.x = q.x; e.y = q.y; e.w = o.x + o.w - q.x; e.h = o.y + o.h - q.y; }
        else if (modo === 'p2') { const q = encaixa({ x: o.x, y: o.y }, p, m.shiftKey); e.w = q.x - o.x; e.h = q.y - o.y; }
        else if (modo === 'e') e.w = Math.max(60, o.w + dx);
        else if (modo === 'w') { const w = Math.max(60, o.w - dx); e.x = o.x + o.w - w; e.w = w; }
        else {
          const fx = modo.includes('w') ? ob.x + ob.w : ob.x, fy = modo.includes('n') ? ob.y + ob.h : ob.y;
          let w = Math.abs(p.x - fx), h = Math.abs(p.y - fy);
          if ((e.t === 'img' || e.t === 'ico') !== m.shiftKey) { const r = ob.w / (ob.h || 1); if (w / (h || 1) > r) h = w / r; else w = h * r; }
          w = Math.max(8, w); h = Math.max(8, h);
          e.x = p.x < fx ? fx - w : fx; e.y = p.y < fy ? fy - h : fy; e.w = w; e.h = h;
        }
        pintar(e);
      }
      quadro();
    }, () => { if (!mexeu) return; if (no && modo === 'mover') pintar(e); altura(); quadro(); mudou(); });
  }
  function desenhar(ev) {
    const p0 = pt(ev), f = F();
    const presoY = naRegua(p0.y, 'h') !== p0.y, presoX = !presoY && naRegua(p0.x, 'v') !== p0.x;
    p0.y = naRegua(p0.y, 'h'); p0.x = naRegua(p0.x, 'v');
    if (ferr === 'caixa') {
      marcar();
      const e = { id: novoId(), t: 'caixa', x: Math.min(p0.x, f.w - 130), y: p0.y, w: Math.max(120, Math.min(240, f.w - p0.x - 12)), h: 34, cor: '', fundo: '', esp: 3, html: '' };
      els.push(e); pintarTudo(); ferramenta('cursor'); selecionar(e.id, { manterFoco: true });
      setTimeout(() => divCaixa(e).focus(), 0); mudou(); return;
    }
    const mao = CANETAS.has(ferr);
    const e = { id: novoId(), t: mao ? (ferr === 'marca' ? 'marca' : 'traco') : ferr, x: p0.x, y: p0.y, w: 0, h: 0, cor: ferr === 'marca' && estilo.cor === 'auto' ? '#F2B807' : estilo.cor, fundo: estilo.fundo, esp: estilo.esp };
    if (ferr === 'lapis' || ferr === 'pincel') e.p = ferr;
    if (ferr === 'marca') e.mw = largMarca(estilo.esp);
    if (estilo.tr && ferr !== 'marca' && ferr !== 'pincel') e.tr = estilo.tr;
    const bruto = [p0.x, p0.y];
    // pincel: a largura de cada ponto vem da pressão da caneta do tablet ou, sem ela, da velocidade (devagar engrossa)
    const larg = ferr === 'pincel' ? [35] : null; let tAnt = ev.timeStamp, lAnt = 35;
    const g = document.createElementNS(NS, 'g'); svg.appendChild(g);
    const previa = () => { g.innerHTML = mao ? svgDe({ ...e, id: 'previa', pts: bruto, ls: larg, x: 0, y: 0, w: 1000, h: 1000 }) : svgDe({ ...e, id: 'previa' }); };
    ouvir((m) => {
      const p = pt(m);
      if (mao && presoY) p.y = p0.y; else if (mao && presoX) p.x = p0.x;
      if (mao) {
        const n = bruto.length, d = Math.hypot(p.x - bruto[n - 2], p.y - bruto[n - 1]); if (d < 2) return; bruto.push(f1(p.x), f1(p.y));
        if (larg) {
          const dt = Math.max(1, m.timeStamp - tAnt); tAnt = m.timeStamp;
          const alvo = m.pointerType === 'pen' && m.pressure > 0 && m.pressure !== 0.5 ? m.pressure * 100 : Math.max(12, Math.min(100, 100 - ((d * s) / dt) * 55));
          lAnt = lAnt * 0.65 + alvo * 0.35; larg.push(Math.round(lAnt));
        }
      }
      else if (linear(e)) { const q = encaixa(p0, p, m.shiftKey); e.w = q.x - p0.x; e.h = q.y - p0.y; }
      else { let w = p.x - p0.x, h = p.y - p0.y; if (m.shiftKey) { const l = Math.max(Math.abs(w), Math.abs(h)); w = Math.sign(w || 1) * l; h = Math.sign(h || 1) * l; } e.x = Math.min(p0.x, p0.x + w); e.y = Math.min(p0.y, p0.y + h); e.w = Math.abs(w); e.h = Math.abs(h); }
      previa(); if (!mao) medidaSolta(e, p);
    }, () => {
      g.remove(); selBox.querySelector('.cdn-med-solta')?.remove();
      if (mao) {
        if (bruto.length < 4) { bruto.push(bruto[0] + 0.6, bruto[1] + 0.6); larg?.push(60); }
        let passo = 2; while (bruto.length / passo > 3000) passo += 2;
        const P = [], Lg = []; for (let i = 0; i < bruto.length; i += passo) { P.push(bruto[i], bruto[i + 1]); if (larg) Lg.push(larg[i / 2] ?? 60); }
        if (passo > 2) { P.push(bruto[bruto.length - 2], bruto[bruto.length - 1]); if (larg) Lg.push(larg[larg.length - 1]); }
        if (larg) { const u = Lg.length - 1; if (u >= 3) { Lg[0] = Math.round(Lg[0] * 0.4); Lg[1] = Math.round(Lg[1] * 0.7); Lg[u] = Math.round(Lg[u] * 0.4); Lg[u - 1] = Math.round(Lg[u - 1] * 0.7); } e.ls = Lg; }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
        e.x = x0; e.y = y0; e.w = Math.max(1, x1 - x0); e.h = Math.max(1, y1 - y0);
        e.pts = []; for (let i = 0; i < P.length; i += 2) e.pts.push(Math.round(((P[i] - x0) / e.w) * 1000), Math.round(((P[i + 1] - y0) / e.h) * 1000));
      } else if (Math.hypot(e.w, e.h) < 8) { // só um toque: forma de tamanho padrão
        if (linear(e)) { e.w = 120; e.h = 0; } else { e.w = 120; e.h = e.t === 'ret' ? 80 : 120; e.x = p0.x - 60; e.y = p0.y - e.h / 2; }
      }
      marcar(); els.push(e); pintarTudo(); altura();
      if (!mao) { ferramenta('cursor'); selecionar(e.id); }
      mudou();
    });
  }
  // borracha: apaga inteiro o traço feito à mão em que ela encostar (um desfazer devolve tudo o que saiu naquela passada)
  function passarBorracha(ev) {
    const raio = 10 / s + 2; let guardou = false;
    const c = document.createElementNS(NS, 'circle'); c.setAttribute('r', f1(raio)); c.setAttribute('class', 'cdn-borracha'); svg.appendChild(c);
    const encosta = (e, p) => {
      const folga = raio + (e.t === 'marca' ? e.mw || 16 : e.esp || 3) / 2;
      if (p.x < e.x - folga || p.x > e.x + e.w + folga || p.y < e.y - folga || p.y > e.y + e.h + folga) return false;
      let ax = e.x + (e.pts[0] / 1000) * e.w, ay = e.y + (e.pts[1] / 1000) * e.h;
      for (let i = 2; i + 1 < e.pts.length; i += 2) {
        const bx = e.x + (e.pts[i] / 1000) * e.w, by = e.y + (e.pts[i + 1] / 1000) * e.h, vx = bx - ax, vy = by - ay;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * vx + (p.y - ay) * vy) / (vx * vx + vy * vy || 1)));
        if (Math.hypot(p.x - ax - t * vx, p.y - ay - t * vy) <= folga) return true;
        ax = bx; ay = by;
      }
      return false;
    };
    const passa = (m) => {
      const p = pt(m); c.setAttribute('cx', f1(p.x)); c.setAttribute('cy', f1(p.y));
      const fora = els.filter((e) => livre(e) && encosta(e, p)); if (!fora.length) return;
      if (!guardou) { marcar(); guardou = true; }
      els = els.filter((e) => !fora.includes(e)); fora.forEach((e) => svg.querySelector(`[data-id="${e.id}"]`)?.remove()); mudou();
    };
    passa(ev); ouvir(passa, () => { c.remove(); if (guardou) altura(); });
  }
  folha.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0) return;
    const rg = (ev.target.closest ? ev.target : ev.target.parentElement)?.closest('[data-rg]');
    if (rg) { ev.preventDefault(); moverRegua(ev, rg.dataset.rg); return; }
    if (ferr === 'borracha') { ev.preventDefault(); passarBorracha(ev); return; }
    if (ferr !== 'cursor') { ev.preventDefault(); desenhar(ev); return; }
    const t = ev.target.closest ? ev.target : ev.target.parentElement;
    const alca = t?.closest('[data-alca]');
    if (alca) { ev.preventDefault(); arrastar(ev, alca.dataset.alca); return; }
    const g = t?.closest('[data-id]');
    if (g && svg.contains(g)) {
      const id = g.dataset.id, ja = selId === id;
      ev.preventDefault(); selecionar(id);
      if (ev.pointerType !== 'touch' || ja) arrastar(ev, 'mover'); // no toque, o primeiro só seleciona (não arrasta sem querer ao rolar)
      return;
    }
    const cx = t?.closest('.cdn-caixa');
    if (cx) { selecionar(cx.dataset.cx, { manterFoco: true }); return; }
    selecionar(null);
  });

  // ---------- texto ----------
  const editavelDe = (no) => { const x = no && (no.nodeType === 1 ? no : no.parentElement); const ed = x?.closest?.('.cdn-texto,.cdn-caixa'); return ed && raiz.contains(ed) ? ed : null; };
  function estadoTexto() {
    for (const c of ['bold', 'italic', 'underline', 'strikeThrough']) { let on = false; try { on = document.queryCommandState(c); } catch {} $(`[data-cmd="${c}"]`).setAttribute('aria-pressed', on); }
    const no = faixa && (faixa.startContainer.nodeType === 1 ? faixa.startContainer : faixa.startContainer.parentElement);
    if (no && raiz.contains(no)) $('.cdn-tam').textContent = Math.round(parseFloat(getComputedStyle(no).fontSize) || 17);
  }
  const aoSelecao = () => {
    const sl = document.getSelection(); if (!sl || !sl.rangeCount) return;
    const r = sl.getRangeAt(0); if (editavelDe(r.commonAncestorContainer)) { faixa = r.cloneRange(); estadoTexto(); }
  };
  // devolve o editável onde a formatação vai agir, com a seleção de volta (tocar na barra não pode perder o trecho marcado)
  function retomar() {
    const sl = document.getSelection();
    let ed = sl.rangeCount ? editavelDe(sl.getRangeAt(0).commonAncestorContainer) : null;
    if (!ed) {
      ed = faixa && faixa.commonAncestorContainer.isConnected ? editavelDe(faixa.commonAncestorContainer) : null;
      if (ed) { ed.focus({ preventScroll: true }); sl.removeAllRanges(); sl.addRange(faixa); }
      else { ed = texto; ed.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false); sl.removeAllRanges(); sl.addRange(r); }
    } else if (document.activeElement !== ed) ed.focus({ preventScroll: true });
    return ed;
  }
  function cmd(c, v = null, css = false) {
    retomar(); document.execCommand('styleWithCSS', false, css); document.execCommand(c, false, v); aoSelecao(); mudou('t');
  }
  function corTexto(v) {
    const ed = retomar(); document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, v === 'auto' ? '#010203' : v);
    if (v === 'auto') ed.querySelectorAll('[style],font[color]').forEach((x) => {
      if (x.style.color === 'rgb(1, 2, 3)') x.style.color = 'var(--cdn-tinta)';
      if (/^#?010203$/i.test(x.getAttribute('color') || '')) { x.removeAttribute('color'); x.style.color = 'var(--cdn-tinta)'; }
    });
    $('.cdn-a').style.borderBottomColor = v === 'auto' ? '' : v; mudou('t');
  }
  function fonteTexto(v) {
    const ed = retomar(); document.execCommand('styleWithCSS', false, true); document.execCommand('fontName', false, v || 'cdnpadrao');
    if (!v) ed.querySelectorAll('[style],font[face]').forEach((x) => {
      if (/cdnpadrao/.test(x.style.fontFamily)) x.style.fontFamily = 'var(--corpo)';
      if (x.getAttribute('face') === 'cdnpadrao') { x.removeAttribute('face'); x.style.fontFamily = 'var(--corpo)'; }
    });
    mudou('t');
  }
  // tamanho da letra: sobe ou desce um degrau. Na folha pautada, letra grande ocupa duas (ou três) linhas inteiras, para o texto não sair da pauta.
  function tamanho(passo) {
    const ed = retomar(), sl = document.getSelection(), r = sl.getRangeAt(0);
    const no = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const atual = parseFloat(getComputedStyle(no).fontSize) || 17;
    let i = TAMS.reduce((m, t, k) => (Math.abs(t - atual) < Math.abs(TAMS[m] - atual) ? k : m), 0);
    i = Math.max(0, Math.min(TAMS.length - 1, i + passo));
    const px = TAMS[i], lh = ed === texto ? (px >= 44 ? LINHA * 3 : px >= 24 ? LINHA * 2 : LINHA) + 'px' : '';
    const veste = (x) => { x.style.fontSize = px + 'px'; x.style.lineHeight = lh; };
    if (r.collapsed) { // sem trecho marcado: vale para o que for digitado a seguir
      const sp = document.createElement('span'); veste(sp); sp.textContent = '​'; r.insertNode(sp);
      const n = document.createRange(); n.setStart(sp.firstChild, 1); n.collapse(true); sl.removeAllRanges(); sl.addRange(n);
    } else {
      document.execCommand('styleWithCSS', false, false); document.execCommand('fontSize', false, '7');
      ed.querySelectorAll('font[size="7"]').forEach((x) => { x.removeAttribute('size'); veste(x); x.querySelectorAll('[style]').forEach((y) => { y.style.fontSize = ''; y.style.lineHeight = ''; }); });
    }
    $('.cdn-tam').textContent = px; aoSelecao(); mudou('t');
  }
  const colar = (ev) => {
    const cd = ev.clipboardData; if (!cd) return;
    const img = [...(cd.files || [])].find((f) => /^image\//.test(f.type));
    ev.preventDefault();
    if (img) { porImagem(img, img.name || 'imagem colada'); return; }
    const t = cd.getData('text/plain'); if (t) { document.execCommand('insertText', false, t); mudou('t'); }
  };
  texto.addEventListener('input', () => mudou('t'));
  texto.addEventListener('paste', colar);
  caixas.addEventListener('input', () => { sincCaixas(); quadro(); mudou('t'); });
  caixas.addEventListener('paste', colar);
  caixas.addEventListener('focusin', (ev) => { const d = ev.target.closest('.cdn-caixa'); if (d && selId !== d.dataset.cx) selecionar(d.dataset.cx, { manterFoco: true }); });
  caixas.addEventListener('focusout', (ev) => { // caixa vazia e sem borda some sozinha
    const d = ev.target.closest('.cdn-caixa'), e = d && el(d.dataset.cx);
    if (e && !d.textContent.trim() && !e.cor && !e.fundo) setTimeout(() => { if (document.activeElement === d || !el(e.id)) return; els = els.filter((x) => x !== e); if (selId === e.id) selId = null; pintarTudo(); quadro(); props(); mudou(); }, 150);
  });
  texto.addEventListener('focus', () => { const e = el(selId); if (e) selecionar(null); });

  // ---------- ditado por voz ----------
  // Toque em Ditar, fale, toque de novo para parar. O texto entra onde o cursor estava (na folha ou numa caixa de texto).
  // O reconhecedor do navegador entrega só as palavras, sem pontuação. Quando quem monta o caderno passa "pontuar(fala, antes)",
  // o que foi falado espera uma pausa, vai para essa função e entra na folha já com vírgulas, pontos e interrogações.
  // Se ela falhar, demorar ou mexer nas palavras, o texto entra como foi ouvido.
  const Fala = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const btVoz = $('[data-ac="ditar"]'), ouvindo = $('.cdn-ouvindo');
  let rec = null, ditando = false, jaOuviu = false, inicioRec = 0, quedas = 0;
  let saindo = null, tSaida = 0, prov = '', pend = [], tPend = 0, lotes = [], cadeia = Promise.resolve(), falhasPont = 0, pontVolta = 0;
  const PAUSA = 1100, LIMITE_PONT = 6000, LOTE_MAX = 280;
  const DICA_VOZ = pontuar ? 'fale agora. A pontuação entra sozinha (IA do site); diga "nova linha" para pular de linha. Toque em Parar para encerrar.'
    : 'fale agora. Diga "vírgula", "ponto final" ou "nova linha". Toque em Parar para encerrar.';
  const FALADO = [[/\s*\bponto de interroga[cç][aã]o\b/gi, '?'], [/\s*\bponto de exclama[cç][aã]o\b/gi, '!'], [/\s*\bponto e v[ií]rgula\b/gi, ';'], [/\s*\bdois pontos\b/gi, ':'],
    [/\s*\bponto final\b/gi, '.'], [/\s*\bv[ií]rgula\b/gi, ','], [/\s*\b(nova linha|pr[oó]xima linha|novo par[aá]grafo)\b\s*/gi, '\n']];
  const falado = (dito) => { let t = String(dito || '').trim(); for (const [re, por] of FALADO) t = t.replace(re, por); return t; };
  const soLetras = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const semPausa = (t) => String(t).replace(/\s*\|\s*/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').replace(/[ \t]{2,}/g, ' ');
  // o que já está escrito na linha, antes do cursor
  function antesDoCursor() {
    const ed = retomar(), sl = document.getSelection(), r = sl.getRangeAt(0);
    let bloco = r.startContainer; while (bloco && bloco !== ed && bloco.parentNode !== ed) bloco = bloco.parentNode;
    const pre = document.createRange(); pre.selectNodeContents(bloco && bloco !== ed && bloco.nodeType === 1 ? bloco : ed); pre.setEnd(r.startContainer, r.startOffset);
    return pre.toString().replace(/​/g, '');
  }
  function escreverFala(dito, pronto) {
    let t = pronto ? String(dito || '') : falado(dito); if (!t.trim() && !t.includes('\n')) return;
    const antes = antesDoCursor(); // decide o espaço e a letra maiúscula
    if (!antes.trim() || /[.!?]\s*$/.test(antes)) t = t.replace(/^[a-zà-ú]/, (c) => c.toUpperCase());
    t = t.replace(/([.!?]\s+|\n)([a-zà-ú])/g, (m, a, c) => a + c.toUpperCase());
    if (antes && !/\s$/.test(antes) && !/^[,.;:!?\n]/.test(t)) t = ' ' + t;
    t.split('\n').forEach((parte, i) => { if (i) document.execCommand('insertParagraph'); if (parte) document.execCommand('insertText', false, parte); });
    mudou('t');
  }
  function statusVoz() {
    const fila = [...lotes.map((l) => l.bruto), ...pend, prov].join(' ').replace(/\s+/g, ' ').trim();
    if (ditando) { ouvindo.hidden = false; ouvindo.textContent = '🎤 Ouvindo… ' + (fila || DICA_VOZ); }
    else if (saindo || lotes.length || pend.length) { ouvindo.hidden = false; ouvindo.textContent = '✍️ Pontuando… ' + fila; }
    else { ouvindo.hidden = true; ouvindo.textContent = ''; }
  }
  function entregar(l, t) {
    if (l.feito) return; l.feito = true; lotes = lotes.filter((x) => x !== l);
    if (vivo) escreverFala(t, true);
    statusVoz();
  }
  // manda o que está esperando: pela pontuação (em ordem) ou direto, como foi ouvido
  function despachar(direto) {
    clearTimeout(tPend); tPend = 0;
    const partes = pend.splice(0).map(falado).filter((x) => x.trim() || x.includes('\n')); if (!partes.length) return;
    const marcado = partes.join(' | '), l = { bruto: semPausa(marcado), feito: false }; lotes.push(l);
    if (direto || !pontuar || Date.now() < pontVolta) return entregar(l, l.bruto);
    cadeia = cadeia.then(async () => {
      if (l.feito || !vivo) return;
      let t = l.bruto;
      try {
        const r = await Promise.race([pontuar(marcado.replace(/[ \t]*\n[ \t]*/g, ' ¶ '), antesDoCursor().slice(-300)), new Promise((_, rej) => setTimeout(() => rej(new Error('demorou')), LIMITE_PONT))]);
        const dev = semPausa(String(r || '').replace(/\r/g, '').replace(/^\s*FALA:\s*/i, '').replace(/\s*¶\s*/g, '\n')).replace(/^[ \t]+|[ \t]+$/g, '');
        // só vale se as palavras e as quebras de linha forem as mesmas: a função pontua, não reescreve
        if (dev && soLetras(dev) === soLetras(l.bruto) && dev.split('\n').length === l.bruto.split('\n').length) t = dev;
        falhasPont = 0;
      } catch {
        if (++falhasPont >= 2) { falhasPont = 0; pontVolta = Date.now() + 120000; toast('A pontuação automática não respondeu. Por dois minutos o texto entra como foi ouvido.'); }
      }
      entregar(l, t);
    });
  }
  function pararDitado(aviso) {
    const r = rec; ditando = false; rec = null; prov = '';
    btVoz.setAttribute('aria-pressed', 'false'); btVoz.lastElementChild.textContent = 'Ditar';
    clearTimeout(tSaida);
    // o navegador ainda entrega o fim da frase depois do "parar": espera o encerramento dele (ou um instante) antes de fechar o lote
    if (r && vivo) { saindo = r; tSaida = setTimeout(() => { if (saindo === r) { saindo = null; despachar(); statusVoz(); } }, 1500); }
    try { r?.stop(); } catch {}
    if (!r) despachar();
    statusVoz();
    if (aviso) toast(aviso);
  }
  // ao fechar a nota ou sair do site: nada fica esperando; o que foi falado entra na hora, como foi ouvido
  function assentar() {
    if (ditando || rec) pararDitado();
    clearTimeout(tSaida); saindo = null;
    despachar(true); [...lotes].forEach((l) => entregar(l, l.bruto));
    statusVoz();
  }
  function ligarRec() {
    const r = new Fala(); rec = r; inicioRec = Date.now();
    r.lang = 'pt-BR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = !/Android/i.test(navigator.userAgent); // no Android o modo contínuo repete as frases
    r.onstart = () => { jaOuviu = true; };
    r.onresult = (e) => {
      if (rec !== r && saindo !== r) return; quedas = 0; prov = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const x = e.results[i];
        if (!x.isFinal) prov += x[0].transcript;
        else if (pontuar) pend.push(x[0].transcript);
        else escreverFala(x[0].transcript);
      }
      if (saindo === r) prov = '';
      // espera uma pausa de quem fala para mandar pontuar; se a pessoa não para, manda quando junta bastante
      if (pend.length) { clearTimeout(tPend); tPend = 0; if (pend.join(' ').length > LOTE_MAX) despachar(); else tPend = setTimeout(() => despachar(), PAUSA); }
      statusVoz();
    };
    r.onerror = (e) => {
      if (rec !== r) return;
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') pararDitado(jaOuviu ? 'O ditado parou. Toque em Ditar para continuar.' : 'O microfone está bloqueado para este site. Libere nas permissões do navegador e toque em Ditar de novo.');
      else if (e.error === 'audio-capture') pararDitado('Não achei microfone neste aparelho.');
      else if (e.error === 'network') pararDitado('O ditado precisa de internet e não conseguiu conectar.');
    };
    // o navegador encerra sozinho depois de um silêncio: continua ouvindo até tocar no botão de novo
    r.onend = () => {
      if (saindo === r) { saindo = null; clearTimeout(tSaida); despachar(); statusVoz(); return; }
      if (!ditando || rec !== r) return;
      quedas = Date.now() - inicioRec < 500 ? quedas + 1 : 0;
      if (quedas >= 3) return pararDitado('O ditado parou. Toque em Ditar para continuar.');
      try { ligarRec(); } catch { pararDitado('O ditado parou. Toque em Ditar para continuar.'); }
    };
    r.start();
  }
  function ditar() {
    if (ditando) return pararDitado();
    if (!Fala) return toast('Este navegador não tem ditado por voz. Use o Chrome ou o Safari; no celular, o microfone do teclado também serve.');
    retomar(); // o cursor volta para onde estava (ou vai para o fim do texto)
    ditando = true; quedas = 0; jaOuviu = false;
    try { ligarRec(); } catch (er) { return pararDitado('Não deu para ligar o ditado (' + er.message + ').'); }
    btVoz.setAttribute('aria-pressed', 'true'); btVoz.lastElementChild.textContent = 'Parar';
    statusVoz();
    try { pontuar?.aquecer?.(); } catch { /* só adianta a primeira resposta */ }
  }
  const aoEsconder = () => { if (document.visibilityState === 'hidden' && ditando) pararDitado(); };
  document.addEventListener('visibilitychange', aoEsconder);

  // ---------- imagens ----------
  function ondeVejo() { const r = folha.getBoundingClientRect(), b = barra.getBoundingClientRect(); return Math.max(LINHA, Math.round(Math.max(0, b.bottom - r.top) / s / LINHA) * LINHA + LINHA); }
  // linha do texto onde está o cursor (ou a última escrita)
  function linhaDoCursor() {
    let n = faixa && faixa.startContainer.isConnected && texto.contains(faixa.startContainer) ? faixa.startContainer : null;
    while (n && n.parentNode !== texto) n = n.parentNode;
    return n && n.nodeType === 1 ? n : texto.lastElementChild;
  }
  // imagem: entra logo abaixo da linha do cursor, e o texto ganha linhas em branco para não ficar escondido atrás dela
  function abrirEspaco(h) {
    const bloco = linhaDoCursor(); if (!bloco) return ondeVejo();
    const y = Math.ceil((bloco.offsetTop + bloco.offsetHeight) / LINHA) * LINHA, frag = document.createDocumentFragment();
    for (let i = Math.ceil((h + 8) / LINHA); i > 0; i--) { const d = document.createElement('div'); d.innerHTML = '<br>'; frag.appendChild(d); }
    const ultima = frag.lastChild; bloco.after(frag);
    if (ultima) { faixa = document.createRange(); faixa.setStart(ultima, 0); faixa.collapse(true); } // a próxima imagem (ou o texto) continua depois desta
    return y;
  }
  function mostrar(e) {
    const r = folha.getBoundingClientRect(), topo = r.top + e.y * s, teto = barra.getBoundingClientRect().bottom + 12;
    if (topo < teto || topo + Math.min(e.h * s, 200) > window.innerHeight) window.scrollBy({ top: topo - teto - 20, behavior: 'smooth' });
  }
  function porNaFolha(e, w, h, largMax) {
    const f = F(), k = Math.min(1, largMax / w, 520 / h), ww = Math.round(w * k), hh = Math.round(h * k), icone = e.t === 'ico', bloco = icone ? linhaDoCursor() : null;
    marcar();
    Object.assign(e, { id: novoId(), x: icone ? f.w - f.mr - ww - 8 : f.ml, y: icone ? (bloco ? bloco.offsetTop : ondeVejo()) : abrirEspaco(hh), w: ww, h: hh, cor: e.cor || 'auto', fundo: '', esp: 3 });
    els.push(e); pintarTudo(); ferramenta('cursor'); selecionar(e.id); altura(); mostrar(e); mudou();
  }
  async function porImagem(arq, nome, fonte = '') {
    if (!imagens) return toast('Imagem indisponível aqui.');
    try {
      toast('Preparando a imagem…');
      const g = await imagens.guardar(arq, nome); if (!vivo) return;
      if (g.url) urls.set(g.id, g.url);
      const f = F(); porNaFolha({ t: 'img', arq: g.id, ...(fonte ? { fonte } : {}) }, g.w, g.h, (f.w - f.ml - f.mr) * (pg.folha === 'cel' ? 1 : 0.6));
      toast('Imagem na folha. Arraste para o lugar e use os cantos para mudar o tamanho.');
    } catch (er) { toast('Não deu para colocar a imagem (' + (er.code || er.message) + ').'); }
  }
  function buscar() {
    let fonte = 'ico', vez = 0, achados = [];
    const m = document.createElement('div'); m.className = 'cdn-modal';
    m.innerHTML = `<div class="cdn-modal-cx" role="dialog" aria-label="Buscar imagem na internet">
      <div class="cdn-modal-cab"><b>Buscar imagem na internet</b><button type="button" class="mini" data-x>Fechar</button></div>
      <div class="cdn-fontes"><button type="button" class="cdn-guia" data-f="ico" aria-pressed="true">Ícones e figurinhas</button><button type="button" class="cdn-guia" data-f="wiki" aria-pressed="false">Fotos e ilustrações</button></div>
      <form class="cdn-busca"><input type="search" maxlength="60" autocomplete="off" aria-label="O que procurar"><button class="pri" type="submit">Buscar</button></form>
      <p class="sub cdn-aviso"></p><div class="cdn-grade" aria-live="polite"></div></div>`;
    const q = (x) => m.querySelector(x), grade = q('.cdn-grade'), campo = q('input'), aviso = q('.cdn-aviso');
    const dica = () => { aviso.textContent = fonte === 'ico' ? 'Ícones livres do Iconify. Procure em inglês: helicopter, arrow, warning, engine, wind, cloud, fuel, compass.' : 'Fotos e desenhos livres do Wikimedia Commons (pode procurar em português). A fonte e a licença ficam guardadas na imagem.'; campo.placeholder = fonte === 'ico' ? 'ex.: helicopter' : 'ex.: rotor de helicóptero'; };
    const fechar = () => m.remove();
    const procurar = async () => {
      const termo = campo.value.trim(); if (!termo) return; const minha = ++vez;
      grade.innerHTML = '<p class="sub">Procurando…</p>';
      try {
        if (fonte === 'ico') {
          const j = await (await fetch('https://api.iconify.design/search?limit=96&query=' + encodeURIComponent(termo))).json(); if (minha !== vez) return;
          achados = (j.icons || []).filter((n) => /^[a-z0-9-]+:[a-z0-9-]+$/.test(n));
          grade.innerHTML = achados.map((n, i) => `<button type="button" class="cdn-achado cdn-achado-ico" data-i="${i}" title="${esc(n)}"><img src="https://api.iconify.design/${n.replace(':', '/')}.svg?height=44" alt="${esc(n.split(':')[1])}" loading="lazy"></button>`).join('') || '<p class="sub">Nada encontrado. Tente outra palavra, em inglês.</p>';
        } else {
          const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=30&prop=imageinfo&iiprop=url%7Csize%7Cextmetadata%7Cmime&iiurlwidth=330&iiextmetadatafilter=LicenseShortName%7CArtist&gsrsearch=' + encodeURIComponent(termo + ' filetype:bitmap|drawing');
          const j = await (await fetch(u)).json(); if (minha !== vez) return;
          achados = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).map((p) => ({ titulo: String(p.title || '').replace(/^File:/, ''), ...(p.imageinfo?.[0] || {}) })).filter((p) => /^https:\/\/[a-z.]+\.wikimedia\.org\//.test(p.thumburl || ''));
          grade.innerHTML = achados.map((p, i) => `<button type="button" class="cdn-achado" data-i="${i}" title="${esc(p.titulo)}"><img src="${esc(p.thumburl)}" alt="${esc(p.titulo)}" loading="lazy"><span>${esc(p.extmetadata?.LicenseShortName?.value || '')}</span></button>`).join('') || '<p class="sub">Nada encontrado. Tente outra palavra.</p>';
        }
      } catch { if (minha === vez) grade.innerHTML = '<p class="sub">Não deu para buscar agora. Confira a internet e tente de novo.</p>'; }
    };
    const escolher = async (i) => {
      const a = achados[i]; if (a == null) return;
      grade.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      try {
        if (fonte === 'ico') {
          const [pre, nome] = a.split(':');
          const j = await (await fetch(`https://api.iconify.design/${pre}.json?icons=${nome}`)).json();
          const d = j.icons?.[nome] || j.icons?.[j.aliases?.[nome]?.parent]; if (!d?.body) throw new Error('ícone vazio');
          if (d.body.length > 30000) throw new Error('ícone complexo demais');
          const w = d.width || j.width || 16, h = d.height || j.height || 16;
          fechar(); porNaFolha({ t: 'ico', corpo: d.body, vb: `${d.left || 0} ${d.top || 0} ${w} ${h}`, cor: estilo.cor, fonte: 'Iconify, ' + a }, (w / h) * 72, 72, 400);
        } else {
          const svgOuGrande = a.mime === 'image/svg+xml' || a.width > 960, web = /^image\/(jpeg|png|gif|webp)$/.test(a.mime || '');
          const grande = svgOuGrande ? a.thumburl.replace(/330px-(?!.*330px-)/, '960px-') : web ? a.url : a.thumburl;
          toast('Baixando a imagem…');
          let r = await fetch(grande); if (!r.ok) r = await fetch(a.thumburl); if (!r.ok) throw new Error('download ' + r.status);
          const autor = semTags(a.extmetadata?.Artist?.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
          fechar(); await porImagem(await r.blob(), a.titulo, ['Wikimedia Commons', autor, a.extmetadata?.LicenseShortName?.value, a.descriptionurl].filter(Boolean).join(' · ').slice(0, 300));
        }
      } catch (er) { toast('Não deu para trazer essa imagem (' + er.message + ').'); grade.querySelectorAll('button').forEach((b) => { b.disabled = false; }); }
    };
    m.addEventListener('click', (ev) => {
      if (ev.target === m || ev.target.closest('[data-x]')) return fechar();
      const f = ev.target.closest('[data-f]'); if (f) { fonte = f.dataset.f; m.querySelectorAll('[data-f]').forEach((b) => b.setAttribute('aria-pressed', b === f)); dica(); grade.innerHTML = ''; achados = []; if (campo.value.trim()) procurar(); return; }
      const b = ev.target.closest('[data-i]'); if (b) escolher(+b.dataset.i);
    });
    q('form').addEventListener('submit', (ev) => { ev.preventDefault(); procurar(); });
    dica(); document.body.appendChild(m); campo.focus();
  }

  // ---------- figuras prontas do tema (quem monta o caderno passa a lista): janela com busca pelo nome ----------
  const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let janelaFig = null;
  function abrirFiguras() {
    fecharMenu(); janelaFig?.remove();
    const m = document.createElement('div'); m.className = 'cdn-modal cdn-figuras'; janelaFig = m;
    m.innerHTML = `<div class="cdn-modal-cx" role="dialog" aria-label="Figuras prontas">
      <div class="cdn-modal-cab"><b>Figuras prontas</b><button type="button" class="mini" data-x>Fechar</button></div>
      <div class="cdn-busca"><input type="search" maxlength="40" autocomplete="off" placeholder="Procure pelo nome: mosquetão, capacete, corda…" aria-label="Procurar figura pelo nome"></div>
      <div class="cdn-grade cdn-grade-fig" aria-live="polite"></div></div>`;
    const grade = m.querySelector('.cdn-grade'), campo = m.querySelector('input'), cor = tinta();
    const quadroDe = (f) => (/^[\d.\s-]{3,60}$/.test(f.vb || '') ? f.vb : '0 0 48 48');
    const cartao = (f) => `<button type="button" class="cdn-bt cdn-fig" data-i="${figuras.indexOf(f)}" title="${esc(f.nome)}"><img alt="" loading="lazy" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="${NS}" viewBox="${quadroDe(f)}" style="color:${cor}">${f.corpo}</svg>`)}"><span>${esc(f.nome)}</span></button>`;
    const mostra = () => {
      const termos = semAcento(campo.value).split(/\s+/).filter(Boolean);
      const acha = figuras.filter((f) => { const onde = semAcento(`${f.nome} ${f.busca || ''} ${f.grupo || ''}`); return termos.every((t) => onde.includes(t)); });
      if (!acha.length) { grade.innerHTML = '<p class="sub">Nenhuma figura com esse nome. Tente outra palavra, ou use Buscar para procurar na internet.</p>'; return; }
      const grupos = termos.length ? [null] : [...new Set(acha.map((f) => f.grupo || ''))];
      grade.innerHTML = grupos.map((g) => (g ? `<p class="cdn-fig-grupo">${esc(g)}</p>` : '') + acha.filter((f) => g === null || (f.grupo || '') === g).map(cartao).join('')).join('');
    };
    const fechar = () => { m.remove(); if (janelaFig === m) janelaFig = null; };
    m.addEventListener('click', (ev) => {
      if (ev.target === m || ev.target.closest('[data-x]')) return fechar();
      const b = ev.target.closest('[data-i]'), f = b && figuras[+b.dataset.i]; if (!f) return;
      const vb = quadroDe(f), [, , w, h] = vb.trim().split(/\s+/).map(Number), alt = Math.max(10, Math.min(400, +f.alt || 84));
      fechar(); porNaFolha({ t: 'ico', corpo: String(f.corpo), vb, cor: estilo.cor }, ((w || 48) / (h || 48)) * alt, alt, 600);
    });
    campo.addEventListener('input', mostra);
    m.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fechar(); });
    document.body.appendChild(m); mostra(); if (window.innerWidth >= 700) campo.focus();
  }

  // ---------- barra ----------
  function guia(k) {
    aba = k; $$('[data-guia]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.guia === k));
    $('[data-fila="texto"]').hidden = k !== 'texto'; $('[data-fila="desenho"]').hidden = k !== 'desenho'; $('[data-fila="pagina"]').hidden = k !== 'pagina';
    if (k !== 'desenho' && ferr !== 'cursor') ferramenta('cursor');
    fecharMenu(); props();
  }
  function ferramenta(k) {
    ferr = k; raiz.dataset.ferr = k; $$('[data-ferr]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ferr === k));
    const d = $('.cdn-dica'); d.hidden = k === 'cursor';
    d.textContent = k === 'caixa' ? 'Toque na folha onde a caixa de texto deve ficar.' : k === 'borracha' ? 'Passe a borracha por cima de um traço feito à mão para apagar. Formas, figuras e imagens: selecione e use a lixeira.' : CANETAS.has(k) ? 'Desenhe na folha com o dedo, a caneta ou o mouse. Para voltar a escrever e a rolar a página, toque na seta (primeiro botão).' : 'Arraste na folha para desenhar; um toque põe a forma no tamanho padrão. Segure Shift para manter a proporção.';
    if (k !== 'cursor') { selecionar(null); const a = document.activeElement; if (a && raiz.contains(a) && a.isContentEditable) a.blur(); }
    props();
  }
  function fecharMenu() { if (!menu) return; menu.remove(); menu = null; document.removeEventListener('pointerdown', foraDoMenu, true); }
  const foraDoMenu = (ev) => { if (menu && !menu.contains(ev.target) && !ev.target.closest?.('[data-menu]')) fecharMenu(); };
  function abrirMenu(b, itens, classe = '') {
    const era = menu && menu.dataset.de === b.dataset.menu; fecharMenu(); if (era) return;
    const m = document.createElement('div'); m.className = 'cdn-menu ' + classe; m.dataset.de = b.dataset.menu; m.setAttribute('role', 'menu');
    m.innerHTML = itens.map((it, i) => `<button type="button" role="menuitem" class="${it.classe || 'cdn-bt'}" data-i="${i}" title="${esc(it.rot || '')}" aria-label="${esc(it.rot || '')}" style="${esc(it.estilo || '')}">${it.html ?? ''}</button>`).join('');
    raiz.appendChild(m);
    const rb = b.getBoundingClientRect(), rr = raiz.getBoundingClientRect();
    m.style.top = rb.bottom - rr.top + 4 + 'px'; m.style.left = Math.max(0, Math.min(rb.left - rr.left, rr.width - m.offsetWidth - 2)) + 'px';
    const segura = (ev) => ev.preventDefault(); m.addEventListener('pointerdown', segura); m.addEventListener('mousedown', segura);
    m.addEventListener('click', (ev) => { const x = ev.target.closest('[data-i]'); if (!x) return; const it = itens[+x.dataset.i]; fecharMenu(); it.faz(); });
    menu = m; document.addEventListener('pointerdown', foraDoMenu, true);
  }
  const amostra = ([v, n], faz) => ({ classe: 'cdn-cor' + (v === 'auto' ? ' cdn-cor-auto' : !v ? ' cdn-cor-sem' : ''), estilo: v && v !== 'auto' ? `background:${v}` : '', rot: n, faz: () => faz(v) });
  const MENUS = {
    fonte: (b) => abrirMenu(b, FONTES.map(([v, n]) => ({ html: esc(n), rot: n, estilo: v ? `font-family:${v}` : '', faz: () => fonteTexto(v) })), 'cdn-menu-lista'),
    cor: (b) => abrirMenu(b, CORES.map((c) => amostra(c, corTexto))),
    marca: (b) => abrirMenu(b, [...CLARAS, ['', 'Tirar a marca']].map((c) => amostra(c, (v) => cmd('hiliteColor', v || 'transparent', true)))),
    alinhar: (b) => abrirMenu(b, [['justifyLeft', 'Esquerda'], ['justifyCenter', 'Centro'], ['justifyRight', 'Direita']].map(([c, n]) => ({ html: n, rot: 'Alinhar: ' + n, faz: () => cmd(c) })), 'cdn-menu-lista'),
    linha: (b) => abrirMenu(b, [['', 'Sem linha'], ...CORES].map((c) => amostra(c, (v) => aplicar('cor', v)))),
    fundo: (b) => abrirMenu(b, [['', 'Sem fundo (vazada)'], ...CLARAS, ...CORES].map((c) => amostra(c, (v) => aplicar('fundo', v)))),
    traco: (b) => abrirMenu(b, TRACOS.map(([v, n]) => ({ html: `<svg class="cdn-tr-am" viewBox="0 0 40 8" aria-hidden="true"><path d="M2 4h36" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"${v === 'trac' ? ' stroke-dasharray="7 5"' : v === 'pont' ? ' stroke-dasharray="0.1 5.500"' : v === 'corda' ? ' stroke-width="6"' : ''}/>${v === 'corda' ? '<path d="M4 4h32" fill="none" stroke="var(--painel)" stroke-width="2.200" stroke-linecap="round" stroke-dasharray="3.500 5.400"/>' : ''}</svg> ${n}`, rot: n, faz: () => aplicar('tr', v) })), 'cdn-menu-lista'),
    figuras: () => abrirFiguras(),
    esp: (b) => abrirMenu(b, ESPESSURAS.map(([v, n]) => ({ html: `<span class="cdn-esp-am" style="height:${v}px"></span> ${n}`, rot: n, faz: () => aplicar('esp', v) })), 'cdn-menu-lista'),
  };
  const ACOES = {
    desfazer, refazer, menor: () => tamanho(-1), maior: () => tamanho(1), buscar, duplicar, apagar: apagarSel, frente: () => ordem(true), tras: () => ordem(false), imprimir,
    regua: () => {
      pg.regua = !pg.regua;
      if (pg.regua) { // se a régua horizontal ficou fora da tela, ela volta para o alto do que está à vista
        const r = folha.getBoundingClientRect(), topo = Math.max(0, barra.getBoundingClientRect().bottom - r.top) / s, baixo = (window.innerHeight - r.top) / s;
        if (pg.rh < topo || pg.rh > baixo - RG) pg.rh = Math.ceil(topo / LINHA) * LINHA;
        toast('Régua ligada: arraste a horizontal para cima ou para baixo e a vertical para os lados. Para tirar, toque em Régua de novo.');
      }
      pagina(); quadro(); mudou(ultimo);
    },
    ditar,
    zmenos: () => { zoom = Math.max(0.3, Math.round((s - 0.1) * 10) / 10); escala(); }, zmais: () => { zoom = Math.min(2.5, Math.round((s + 0.1) * 10) / 10); escala(); }, zauto: () => { zoom = 'auto'; escala(); },
  };
  const segura = (ev) => { if (ev.target.closest('button')) ev.preventDefault(); }; // tocar num botão não tira o cursor do texto
  barra.addEventListener('pointerdown', segura); barra.addEventListener('mousedown', segura);
  barra.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.guia) return guia(d.guia);
    if (d.menu) return MENUS[d.menu](b);
    fecharMenu();
    if (d.cmd) return cmd(d.cmd);
    if (d.ferr) return ferramenta(d.ferr);
    if (d.cor !== undefined) return aplicar('cor', d.cor);
    if (d.fundo) { pg.fundo = d.fundo; pagina(); return mudou(); }
    if (d.folha) { pg.folha = d.folha; zoom = 'auto'; pagina(); quadro(); return mudou(); }
    if (d.ac) return ACOES[d.ac]?.();
  });
  $('[data-arq]').addEventListener('change', (ev) => { const f = ev.target.files[0]; ev.target.value = ''; if (f) porImagem(f, f.name); });
  $('[data-mais]').addEventListener('click', () => { pg.alt = Math.min(ALT_MAX, folha.offsetHeight + 600); altura(); mudou(); });

  const aoTecla = (k) => {
    if (!raiz.isConnected || document.querySelector('.cdn-modal')) return;
    const a = document.activeElement, campo = a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
    if (k.key === 'Escape') { if (menu) fecharMenu(); else if (ferr !== 'cursor') ferramenta('cursor'); else if (selId) selecionar(null); return; }
    if (campo) { if (k.key === 'Tab' && !k.shiftKey && editavelDe(a)) { k.preventDefault(); document.execCommand('insertText', false, '\t'); } return; }
    const e = el(selId); if (!e) return;
    const z = (k.metaKey || k.ctrlKey) && k.key.toLowerCase();
    if (k.key === 'Delete' || k.key === 'Backspace') { k.preventDefault(); apagarSel(); }
    else if (z === 'z') { k.preventDefault(); k.shiftKey ? refazer() : desfazer(); }
    else if (z === 'd') { k.preventDefault(); duplicar(); }
    else if (k.key.startsWith('Arrow')) { k.preventDefault(); marcar(); const d = k.shiftKey ? 10 : 1; e.x += k.key === 'ArrowLeft' ? -d : k.key === 'ArrowRight' ? d : 0; e.y += k.key === 'ArrowUp' ? -d : k.key === 'ArrowDown' ? d : 0; pintar(e); quadro(); mudou(); }
  };
  document.addEventListener('keydown', aoTecla);
  document.addEventListener('selectionchange', aoSelecao);
  const aoRolar = () => fecharMenu(); window.addEventListener('scroll', aoRolar, { passive: true });

  // ---------- imprimir ----------
  function imprimir() {
    selecionar(null); sincCaixas(); tintaFixa = '#111111'; pintarTudo();
    const cx = document.createElement('div'); cx.className = 'cdn cdn-impressao';
    const c = folha.cloneNode(true); c.style.transform = 'none'; c.querySelector('.cdn-sel')?.remove(); c.querySelector('.cdn-reguas')?.remove();
    c.querySelectorAll('[contenteditable]').forEach((x) => x.removeAttribute('contenteditable'));
    cx.appendChild(c); tintaFixa = ''; pintarTudo();
    const st = document.createElement('style'); st.textContent = `@page{size:A4;margin:${pg.folha === 'cel' ? '15mm' : '0'}}`;
    document.head.appendChild(st); document.body.appendChild(cx); document.body.classList.add('cdn-imprimindo');
    const fim = () => { cx.remove(); st.remove(); document.body.classList.remove('cdn-imprimindo'); window.removeEventListener('afterprint', fim); };
    window.addEventListener('afterprint', fim); setTimeout(() => window.print(), 60);
  }

  // ---------- arranque ----------
  try { document.execCommand('defaultParagraphSeparator', false, 'div'); } catch {}
  raiz.dataset.ferr = 'cursor';
  pintarTudo(); pagina(); props(); raiz.classList.toggle('cdn-vazio', !texto.textContent.trim() && !els.length);

  return {
    el: raiz,
    focar() { texto.focus(); },
    sujo: () => sujo,
    ocupado: () => arrastando > 0, // no meio de um arrasto: a aba não deve ser redesenhada
    // o que vai para o banco
    dados() {
      sincCaixas();
      const cxs = els.filter((e) => e.t === 'caixa');
      const h = texto.textContent.replace(/​/g, '').trim() ? limparHtml(texto.innerHTML) : '';
      const plano = [texto.innerText || texto.textContent || '', ...cxs.map((e) => semTags(e.html))].join('\n').replace(/​/g, '').replace(/\n{3,}/g, '\n\n').trim();
      const cam = JSON.stringify(els.map((e) => (e.t === 'caixa' ? { ...e, html: limparHtml(e.html), h: caixaDe(e).h } : e)), (k, v) => (typeof v === 'number' ? f1(v) : v));
      return { html: h, camada: els.length ? cam : '', pag: JSON.stringify(pg), texto: plano.slice(0, 60000) };
    },
    // imagens tiradas da folha nesta sessão e que não voltaram (o dono da nota apaga do banco ao fechar)
    imagensSoltas: () => [...removidas].filter((id) => !els.some((e) => e.arq === id)),
    // antes de gravar pela última vez: o ditado para e o que ainda esperava a pontuação entra na folha
    assentar,
    // para enviar em PDF ou Word (exportar.js): espera as imagens da folha e entrega a folha viva, já pintada, para ser medida e copiada
    async retrato() {
      const faltam = [...new Set(els.filter((e) => e.t === 'img').map((e) => e.arq))].filter((id) => !urls.has(id));
      if (imagens) await Promise.all(faltam.map((id) => imagens.url(id).then((u) => { urls.set(id, u); }, () => {})));
      selecionar(null); sincCaixas(); pintarTudo(); altura();
      return { folha, texto, svg, caixas, f: { ...F() }, tipo: pg.folha, fundo: pg.fundo, baixo: els.reduce((m, e) => Math.max(m, caixaDe(e).y + caixaDe(e).h), 0) };
    },
    destruir() {
      assentar(); vivo = false; fecharMenu(); janelaFig?.remove(); clearTimeout(tPend); clearTimeout(tSaida); ro?.disconnect(); cancelAnimationFrame(quadroRo);
      document.removeEventListener('visibilitychange', aoEsconder);
      document.removeEventListener('keydown', aoTecla); document.removeEventListener('selectionchange', aoSelecao); window.removeEventListener('scroll', aoRolar);
      raiz.remove();
    },
    _teste: { els: () => els, pg, selecionar, aplicar, ferramenta, tamanho, cmd, corTexto, fonteTexto, guia, desfazer, refazer, apagarSel, duplicar },
  };
}
