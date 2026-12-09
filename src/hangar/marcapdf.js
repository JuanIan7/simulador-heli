// Marcações no PDF (09/12/2026): caneta, marca-texto (à mão ou sobre o trecho selecionado), texto e borracha,
// numa camada por cima de cada página do leitor (leitorpdf.js).
// Cada página guarda a sua lista em JSON. As medidas são em unidades em que a largura da página vale 1000,
// para a marcação ficar no mesmo lugar em qualquer tamanho de tela.
// Quem usa decide onde gravar (aoMudar): o PDF pessoal grava direto; o material da turma vira antes uma cópia em Meus materiais.
//   { t: 'c', cor, e, pts }   traço de caneta        { t: 'm', cor, e, pts }   marca-texto à mão
//   { t: 'r', cor, rs }       marca-texto no texto    { t: 'x', cor, x, y, w, tam, tx }   texto escrito na página
const NS = 'http://www.w3.org/2000/svg';
const CANETA = [['#111111', 'Preto'], ['#D32F2F', 'Vermelho'], ['#1A73E8', 'Azul'], ['#1E8E3E', 'Verde'], ['#E8600A', 'Laranja']];
const MARCA = [['#FFE600', 'Amarelo'], ['#7CF05A', 'Verde'], ['#FF8AC8', 'Rosa'], ['#6FD3FF', 'Azul'], ['#FFB347', 'Laranja']];
const ESP = { c: [[2, 'Fina'], [3.5, 'Média'], [6, 'Grossa']], m: [[14, 'Fina'], [22, 'Média'], [32, 'Grossa']], x: [[16, 'Letra pequena'], [22, 'Letra média'], [30, 'Letra grande']] };
const NOME = { ler: 'Ler e selecionar', c: 'Caneta', m: 'Marca-texto', x: 'Texto', b: 'Borracha' };
const f1 = (n) => Math.round(n * 10) / 10;
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX_JSON = 290000; // o banco aceita até 300 mil caracteres por página

// lê só o que conhece (o JSON vem do banco)
export function lerMarcas(json) {
  let l; try { l = JSON.parse(json || '[]'); } catch { return []; }
  if (!Array.isArray(l)) return [];
  const cor = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#111111');
  const num = (v) => (Number.isFinite(+v) ? Math.max(-3000, Math.min(5000, Math.round(+v * 10) / 10)) : 0);
  return l.map((e) => {
    if (!e || typeof e !== 'object') return null;
    if (e.t === 'c' || e.t === 'm') return { t: e.t, cor: cor(e.cor), e: Math.max(0.5, Math.min(60, +e.e || 3)), pts: Array.isArray(e.pts) ? e.pts.slice(0, 6000).map(num) : [] };
    if (e.t === 'r') return { t: 'r', cor: cor(e.cor), rs: Array.isArray(e.rs) ? e.rs.slice(0, 400).filter(Array.isArray).map((r) => r.slice(0, 4).map(num)) : [] };
    if (e.t === 'x') return { t: 'x', cor: cor(e.cor), x: num(e.x), y: num(e.y), w: Math.max(40, Math.min(1000, num(e.w) || 320)), tam: Math.max(8, Math.min(60, +e.tam || 22)), tx: String(e.tx || '').slice(0, 4000) };
    return null;
  }).filter((e) => e && ((e.t !== 'c' && e.t !== 'm') || e.pts.length >= 4) && (e.t !== 'r' || e.rs.length));
}

function caminho(p) {
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i + 3 < p.length; i += 2) d += `Q${p[i]} ${p[i + 1]} ${f1((p[i] + p[i + 2]) / 2)} ${f1((p[i + 1] + p[i + 3]) / 2)}`;
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
}
function svgDe(e, i) {
  const g = `<g data-i="${i}">`;
  if (e.t === 'r') return g + e.rs.map(([x, y, w, h]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" fill="${e.cor}" opacity="0.6"/>`).join('') + '</g>';
  const d = caminho(e.pts);
  if (e.t === 'm') return g + `<path d="${d}" fill="none" stroke="${e.cor}" stroke-width="${e.e}" stroke-linecap="round" stroke-linejoin="round" opacity="0.6"/></g>`;
  return g + `<path d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(16, e.e + 12)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${e.cor}" stroke-width="${e.e}" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

// caixa: o elemento que rola (o do leitor); folhas: as páginas do leitor (.lp-folha), na ordem;
// onde: o elemento em que a barra de ferramentas entra (no topo); inicial: Map(página → JSON);
// aoMudar(página, json): chamado a cada mudança (quem usa grava); aviso: frase curta embaixo da barra.
export function criarMarcas({ caixa, folhas, onde, inicial = new Map(), aoMudar = () => {}, aviso = '' }) {
  const pags = new Map(); // n → { lista, svg, txts }
  let modo = 'ler', vivo = true, soCaneta = false, ultimaSel = null, ultimaSelEm = 0;
  const cor = { c: CANETA[0][0], m: MARCA[0][0], x: CANETA[1][0] }, esp = { c: ESP.c[1][0], m: ESP.m[1][0], x: ESP.x[1][0] };
  const hist = []; // { n, antes }

  // ---------- barra ----------
  const barra = document.createElement('div'); barra.className = 'mp-barra';
  const bt = (k, ico) => `<button type="button" class="mp-bt" data-mp="${k}" aria-pressed="${k === 'ler'}" title="${esc(NOME[k])}" aria-label="${esc(NOME[k])}">${ico}<span class="mp-rot">${esc(NOME[k].split(' ')[0])}</span></button>`;
  barra.innerHTML = `<div class="mp-linha" role="toolbar" aria-label="Marcar no PDF">
      ${bt('ler', '📖')}${bt('c', '✏️')}${bt('m', '🖍️')}${bt('x', '🔤')}${bt('b', '🧽')}
      <button type="button" class="mp-bt" data-mp="desfazer" title="Desfazer" aria-label="Desfazer" disabled>↶</button></div>
    <div class="mp-opcoes" hidden></div>
    <p class="mp-aviso" role="status" aria-live="polite"></p>`;
  onde.prepend(barra); onde.classList.add('mp-com');
  const opcoes = barra.querySelector('.mp-opcoes'), avisoEl = barra.querySelector('.mp-aviso'), btDesf = barra.querySelector('[data-mp="desfazer"]');
  const dica = { ler: 'Para marcar um trecho: selecione o texto e toque em 🖍️ Marca-texto.', c: 'Escreva ou desenhe com o dedo, o mouse ou a caneta.', m: 'Passe sobre a linha; traço quase reto fica reto sozinho.', x: 'Toque na página onde quer escrever.', b: 'Passe sobre o que quer apagar.' };
  let avisoBase = aviso;
  const mostrarAviso = (t = '') => { avisoEl.textContent = [avisoBase, t || dica[modo] || ''].filter(Boolean).join(' '); };
  function desenharOpcoes() {
    if (!['c', 'm', 'x'].includes(modo)) { opcoes.hidden = true; return; }
    const cores = modo === 'm' ? MARCA : CANETA;
    opcoes.innerHTML = cores.map(([v, n]) => `<button type="button" class="mp-cor" data-mpcor="${v}" style="--c:${v}" aria-pressed="${cor[modo] === v}" title="${n}" aria-label="${n}"></button>`).join('')
      + '<span class="mp-sep"></span>' + ESP[modo].map(([v, n], j) => `<button type="button" class="mp-esp" data-mpesp="${v}" aria-pressed="${esp[modo] === v}" title="${n}" aria-label="${n}"><i style="--t:${modo === 'x' ? 8 + j * 4 : 3 + j * 4}px"></i></button>`).join('');
    opcoes.hidden = false;
  }
  function ferramenta(k) {
    modo = k; caixa.dataset.mp = k;
    barra.querySelectorAll('[data-mp]').forEach((b) => b.dataset.mp !== 'desfazer' && b.setAttribute('aria-pressed', String(b.dataset.mp === k)));
    if (k !== 'x') document.activeElement?.closest?.('.mp-tx')?.blur();
    desenharOpcoes(); mostrarAviso();
  }
  // tocar num botão não tira a seleção do texto (no computador)
  barra.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button')) ev.preventDefault(); });
  barra.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.mpcor) { cor[modo] = b.dataset.mpcor; return desenharOpcoes(); }
    if (b.dataset.mpesp) { esp[modo] = +b.dataset.mpesp; return desenharOpcoes(); }
    const k = b.dataset.mp;
    if (k === 'desfazer') return desfazer();
    if (k === 'm' && marcarSelecao()) return;
    ferramenta(k);
  });

  // ---------- páginas ----------
  const nDe = (f) => +f.dataset.n;
  const prop = (f) => +f.dataset.prop || (f.clientHeight && f.clientWidth ? f.clientHeight / f.clientWidth : 1.414);
  function pag(n) {
    let p = pags.get(n); if (p) return p;
    const f = folhas[n - 1];
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'mp-svg'); svg.setAttribute('preserveAspectRatio', 'none');
    const txts = document.createElement('div'); txts.className = 'mp-txts';
    f.append(svg, txts);
    p = { lista: lerMarcas(inicial.get(n)), svg, txts, f }; pags.set(n, p);
    ajustar(n); pintar(n);
    return p;
  }
  function ajustar(n) { const p = pags.get(n); if (p) p.svg.setAttribute('viewBox', `0 0 1000 ${f1(1000 * prop(p.f))}`); }
  folhas.forEach((f) => f.addEventListener('lp-tamanho', () => { ajustar(nDe(f)); pintar(nDe(f)); }));
  // toda página ganha a camada logo (sem ela, no celular o dedo rolaria a página em vez de desenhar)
  folhas.forEach((f) => pag(nDe(f)));
  function pintar(n) {
    const p = pags.get(n); if (!p) return;
    p.svg.innerHTML = p.lista.map((e, i) => (e.t === 'x' ? '' : svgDe(e, i))).join('');
    const H = 1000 * prop(p.f), foco = document.activeElement?.closest?.('.mp-tx');
    const vivas = new Set();
    p.lista.forEach((e, i) => {
      if (e.t !== 'x') return;
      let d = e.el;
      if (!d || !p.txts.contains(d)) { d = criarTx(n, e); e.el = d; }
      d.dataset.i = i; vivas.add(d);
      d.style.left = e.x / 10 + '%'; d.style.top = (e.y / H) * 100 + '%'; d.style.width = e.w / 10 + '%';
      d.style.fontSize = `calc(${e.tam} * 0.1cqw)`; d.style.color = e.cor;
      if (d !== foco && d.innerText !== e.tx) d.innerText = e.tx;
    });
    [...p.txts.children].forEach((d) => { if (!vivas.has(d)) d.remove(); });
  }
  const json = (lista) => JSON.stringify(lista.filter((e) => !(e.novo && !e.tx)).map(({ el, novo, ...e }) => e)); // caixa nova ainda vazia não conta
  function guardar(n) { const p = pag(n); hist.push({ n, antes: json(p.lista) }); if (hist.length > 80) hist.shift(); btDesf.disabled = false; }
  function mudou(n) {
    const p = pags.get(n); if (!p) return;
    const j = json(p.lista);
    if (j.length > MAX_JSON) { mostrarAviso('Esta página ficou cheia demais de marcação: a última não foi guardada.'); desfazer(true); return; }
    aoMudar(n, p.lista.length ? j : '');
  }
  function desfazer(calado = false) {
    const h = hist.pop(); btDesf.disabled = !hist.length; if (!h) return;
    const p = pag(h.n); p.lista.forEach((e) => e.el?.remove()); p.lista = lerMarcas(h.antes); pintar(h.n);
    if (!calado) mudou(h.n); else aoMudar(h.n, p.lista.length ? json(p.lista) : '');
  }

  // ---------- texto escrito na página ----------
  function criarTx(n, e) {
    const d = document.createElement('div'); d.className = 'mp-tx'; d.contentEditable = 'true'; d.lang = 'pt-BR'; d.spellcheck = true;
    d.setAttribute('role', 'textbox'); d.setAttribute('aria-label', 'Texto escrito no PDF'); d.setAttribute('autocapitalize', 'sentences');
    let antes = '', espera = 0;
    d.addEventListener('focus', () => { antes = json(pags.get(n).lista); });
    d.addEventListener('input', () => { e.tx = d.innerText.replace(/\n$/, '').slice(0, 4000); clearTimeout(espera); espera = setTimeout(() => mudou(n), 700); });
    d.addEventListener('paste', (ev) => { ev.preventDefault(); const t = ev.clipboardData?.getData('text/plain') || ''; document.execCommand('insertText', false, t); });
    d.addEventListener('blur', () => {
      clearTimeout(espera); const p = pags.get(n); if (!p) return;
      e.tx = d.innerText.replace(/\n$/, '').slice(0, 4000);
      const vazio = !e.tx.trim();
      if (vazio) { p.lista = p.lista.filter((x) => x !== e); d.remove(); }
      const agora = json(p.lista);
      e.novo = false;
      if (agora !== antes) { hist.push({ n, antes }); btDesf.disabled = false; pintar(n); mudou(n); }
    });
    pags.get(n).txts.appendChild(d);
    return d;
  }

  // ---------- marca-texto sobre o trecho selecionado ----------
  const naCaixa = (rg) => rg && caixa.contains(rg.commonAncestorContainer);
  const aoSel = () => { const s = getSelection(); if (s && !s.isCollapsed && s.rangeCount && naCaixa(s.getRangeAt(0))) { ultimaSel = s.getRangeAt(0).cloneRange(); ultimaSelEm = Date.now(); } };
  document.addEventListener('selectionchange', aoSel);
  function marcarSelecao() {
    const s = getSelection();
    let rg = s && !s.isCollapsed && s.rangeCount && naCaixa(s.getRangeAt(0)) ? s.getRangeAt(0) : null;
    if (!rg && ultimaSel && Date.now() - ultimaSelEm < 15000 && !ultimaSel.collapsed) rg = ultimaSel; // no celular, tocar no botão pode desfazer a seleção
    if (!rg) return false;
    const porPag = new Map();
    for (const r of rg.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const f = folhas.find((x) => { const b = x.getBoundingClientRect(); return cx >= b.left && cx <= b.right && cy >= b.top && cy <= b.bottom; });
      if (!f) continue;
      const b = f.getBoundingClientRect(), u = 1000 / b.width, h = r.height * u;
      if (h > 70) continue; // pedaço de fim de bloco, não é linha de texto
      const n = nDe(f); if (!porPag.has(n)) porPag.set(n, []);
      porPag.get(n).push([f1((r.left - b.left) * u), f1((r.top - b.top) * u), f1(r.width * u), f1(h)]);
    }
    ultimaSel = null; s?.removeAllRanges();
    if (!porPag.size) return false;
    for (const [n, rs] of porPag) {
      // junta os pedaços da mesma linha
      rs.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
      const fim = [];
      for (const r of rs) {
        const u = fim[fim.length - 1];
        if (u && Math.abs(u[1] - r[1]) < Math.min(u[3], r[3]) * 0.5 && r[0] <= u[0] + u[2] + 6) {
          const x2 = Math.max(u[0] + u[2], r[0] + r[2]), y1 = Math.min(u[1], r[1]), y2 = Math.max(u[1] + u[3], r[1] + r[3]);
          u[2] = f1(x2 - u[0]); u[1] = y1; u[3] = f1(y2 - y1);
        } else fim.push([...r]);
      }
      guardar(n); pag(n).lista.push({ t: 'r', cor: cor.m, rs: fim.slice(0, 400) }); pintar(n); mudou(n);
    }
    mostrarAviso('Trecho marcado.');
    return true;
  }

  // ---------- desenhar, escrever e apagar ----------
  const ponto = (f, ev) => { const b = f.getBoundingClientRect(), u = 1000 / b.width; return { x: (ev.clientX - b.left) * u, y: (ev.clientY - b.top) * u }; };
  let acao = null; // { tipo: 'traco' | 'borracha' | 'rolar', ... }
  const toques = new Map();
  function rolar(ev) { // o dedo rola a página quando a caneta desenha (ou com dois dedos)
    const y0 = toques.get(ev.pointerId); if (y0 == null) return;
    caixa.scrollTop -= (ev.clientY - y0) / Math.max(1, toques.size); toques.set(ev.pointerId, ev.clientY);
  }
  function cancelarTraco() { if (acao?.tipo === 'traco') acao.g.remove(); acao = null; }
  caixa.addEventListener('pointerdown', (ev) => {
    if (modo === 'ler' || ev.button > 0) return;
    const f = ev.target.closest?.('.lp-folha'); if (!f || !caixa.contains(f)) return;
    if (modo === 'x') return; // o texto nasce no clique (abaixo): focar dentro do próprio toque é o que abre o teclado no celular
    if (ev.pointerType === 'pen' && !soCaneta) { soCaneta = true; mostrarAviso('Com a caneta, o dedo rola a página.'); }
    if (ev.pointerType === 'touch') {
      toques.set(ev.pointerId, ev.clientY);
      if (soCaneta || toques.size > 1) { cancelarTraco(); ev.preventDefault(); return; }
    }
    const n = nDe(f);
    ev.preventDefault();
    try { f.setPointerCapture?.(ev.pointerId); } catch {}
    if (modo === 'b') { acao = { tipo: 'borracha', n, f, guardou: false }; apagarEm(ev); return; }
    const p = pag(n), q = ponto(f, ev), g = document.createElementNS(NS, 'g'); p.svg.appendChild(g);
    acao = { tipo: 'traco', n, f, g, id: ev.pointerId, e: { t: modo, cor: cor[modo], e: esp[modo], pts: [f1(q.x), f1(q.y)] } };
  });
  caixa.addEventListener('click', (ev) => {
    if (modo !== 'x' || ev.target.closest?.('.mp-tx')) return;
    const f = ev.target.closest?.('.lp-folha'); if (!f || !caixa.contains(f)) return;
    const n = nDe(f), p = pag(n), q = ponto(f, ev);
    document.activeElement?.closest?.('.mp-tx')?.blur();
    const x = f1(Math.max(0, Math.min(q.x, 1000 - 120)));
    const e = { t: 'x', cor: cor.x, x, y: f1(Math.max(0, q.y - esp.x * 0.7)), w: f1(Math.min(420, 1000 - x - 8)), tam: esp.x, tx: '', novo: true };
    p.lista.push(e); pintar(n); e.el?.focus({ preventScroll: true });
  });
  function apagarEm(ev) {
    const alvo = document.elementsFromPoint(ev.clientX, ev.clientY);
    for (const el of alvo) {
      const no = el.closest?.('[data-i]'); if (!no || !caixa.contains(no)) continue;
      const f = no.closest('.lp-folha'), n = nDe(f), p = pags.get(n); if (!p) continue;
      const e = p.lista[+no.dataset.i]; if (!e) continue;
      if (!acao.guardou || acao.n !== n) { guardar(n); acao.guardou = true; acao.n = n; }
      e.el?.remove(); p.lista.splice(+no.dataset.i, 1); pintar(n); mudou(n);
      return;
    }
  }
  const mover = (ev) => {
    if (toques.has(ev.pointerId) && (soCaneta || toques.size > 1)) { rolar(ev); return; }
    if (!acao) return;
    if (acao.tipo === 'borracha') return apagarEm(ev);
    if (acao.id !== ev.pointerId) return;
    const q = ponto(acao.f, ev), P = acao.e.pts, d = Math.hypot(q.x - P[P.length - 2], q.y - P[P.length - 1]);
    if (d < 1.5) return;
    P.push(f1(q.x), f1(q.y)); acao.g.innerHTML = svgDe(acao.e, 'previa');
  };
  const soltar = (ev) => {
    toques.delete(ev.pointerId);
    if (!acao || (acao.tipo === 'traco' && acao.id !== ev.pointerId)) return;
    const a = acao; acao = null;
    if (a.tipo !== 'traco') return;
    a.g.remove();
    const e = a.e, P = e.pts;
    if (P.length < 4) P.push(P[0] + 0.5, P[1] + 0.5);
    if (e.t === 'm') { // marca-texto quase reto na horizontal fica reto
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, ys = 0;
      for (let i = 0; i < P.length; i += 2) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); ys += P[i + 1]; }
      if (x1 - x0 > 25 && y1 - y0 < Math.max(10, (x1 - x0) * 0.12)) { const y = f1(ys / (P.length / 2)); e.pts = [f1(P[0]), y, f1(P[P.length - 2]), y]; }
    }
    if (e.pts.length > 4000) { const Q = []; const passo = Math.ceil(e.pts.length / 4000) * 2; for (let i = 0; i < e.pts.length; i += passo) Q.push(e.pts[i], e.pts[i + 1]); Q.push(e.pts[e.pts.length - 2], e.pts[e.pts.length - 1]); e.pts = Q; }
    guardar(a.n); pag(a.n).lista.push(e); pintar(a.n); mudou(a.n);
  };
  caixa.addEventListener('pointermove', mover);
  caixa.addEventListener('pointerup', soltar); caixa.addEventListener('pointercancel', (ev) => { toques.delete(ev.pointerId); if (acao?.id === ev.pointerId || acao?.tipo === 'borracha') cancelarTraco(); });

  ferramenta('ler');
  return {
    aviso(t) { avisoBase = t; mostrarAviso(); },
    // grava o texto que ainda está sendo escrito (antes de fechar)
    assentar() { document.activeElement?.closest?.('.mp-tx')?.blur(); },
    temMarcas: () => [...pags.values()].some((p) => p.lista.length),
    destruir() { if (!vivo) return; vivo = false; this.assentar(); document.removeEventListener('selectionchange', aoSel); barra.remove(); onde.classList.remove('mp-com'); },
  };
}
