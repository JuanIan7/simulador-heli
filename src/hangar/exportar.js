// Enviar caderno ou nota em PDF ou Word (05/12/2026).
// A folha do caderno é livre: o texto corre por baixo e os desenhos, as caixas e as imagens ficam por cima, em lugar fixo.
// Por isso cada folha vai como retrato fiel (o que se vê na tela), cortada em páginas A4 entre duas linhas de texto.
//  - PDF: uma imagem por página, mais uma camada de texto invisível (para procurar e copiar), marcadores e, no caderno
//    com mais de uma nota, o sumário com ligações para a página de cada nota.
//  - Word: texto editável (para continuar escrevendo), com a formatação e a geometria da folha; desenhos e imagens
//    ficam soltos no mesmo lugar, por cima do texto, e as caixas de texto viram caixas do Word. Sumário com ligação e página.
// Nada de biblioteca de fora: o PDF e o .docx (um zip sem compressão) são escritos aqui mesmo.
import { criarCaderno } from './caderno.js';

const R = 2;                               // pontos da imagem por px da folha
const FATIA = { a4: 1110, cel: 690 };      // altura de uma página, em px da folha (múltiplo da pauta de 30 px)
const PAPEL = '#FFFFFF', TINTA = '#1B1714', PAUTA = '#C3D2EA', MARGEM = '#E9A5A5', LARANJA = '#E8600A';
const NS = 'http://www.w3.org/2000/svg';
const enc = new TextEncoder();
const pausa = () => new Promise((ok) => setTimeout(ok, 0));
const limpaTxt = (t) => String(t ?? '').replace(/[\u200B\uFEFF]/g, '').replace(/\s+/g, ' ').trim();
const corta = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
const carregar = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
const paraJpeg = async (cv) => new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.8))).arrayBuffer());

// ---------- colher o texto de um bloco (a folha ou uma caixa): onde está cada palavra, com que letra e cor ----------
function colher(raiz, cx) {
  const palavras = [], fundos = [], decs = [], marcas = [], estilos = new Map(), primeira = new Map();
  const estiloDe = (el) => {
    let e = estilos.get(el); if (e) return e;
    const cs = getComputedStyle(el); let sub = false, risc = false;
    for (let a = el; a; a = a.parentElement) {
      const d = a.style ? (a.style.textDecorationLine || a.style.textDecoration || '') : '';
      if (a.tagName === 'U' || /underline/.test(d)) sub = true;
      if (a.tagName === 'S' || a.tagName === 'STRIKE' || /line-through/.test(d)) risc = true;
      if (a === raiz) break;
    }
    const tam = parseFloat(cs.fontSize) || 17;
    e = { fonte: `${cs.fontStyle} ${cs.fontWeight} ${tam}px ${cs.fontFamily}`, tam, cor: cs.color, peso: +cs.fontWeight || 400, sub, risc };
    estilos.set(el, e); return e;
  };
  const blocoDe = (no) => { let b = no; while (b.parentNode && b.parentNode !== raiz) b = b.parentNode; return b; };
  const tw = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), rg = document.createRange();
  for (let no = tw.nextNode(); no; no = tw.nextNode()) {
    const s = no.data; if (!/[^\s​]/.test(s)) continue;
    const pai = no.parentElement, est = estiloDe(pai), bloco = blocoDe(no), li = pai.closest('li');
    const re = /[^\s​]+/g; let m;
    while ((m = re.exec(s))) {
      rg.setStart(no, m.index); rg.setEnd(no, m.index + m[0].length);
      const rs = rg.getClientRects(); let nova = null;
      if (rs.length === 1) { nova = { t: m[0], ...cx(rs[0]), est, bloco, no, off: m.index }; palavras.push(nova); }
      else if (rs.length > 1) { // palavra partida em duas linhas: letra a letra
        let seg = null, i = m.index;
        for (const ch of m[0]) {
          rg.setStart(no, i); rg.setEnd(no, i + ch.length); i += ch.length;
          const r = rg.getClientRects()[0]; if (!r) continue; const c = cx(r);
          if (seg && Math.abs(seg.y - c.y) < 2) { seg.t += ch; seg.w = c.x + c.w - seg.x; }
          else { seg = { t: ch, ...c, est, bloco }; palavras.push(seg); if (!nova) { nova = seg; seg.no = no; seg.off = m.index; } }
        }
      }
      if (nova && li && raiz.contains(li) && !primeira.has(li)) primeira.set(li, nova);
    }
    if (est.sub || est.risc) { rg.selectNodeContents(no); for (const r of rg.getClientRects()) { const c = cx(r); if (c.w > 0.5) decs.push({ ...c, est }); } }
  }
  for (const el of raiz.querySelectorAll('*')) {
    const b = el.style.backgroundColor; if (!b || b === 'transparent') continue;
    const cor = getComputedStyle(el).backgroundColor;
    for (const r of el.getClientRects()) { const c = cx(r); if (c.w > 0.5) fundos.push({ ...c, cor }); }
  }
  for (const li of raiz.querySelectorAll('li')) {
    const tipo = getComputedStyle(li).listStyleType; if (tipo === 'none') continue;
    const ord = li.parentElement?.tagName === 'OL'; let n = 1;
    for (let a = li.previousElementSibling; a; a = a.previousElementSibling) if (a.tagName === 'LI') n++;
    const c = cx(li.getBoundingClientRect());
    marcas.push({ ord, n, tipo, x: c.x, y: c.y, ref: primeira.get(li) || null, est: estiloDe(li) });
  }
  return { palavras, fundos, decs, marcas };
}

// Linhas da nota que servem de título dentro dela: a linha inteira em letra grande, ou curta e toda em negrito.
function titulosDe(raiz, palavras) {
  const grupos = new Map(); let blocos = 0;
  for (const p of palavras) { if (!grupos.has(p.bloco)) grupos.set(p.bloco, []); grupos.get(p.bloco).push(p); }
  const grandes = [], negritos = [];
  for (const [b, ps] of grupos) {
    blocos++;
    if (b.nodeType !== 1 || /^(UL|OL|BLOCKQUOTE)$/.test(b.tagName) || b.querySelector('li')) continue;
    const t = limpaTxt(b.textContent); if (t.length < 3 || t.length > 90) continue;
    const y = Math.min(...ps.map((p) => p.y));
    if (Math.min(...ps.map((p) => p.est.tam)) >= 19.5) grandes.push({ t, y, b });
    else if (t.length <= 70 && !/[.,;]$/.test(t) && ps.every((p) => p.est.peso >= 600)) negritos.push({ t, y, b });
  }
  // nota escrita quase toda em negrito: o negrito ali não marca título
  const usa = negritos.length > 8 && negritos.length > blocos * 0.4 ? grandes : [...grandes, ...negritos];
  return usa.sort((a, b) => a.y - b.y).slice(0, 60);
}

// ---------- desenho ----------
const metricas = new Map();
function base(ctx, p) { // linha de base do texto dentro da caixa que o navegador mediu
  let m = metricas.get(p.est.fonte);
  if (!m) {
    ctx.font = p.est.fonte; const t = ctx.measureText('Hg');
    m = { a: t.fontBoundingBoxAscent ?? t.actualBoundingBoxAscent ?? p.est.tam * 0.8, d: t.fontBoundingBoxDescent ?? t.actualBoundingBoxDescent ?? p.est.tam * 0.2 };
    metricas.set(p.est.fonte, m);
  }
  return p.y + (p.h - (m.a + m.d)) / 2 + m.a;
}
function regras(ctx, tipo, fundo, W, y0, y1) {
  ctx.fillStyle = PAUTA;
  if (fundo === 'pautada') for (let y = Math.ceil((y0 - 29) / 30) * 30 + 29; y < y1; y += 30) ctx.fillRect(0, y, W, 1);
  else if (fundo === 'quadriculada') {
    for (let y = Math.ceil((y0 - 14) / 15) * 15 + 14; y < y1; y += 15) ctx.fillRect(0, y, W, 1);
    for (let x = 14; x < W; x += 15) ctx.fillRect(x, y0, 1, y1 - y0);
  } else if (fundo === 'pontilhada') {
    for (let y = Math.ceil((y0 - 14.5) / 15) * 15 + 14.5; y < y1; y += 15) for (let x = 14.5; x < W; x += 15) { ctx.beginPath(); ctx.arc(x, y, 1.3, 0, 6.2832); ctx.fill(); }
  }
  if (fundo === 'pautada' && tipo === 'a4') { ctx.fillStyle = MARGEM; ctx.fillRect(62, y0, 1.5, y1 - y0); }
}
function desenharTexto(ctx, c, y0, y1, saida) {
  const dentro = (r) => r.y + r.h / 2 >= y0 && r.y + r.h / 2 < y1;
  for (const f of c.fundos) if (f.y < y1 && f.y + f.h > y0) { ctx.fillStyle = f.cor; ctx.fillRect(f.x, f.y, f.w, f.h); }
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  for (const p of c.palavras) {
    if (!dentro(p)) continue;
    const b = base(ctx, p); ctx.font = p.est.fonte; ctx.fillStyle = p.est.cor; ctx.fillText(p.t, p.x, b);
    saida?.push({ t: p.t, x: p.x, y: b - y0, w: p.w, tam: p.est.tam });
  }
  for (const d of c.decs) {
    if (!dentro(d)) continue;
    const b = base(ctx, d), g = Math.max(1, d.est.tam / 14); ctx.fillStyle = d.est.cor;
    if (d.est.sub) ctx.fillRect(d.x, b + Math.max(1.5, d.est.tam * 0.1), d.w, g);
    if (d.est.risc) ctx.fillRect(d.x, b - d.est.tam * 0.28, d.w, g);
  }
  for (const m of c.marcas) {
    const ref = m.ref || { y: m.y, h: 30, est: m.est }; if (!dentro(ref)) continue;
    const b = base(ctx, ref), t = m.est.tam; ctx.fillStyle = m.est.cor;
    if (m.ord) { ctx.font = m.est.fonte; ctx.textAlign = 'right'; ctx.fillText(m.n + '.', m.x - t * 0.4, b); ctx.textAlign = 'left'; }
    else if (m.tipo === 'square') ctx.fillRect(m.x - t * 0.85, b - t * 0.45, t * 0.3, t * 0.3);
    else { ctx.beginPath(); ctx.arc(m.x - t * 0.7, b - t * 0.3, t * 0.16, 0, 6.2832); if (m.tipo === 'circle') { ctx.lineWidth = 1; ctx.strokeStyle = m.est.cor; ctx.stroke(); } else ctx.fill(); }
  }
}

// ---------- uma nota: monta a folha fora da tela, mede e desenha página por página ----------
async function retratarNota(n, imagens, cv, avisar) {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true'); host.inert = true;
  host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1200px;visibility:hidden;pointer-events:none';
  document.body.appendChild(host);
  const ed = criarCaderno({ html: n.html, texto: n.texto, camada: n.camada, pag: n.pag, folhaPadrao: 'a4',
    imagens: imagens ? { url: imagens.url, mini: () => '', guardar: async () => { throw new Error('só leitura'); } } : null });
  try {
    // sempre papel claro e tinta escura, mesmo com o site no tema escuro
    for (const [k, v] of [['--cdn-papel', PAPEL], ['--cdn-tinta', TINTA], ['--cdn-pauta', PAUTA], ['--cdn-margem', MARGEM]]) ed.el.style.setProperty(k, v);
    host.appendChild(ed.el);
    const r = await ed.retrato();
    void r.folha.offsetHeight; try { await document.fonts?.ready; } catch {}
    await new Promise((ok) => { let fez = false; const f = () => { if (!fez) { fez = true; ok(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 150); });
    const { folha, texto, svg, caixas, tipo, fundo } = r, W = r.f.w, AF = FATIA[tipo] || FATIA.a4;
    const fr = folha.getBoundingClientRect(), k = fr.width / folha.offsetWidth || 1;
    const cx = (q) => ({ x: (q.left - fr.left) / k, y: (q.top - fr.top) / k, w: q.width / k, h: q.height / k });
    const H = folha.offsetHeight;

    const corpo = colher(texto, cx);
    const cxs = [...caixas.children].map((d) => {
      const cs = getComputedStyle(d);
      return { ...cx(d.getBoundingClientRect()), borda: cs.borderTopColor, larg: parseFloat(cs.borderTopWidth) || 0, fundo: cs.backgroundColor, txt: colher(d, cx) };
    });
    const todas = [...corpo.palavras, ...cxs.flatMap((c) => c.txt.palavras)];

    // camada de desenho, na ordem: trechos de vetor (um SVG por trecho) e imagens
    const partes = []; let vetor = '';
    const ser = new XMLSerializer(), fecha = () => { if (vetor) partes.push({ xml: vetor }); vetor = ''; };
    for (const g of svg.children) {
      const im = g.querySelector('image');
      if (!im) { vetor += ser.serializeToString(g); continue; }
      fecha();
      const x = +im.getAttribute('x'), y = +im.getAttribute('y'), w = +im.getAttribute('width'), h = +im.getAttribute('height');
      let href = im.getAttribute('href') || ''; if (!(w > 0 && h > 0) || !href) continue;
      // ícone em SVG: precisa de tamanho próprio para o navegador desenhar no tamanho certo
      if (href.startsWith('data:image/svg+xml')) { try { href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(decodeURIComponent(href.slice(href.indexOf(',') + 1)).replace('<svg ', `<svg width="${Math.ceil(w * R)}" height="${Math.ceil(h * R)}" preserveAspectRatio="none" `)); } catch {} }
      const img = await carregar(href); if (img) partes.push({ img, x, y, w, h });
    }
    fecha();
    const transparente = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);

    // onde acaba o que foi escrito ou desenhado, e onde cortar as páginas (nunca no meio de uma linha de texto)
    const fim = Math.min(H, Math.max(1, r.baixo, ...todas.map((p) => p.y + p.h), ...cxs.map((c) => c.y + c.h)) + 6);
    const cortes = []; let y = 0;
    while (y < fim && cortes.length < 60) {
      let b = y + AF;
      if (b < fim) for (let t = 0; t < 4; t++) {
        const atr = todas.filter((p) => p.y < b - 1 && p.y + p.h > b + 1); if (!atr.length) break;
        const nb = Math.floor(Math.min(...atr.map((p) => p.y))); if (nb <= y + AF * 0.5) break; b = nb;
      }
      cortes.push([y, b]); y = b;
    }

    const titulos = titulosDe(texto, corpo.palavras).filter((h, i) => !(i === 0 && limpaTxt(h.t).toLowerCase() === limpaTxt(n.titulo).toLowerCase()))
      .map((h) => { const f = Math.max(0, cortes.findIndex(([a, b]) => h.y >= a && h.y < b)); return { t: h.t, fatia: f, y: h.y - cortes[f][0] }; });

    const fatias = [];
    cv.width = Math.round(W * R); cv.height = Math.round(AF * R);
    const ctx = cv.getContext('2d');
    for (const [i, [y0, y1]] of cortes.entries()) {
      avisar?.(i + 1, cortes.length);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = PAPEL; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.setTransform(R, 0, 0, R, 0, -y0 * R);
      regras(ctx, tipo, fundo, W, y0, y0 + AF);
      ctx.save(); ctx.beginPath(); ctx.rect(0, y0, W, y1 - y0); ctx.clip();
      const palavras = [];
      desenharTexto(ctx, corpo, y0, y1, palavras);
      for (const p of partes) {
        if (p.img) { if (p.y < y1 && p.y + p.h > y0) ctx.drawImage(p.img, p.x, p.y, p.w, p.h); continue; }
        const h = y1 - y0, xml = `<svg xmlns="${NS}" width="${Math.round(W * R)}" height="${Math.round(h * R)}" viewBox="0 ${y0} ${W} ${h}" style="color:${TINTA}">${p.xml.replaceAll('var(--cdn-papel)', PAPEL)}</svg>`;
        // endereço data: e não blob:, porque o Safari mais antigo trata o SVG vindo de blob: como imagem de fora e bloqueia a cópia da tela
        const img = await carregar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)); if (img) ctx.drawImage(img, 0, y0, W, h);
      }
      for (const c of cxs) {
        if (c.y >= y1 || c.y + c.h <= y0) continue;
        ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(c.x, c.y, c.w, c.h, 4); else ctx.rect(c.x, c.y, c.w, c.h);
        if (!transparente(c.fundo)) { ctx.fillStyle = c.fundo; ctx.fill(); }
        if (c.larg > 0 && !transparente(c.borda)) { ctx.lineWidth = c.larg; ctx.strokeStyle = c.borda; ctx.stroke(); }
        desenharTexto(ctx, c.txt, y0, y1, palavras);
      }
      ctx.restore();
      fatias.push({ jpeg: await paraJpeg(cv), pw: cv.width, ph: cv.height, w: W, h: AF, palavras });
      await pausa();
    }
    return { titulo: limpaTxt(n.titulo) || 'Sem título', fatias, titulos };
  } finally { ed.destruir(); host.remove(); }
}

// ---------- sumário desenhado (PDF) ----------
function planoSumario(entradas) {
  const pags = [[]]; let y = 236;
  for (const e of entradas) {
    const h = e.nivel ? 27 : 36;
    if (!e.nivel && pags.at(-1).length) y += 6;
    if (y + h > 1050) { pags.push([]); y = 84; }
    pags.at(-1).push({ e, y, h }); y += h;
  }
  return pags;
}
async function desenharSumario(cv, titulo, plano, numero, nNotas) {
  const W = 794, AF = FATIA.a4, fam = getComputedStyle(document.body).fontFamily || 'sans-serif', saida = [];
  const caber = (ctx, t, max) => { if (ctx.measureText(t).width <= max) return t; let s = t; while (s.length > 1 && ctx.measureText(s + '…').width > max) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  cv.width = W * R; cv.height = AF * R; const ctx = cv.getContext('2d');
  for (const [i, linhas] of plano.entries()) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = PAPEL; ctx.fillRect(0, 0, cv.width, cv.height); ctx.setTransform(R, 0, 0, R, 0, 0);
    ctx.textBaseline = 'alphabetic'; const palavras = [];
    const escreve = (t, x, y, fonte, tam, cor, alinha = 'left') => { ctx.font = `${fonte} ${tam}px ${fam}`; ctx.fillStyle = cor; ctx.textAlign = alinha; ctx.fillText(t, x, y); const w = ctx.measureText(t).width; palavras.push({ t, x: alinha === 'right' ? x - w : x, y, w, tam }); return w; };
    if (i === 0) {
      escreve('SUMÁRIO', 70, 98, '700', 15, LARANJA);
      ctx.font = `700 36px ${fam}`; let tam = 36; if (ctx.measureText(titulo).width > 654) { tam = 27; ctx.font = `700 27px ${fam}`; }
      escreve(caber(ctx, titulo, 654), 70, 150, '700', tam, TINTA);
      ctx.fillStyle = LARANJA; ctx.fillRect(70, 172, 654, 2.5);
      escreve(`${nNotas} notas · ${new Date().toLocaleDateString('pt-BR')}`, 70, 204, '400', 15, '#6B645D');
    } else escreve(`${titulo} · sumário (continuação)`, 70, 56, '400', 14, '#6B645D');
    for (const l of linhas) {
      const n0 = !l.e.nivel, x = n0 ? 70 : 96, tam = n0 ? 18 : 15.5, peso = n0 ? '600' : '400', cor = n0 ? TINTA : '#4A4540', yb = l.y + l.h * 0.68, num = String(numero(l.e));
      const wn = escreve(num, 724, yb, peso, tam, cor, 'right');
      ctx.font = `${peso} ${tam}px ${fam}`;
      const wt = escreve(caber(ctx, l.e.t, 724 - x - wn - 34), x, yb, peso, tam, cor);
      ctx.fillStyle = '#A8A199'; for (let px = Math.ceil((x + wt + 10) / 6) * 6; px < 724 - wn - 8; px += 6) ctx.fillRect(px, yb - 2, 1.4, 1.4);
    }
    saida.push({ jpeg: await paraJpeg(cv), pw: cv.width, ph: cv.height, w: W, h: AF, palavras, ligacoes: linhas.map((l) => ({ x: 60, y: l.y, w: 674, h: l.h, e: l.e })) });
    await pausa();
  }
  return saida;
}

// ---------- PDF ----------
const CP1252 = { 0x20AC: 0x80, 0x201A: 0x82, 0x0192: 0x83, 0x201E: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02C6: 0x88, 0x2030: 0x89, 0x0160: 0x8A, 0x2039: 0x8B, 0x0152: 0x8C, 0x017D: 0x8E,
  0x2018: 0x91, 0x2019: 0x92, 0x201C: 0x93, 0x201D: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02DC: 0x98, 0x2122: 0x99, 0x0161: 0x9A, 0x203A: 0x9B, 0x0153: 0x9C, 0x017E: 0x9E, 0x0178: 0x9F };
const winAnsi = (ch) => { const c = ch.codePointAt(0); return (c >= 32 && c <= 126) || (c >= 160 && c <= 255) ? c : CP1252[c] ?? -1; };
function pdfTexto(s) { // texto em WinAnsi, escrito só com bytes comuns; o que a fonte padrão do PDF não tem fica de fora
  let o = '';
  for (const ch of String(s)) { const b = winAnsi(ch); if (b < 0) continue; o += b === 40 || b === 41 || b === 92 ? '\\' + String.fromCharCode(b) : b > 126 ? '\\' + b.toString(8).padStart(3, '0') : String.fromCharCode(b); }
  return o ? '(' + o + ')' : '';
}
const pdfUni = (s) => { let o = '<FEFF'; for (let i = 0; i < s.length; i++) o += s.charCodeAt(i).toString(16).toUpperCase().padStart(4, '0'); return o + '>'; };
const latin = (s) => { const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i) & 255; return u; };
const f2 = (v) => String(Math.round(v * 100) / 100);
async function apertar(u8) { // deflate (zlib), quando o navegador tem
  if (typeof CompressionStream === 'undefined') return null;
  try { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()); } catch { return null; }
}
function criarPdf() {
  const partes = [], offs = []; let pos = 0, n = 0;
  const poe = (x) => { const u = typeof x === 'string' ? latin(x) : x; partes.push(u); pos += u.length; };
  poe('%PDF-1.5\n%\xE2\xE3\xCF\xD3\n');
  return {
    id: () => ++n,
    obj(id, corpo, fluxo) { offs[id] = pos; poe(`${id} 0 obj\n`); if (fluxo) { poe(`<< ${corpo} /Length ${fluxo.length} >>\nstream\n`); poe(fluxo); poe('\nendstream\nendobj\n'); } else poe(corpo + '\nendobj\n'); },
    fim(raiz, info) {
      const x = pos; poe(`xref\n0 ${n + 1}\n0000000000 65535 f \n`);
      for (let i = 1; i <= n; i++) poe(String(offs[i] || 0).padStart(10, '0') + ' 00000 n \n');
      poe(`trailer\n<< /Size ${n + 1} /Root ${raiz} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF\n`);
      return new Blob(partes, { type: 'application/pdf' });
    },
  };
}
const PW = 595.28, PH = 841.89;
async function montarPdf({ titulo, paginas, entradas, comSum, nNotas, cv, progresso }) {
  const plano = comSum ? planoSumario(entradas) : [], nSum = plano.length, total = nSum + paginas.length;
  const numero = (e) => nSum + e.pag + 1;
  progresso('Montando o PDF…');
  const sum = comSum ? await desenharSumario(cv, titulo, plano, numero, nNotas) : [];
  const todas = [...sum.map((p) => ({ ...p, cab: titulo })), ...paginas.map((p) => ({ ...p, cab: comSum || (titulo && titulo !== p.tituloNota) ? `${titulo} · ${p.tituloNota}` : p.tituloNota }))];
  const pdf = criarPdf(), cat = pdf.id(), raizPag = pdf.id(), fNorm = pdf.id(), info = pdf.id(), raizMarc = entradas.length > 1 ? pdf.id() : 0;
  const idsPag = todas.map(() => ({ pag: pdf.id(), img: pdf.id(), cont: pdf.id() }));
  // onde a folha fica na página: cabeçalho em cima, número embaixo
  const lugar = (p) => { const s = Math.min(1, (PW - 32) / p.w, (PH - 60) / p.h); return { s, ox: (PW - p.w * s) / 2, oy: 32 }; };
  const destino = (e) => { const i = nSum + e.pag, p = todas[i], g = lugar(p); return `[${idsPag[i].pag} 0 R /XYZ null ${f2(Math.min(PH, PH - g.oy - e.y * g.s + (e.nivel ? 10 : 34)))} null]`; };
  const medir = document.createElement('canvas').getContext('2d'); medir.font = '100px Helvetica, Arial, sans-serif';

  for (const [i, p] of todas.entries()) {
    const g = lugar(p), w = p.w * g.s, h = p.h * g.s, y = PH - g.oy - h, num = `${i + 1} / ${total}`;
    let c = `q ${f2(w)} 0 0 ${f2(h)} ${f2(g.ox)} ${f2(y)} cm /Im Do Q\n0.82 G 0.5 w ${f2(g.ox)} ${f2(y)} ${f2(w)} ${f2(h)} re S\n`;
    const cab = pdfTexto(corta(p.cab || '', 110));
    if (cab) c += `BT /F1 8.5 Tf 0.42 g 1 0 0 1 ${f2(g.ox)} ${f2(PH - 21)} Tm ${cab} Tj ET\n`;
    const larg = [...num].reduce((s, ch) => s + (ch === ' ' || ch === '/' ? 278 : 556), 0) * 0.009;
    c += `BT /F1 9 Tf 0.35 g 1 0 0 1 ${f2((PW - larg) / 2)} 13 Tm (${num}) Tj ET\n`;
    // texto invisível por cima da imagem, para procurar e copiar
    let inv = '';
    for (const q of p.palavras || []) {
      const t = pdfTexto(q.t + ' '); if (t.length < 4) continue; // o espaço vai junto, para a cópia do texto não grudar as palavras
      const tam = q.tam * g.s, nat = (medir.measureText(q.t).width / 100) * tam, tz = nat > 0.1 ? Math.max(20, Math.min(500, (q.w * g.s / nat) * 100)) : 100;
      inv += `/F1 ${f2(tam)} Tf ${f2(tz)} Tz 1 0 0 1 ${f2(g.ox + q.x * g.s)} ${f2(PH - g.oy - q.y * g.s)} Tm ${t} Tj\n`;
    }
    if (inv) c += `BT 3 Tr\n${inv}ET\n`;
    const cru = latin(c), ap = await apertar(cru);
    pdf.obj(idsPag[i].cont, ap ? '/Filter /FlateDecode' : '', ap || cru);
    pdf.obj(idsPag[i].img, `/Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, p.jpeg);
    const anot = (p.ligacoes || []).map((l) => `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${f2(g.ox + l.x * g.s)} ${f2(PH - g.oy - (l.y + l.h) * g.s)} ${f2(g.ox + (l.x + l.w) * g.s)} ${f2(PH - g.oy - l.y * g.s)}] /Dest ${destino(l.e)} >>`).join(' ');
    pdf.obj(idsPag[i].pag, `<< /Type /Page /Parent ${raizPag} 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /Font << /F1 ${fNorm} 0 R >> /XObject << /Im ${idsPag[i].img} 0 R >> >> /Contents ${idsPag[i].cont} 0 R${anot ? ` /Annots [${anot}]` : ''} >>`);
    if (i % 4 === 3) await pausa();
  }
  pdf.obj(fNorm, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  pdf.obj(raizPag, `<< /Type /Pages /Count ${todas.length} /Kids [${idsPag.map((x) => x.pag + ' 0 R').join(' ')}] >>`);
  // marcadores (painel lateral do leitor): uma entrada por nota e, dentro, os títulos da nota
  if (raizMarc) {
    const notas = entradas.filter((e) => !e.nivel).map((e) => ({ e, id: pdf.id(), filhos: entradas.filter((x) => x.nivel && x.nota === e.nota).map((x) => ({ e: x, id: pdf.id() })) }));
    const item = (it, pai, ant, prox, extra = '') => pdf.obj(it.id, `<< /Title ${pdfUni(corta(it.e.t, 120))} /Parent ${pai} 0 R${ant ? ` /Prev ${ant.id} 0 R` : ''}${prox ? ` /Next ${prox.id} 0 R` : ''} /Dest ${destino(it.e)}${extra} >>`);
    notas.forEach((nt, i) => {
      item(nt, raizMarc, notas[i - 1], notas[i + 1], nt.filhos.length ? ` /First ${nt.filhos[0].id} 0 R /Last ${nt.filhos.at(-1).id} 0 R /Count -${nt.filhos.length}` : '');
      nt.filhos.forEach((f, j) => item(f, nt.id, nt.filhos[j - 1], nt.filhos[j + 1]));
    });
    pdf.obj(raizMarc, `<< /Type /Outlines /First ${notas[0].id} 0 R /Last ${notas.at(-1).id} 0 R /Count ${notas.length} >>`);
  }
  const d = new Date(), z = (v) => String(v).padStart(2, '0');
  pdf.obj(info, `<< /Title ${pdfUni(titulo || 'Nota')} /Creator ${pdfUni('Hangar da Turma')} /Producer ${pdfUni('Hangar da Turma (caderno)')} /CreationDate (D:${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}) >>`);
  pdf.obj(cat, `<< /Type /Catalog /Pages ${raizPag} 0 R /Lang (pt-BR) /ViewerPreferences << /DisplayDocTitle true >>${raizMarc ? ` /Outlines ${raizMarc} 0 R` : ''} >>`);
  return { blob: pdf.fim(cat, info), paginas: todas.length };
}

// ---------- Word (.docx): um zip sem compressão com os XML e as imagens ----------
const TAB_CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xFFFFFFFF; for (let i = 0; i < u.length; i++) c = TAB_CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipar(arqs, tipo) {
  const partes = [], centro = []; let pos = 0;
  const d = new Date(), data = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(), hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  for (const a of arqs) {
    const dados = typeof a.dados === 'string' ? enc.encode(a.dados) : a.dados, nome = enc.encode(a.nome), crc = crc32(dados), n = dados.length;
    const cab = new DataView(new ArrayBuffer(30));
    cab.setUint32(0, 0x04034b50, true); cab.setUint16(4, 20, true); cab.setUint16(6, 0x0800, true); cab.setUint16(8, 0, true); cab.setUint16(10, hora, true); cab.setUint16(12, data, true);
    cab.setUint32(14, crc, true); cab.setUint32(18, n, true); cab.setUint32(22, n, true); cab.setUint16(26, nome.length, true); cab.setUint16(28, 0, true);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true); cen.setUint16(12, hora, true); cen.setUint16(14, data, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, n, true); cen.setUint32(24, n, true); cen.setUint16(28, nome.length, true); cen.setUint32(42, pos, true);
    partes.push(new Uint8Array(cab.buffer), nome, dados); centro.push(new Uint8Array(cen.buffer), nome);
    pos += 30 + nome.length + n;
  }
  const tamCentro = centro.reduce((s, u) => s + u.length, 0), fim = new DataView(new ArrayBuffer(22));
  fim.setUint32(0, 0x06054b50, true); fim.setUint16(8, arqs.length, true); fim.setUint16(10, arqs.length, true); fim.setUint32(12, tamCentro, true); fim.setUint32(16, pos, true);
  return new Blob([...partes, ...centro, new Uint8Array(fim.buffer)], { type: tipo });
}
const xe = (t) => String(t ?? '').replace(/[^\x09\x0A\x0D\x20-퟿-�\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const WNS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
// O Word sai editável e com os desenhos no lugar (05/12/2026, pedidos do Juan: "continuar escrevendo no caderno" e
// "o retângulo, a seta, têm que ficar exatamente na mesma posição em cima do texto").
// A página do Word tem a geometria da folha: mesma largura útil (680 px no A4), mesmas margens, linha de 30 px
// (22,5 pt, altura exata) e as linhas do caderno desenhadas no fundo de cada página. Assim a folha corrida do caderno
// cai nas páginas do Word sem deslocar nada: a página k mostra o trecho da folha de 30 + 1050·k até 1080 + 1050·k.
// Cada desenho vira uma figura solta e transparente, presa à linha de texto em que estava na folha (ela acompanha a linha
// se o texto mudar); as caixas de texto viram caixas de texto do Word, editáveis, no mesmo lugar.
const LARG_TXT = 10206;                      // largura útil do sumário (margens de 1,5 cm), em twips
const PG_W = 793.7, PG_H = 1122.5;           // A4 em px (96 por polegada)
const TOPO = 30, PASSO = 30, LINHAS = 35, FAIXA = PASSO * LINHAS; // 35 linhas por página: de 30 a 1080 px
const TW = 15, EMU = 9525;                   // twips e EMU por px
const TINTA_HEX = TINTA.slice(1).toUpperCase();
const pagDe = (y) => Math.max(0, Math.floor((y - TOPO) / FAIXA));

function hexDe(c) { // cor do navegador → { hex, a } (transparência separada) ou null
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)/.exec(c || ''); if (!m) return null;
  const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : +m[4]; if (a <= 0.02) return null;
  return { hex: [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, '0')).join('').toUpperCase(), a };
}
const misturado = (c) => { const h = hexDe(c); if (!h) return ''; const v = [0, 2, 4].map((i) => parseInt(h.hex.slice(i, i + 2), 16)); return v.map((x) => Math.round(x * h.a + 255 * (1 - h.a)).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const FONTE_PADRAO = /source sans|system-ui|-apple-system|segoe ui/i;
const SZ_PADRAO = 25; // 12,5 pt: um pouco menor que os 17 px da folha, para a linha do Word não quebrar antes da do navegador

// Converte um bloco vivo (a folha ou uma caixa) em parágrafos do Word.
// ancoras: Map(nó de texto → [{ off, xml }]) e Map(bloco vazio → [xml]): figuras presas a uma palavra ou a uma linha vazia.
// medir: { linhas: Map(nó → [{ off, lt }]), topo(el) } para seguir a folha: a linha do Word quebra onde a da folha quebrou
// e cada parágrafo começa na altura em que estava (o espaço que sobra vai em "espaço antes").
function paraWord(raiz, est, { titulos = new Map(), ancoras = new Map(), linha = '', medir = null } = {}) {
  let out = '', cur = null;
  const props = new Map();
  const rPr = (el) => {
    let r = props.get(el); if (r !== undefined) return r;
    const cs = getComputedStyle(el); let sub = false, risc = false, vert = '', fundo = '';
    for (let a = el; a && a !== raiz; a = a.parentElement) {
      const d = a.style ? (a.style.textDecorationLine || a.style.textDecoration || '') : '';
      if (a.tagName === 'U' || /underline/.test(d)) sub = true;
      if (a.tagName === 'S' || a.tagName === 'STRIKE' || /line-through/.test(d)) risc = true;
      if (!vert && (a.tagName === 'SUB' || a.tagName === 'SUP')) vert = a.tagName === 'SUB' ? 'subscript' : 'superscript';
      if (!fundo && a.style?.backgroundColor) fundo = misturado(getComputedStyle(a).backgroundColor);
    }
    const fam = (cs.fontFamily || '').split(',')[0].replace(/["']/g, '').trim(), cor = misturado(cs.color), meio = Math.round((parseFloat(cs.fontSize) || 17) * 1.5 * (SZ_PADRAO / 25.5));
    r = (fam && !FONTE_PADRAO.test(fam) ? `<w:rFonts w:ascii="${xe(fam)}" w:hAnsi="${xe(fam)}" w:cs="${xe(fam)}"/>` : '')
      + ((+cs.fontWeight || 400) >= 600 ? '<w:b/>' : '') + (cs.fontStyle === 'italic' ? '<w:i/>' : '') + (risc ? '<w:strike/>' : '')
      + (cor && cor !== TINTA_HEX ? `<w:color w:val="${cor}"/>` : '') + (!vert && meio !== SZ_PADRAO ? `<w:sz w:val="${meio}"/><w:szCs w:val="${meio}"/>` : '')
      + (sub ? '<w:u w:val="single"/>' : '') + (fundo && fundo !== 'FFFFFF' ? `<w:shd w:val="clear" w:color="auto" w:fill="${fundo}"/>` : '') + (vert ? `<w:vertAlign w:val="${vert}"/>` : '');
    props.set(el, r); return r;
  };
  const run = (el, txt) => (txt ? `<w:r>${rPr(el) ? `<w:rPr>${rPr(el)}</w:rPr>` : ''}<w:t xml:space="preserve">${xe(txt)}</w:t></w:r>` : '');
  const jc = (el) => { const a = getComputedStyle(el).textAlign; return a === 'center' ? 'center' : a === 'right' || a === 'end' ? 'right' : a === 'justify' ? 'both' : ''; };
  const abre = (p) => { fecha(); cur = { ...p, runs: '', y0: null, lt: null, nl: 1 }; };
  function fecha() {
    if (!cur) return;
    const c = cur; cur = null;
    const tit = c.bloco && titulos.get(c.bloco);
    let esp = linha;
    if (medir) {
      if (c.y0 === null && c.el) { const t0 = medir.topo(c.el); if (t0 !== null) c.y0 = t0; }
      const antes = c.y0 === null ? 0 : Math.max(0, c.y0 - est.cursor);
      esp = `<w:spacing w:before="${Math.round(antes * TW)}" w:after="0" w:line="${PASSO * TW}" w:lineRule="exact"/>`;
      est.cursor = Math.max(est.cursor, c.y0 ?? est.cursor) + c.nl * PASSO;
      if (antes) c.runs = c.runs.replace(/@@DY1:(-?[\d.e]+)@@/g, (_, v) => `@@DY:${+v + antes}@@`);
    }
    const ppr = (tit ? '<w:pStyle w:val="Heading2"/>' : '')
      + (c.li ? `<w:numPr><w:ilvl w:val="${c.li.nivel}"/><w:numId w:val="${c.li.num}"/></w:numPr>` : '')
      + esp
      + (c.q || c.cont ? `<w:ind w:left="${(c.q || 0) * 450 + (c.cont ? c.cont * 450 : 0)}"/>` : '')
      + (c.jc ? `<w:jc w:val="${c.jc}"/>` : '');
    const marca = tit ? `<w:bookmarkStart w:id="${++est.idMarca}" w:name="${tit.marca}"/><w:bookmarkEnd w:id="${est.idMarca}"/>` : '';
    out += `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${marca}${c.runs}</w:p>`;
  }
  const garante = (ctx) => { if (!cur) abre({ bloco: ctx.bloco, q: ctx.q, jc: jc(ctx.el), cont: ctx.cont, el: ctx.el === raiz ? null : ctx.el }); };
  const BLOCO = /^(DIV|P|BLOCKQUOTE|H[1-6]|PRE|SECTION|ARTICLE)$/;
  const presas = (el) => { const l = ancoras.get(el); if (l) { garante({ el, bloco: null, q: 0, cont: 0 }); cur.runs += l.join('').replaceAll('@@DY:', '@@DY1:'); } };
  function anda(no, ctx) {
    for (const f of no.childNodes) {
      if (f.nodeType === 3) {
        const s = f.data, fig = ancoras.get(f) || [];
        if (!s.replace(/[\u200B\uFEFF]/g, '') && !fig.length) continue;
        if (!cur && !s.trim() && !fig.length) continue;
        garante(ctx);
        // o texto vai em pedaços: em cada palavra que abriu linha nova na folha entra uma quebra de linha,
        // e cada figura entra logo antes da palavra a que está presa
        const ws = medir?.linhas.get(f) || [];
        const cortes = [...new Set([0, ...fig.map((a) => a.off), ...ws.map((w) => w.off), s.length])].sort((a, b) => a - b);
        for (let k = 0; k < cortes.length; k++) {
          const w = ws.find((x) => x.off === cortes[k]);
          if (w) {
            if (cur.lt !== null && w.lt > cur.lt + PASSO * 0.5) { cur.runs += '<w:r><w:br/></w:r>'; cur.nl++; }
            cur.lt = w.lt; if (cur.y0 === null) cur.y0 = w.lt;
          }
          for (const a of fig) if (a.off === cortes[k]) cur.runs += cur.nl === 1 ? a.xml.replaceAll('@@DY:', '@@DY1:') : a.xml;
          if (k + 1 >= cortes.length) break;
          s.slice(cortes[k], cortes[k + 1]).replace(/[\u200B\uFEFF]/g, '').split('\n').forEach((parte, i) => { if (i) { cur.runs += '<w:r><w:br/></w:r>'; cur.nl++; cur.lt = null; } cur.runs += run(f.parentElement, parte); });
        }
        continue;
      }
      if (f.nodeType !== 1) continue;
      const tag = f.tagName;
      if (tag === 'BR') {
        let prox = f.nextSibling; while (prox && prox.nodeType === 3 && !prox.data.replace(/[​﻿\s]/g, '')) prox = prox.nextSibling;
        garante(ctx);
        if (prox) { cur.runs += '<w:r><w:br/></w:r>'; cur.nl++; cur.lt = null; } // o <br> do fim do bloco só marca a linha vazia
        continue;
      }
      if (tag === 'UL' || tag === 'OL') {
        fecha();
        const nivel = Math.min(8, ctx.listas.length), num = est.lista(tag === 'OL', nivel);
        anda(f, { ...ctx, el: f, listas: [...ctx.listas, { num, nivel }], cont: 0 });
        fecha(); continue;
      }
      if (tag === 'LI') {
        const li = ctx.listas.at(-1) || { num: est.lista(false, 0), nivel: 0 };
        abre({ li, q: ctx.q, jc: jc(f), bloco: null, el: f });
        presas(f);
        anda(f, { ...ctx, el: f, cont: li.nivel + 1, bloco: null });
        fecha(); continue;
      }
      if (BLOCO.test(tag)) {
        fecha();
        const c2 = { ...ctx, el: f, bloco: no === raiz ? f : ctx.bloco, q: (ctx.q || 0) + (tag === 'BLOCKQUOTE' ? 1 : 0) };
        if (ancoras.has(f)) { abre({ bloco: c2.bloco, q: c2.q, jc: jc(f), cont: c2.cont, el: f }); presas(f); }
        anda(f, c2);
        fecha(); continue;
      }
      anda(f, ctx);
    }
  }
  anda(raiz, { el: raiz, bloco: null, q: 0, listas: [], cont: 0 });
  fecha();
  return out;
}

// ---------- figuras soltas (desenhos, imagens) e caixas de texto do Word ----------
const ancora = ({ x, y, w, h, z, atras = false, relV = 'line', nome, corpo }) => `<wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${z}" behindDoc="${atras ? 1 : 0}" locked="${atras ? 1 : 0}" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${Math.round(x * EMU)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="${relV}"><wp:posOffset>${relV === 'line' ? `@@DY:${y}@@` : Math.round(y * EMU)}</wp:posOffset></wp:positionV><wp:extent cx="${Math.max(1, Math.round(w * EMU))}" cy="${Math.max(1, Math.round(h * EMU))}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${z}" name="${xe(nome)}"/><wp:cNvGraphicFramePr/>${corpo}</wp:anchor>`;
const figura = (rid, w, h, z, nome) => `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${z}" name="${xe(nome)}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.max(1, Math.round(w * EMU))}" cy="${Math.max(1, Math.round(h * EMU))}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
function poeImagem(est, dados, ext) {
  const n = est.imgs.length + 1, rid = `rImg${n}`;
  est.imgs.push({ nome: `word/media/f${n}.${ext}`, dados, rid });
  return rid;
}
const paraPng = async (cv) => new Uint8Array(await (await new Promise((ok) => cv.toBlob(ok, 'image/png'))).arrayBuffer());

// fundo da página (linhas do caderno) para uma folha: vai no cabeçalho da seção, atrás do texto, em todas as páginas
async function fundoDaFolha(cv, tipo, fundo, x0, wFolha) {
  if (fundo === 'lisa') return null;
  const k = 1.5; cv.width = Math.round(PG_W * k); cv.height = Math.round(PG_H * k);
  const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(k, 0, 0, k, x0 * k, 0);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, wFolha, PG_H); ctx.clip();
  regras(ctx, tipo, fundo, wFolha, 0, PG_H);
  ctx.restore();
  return await paraPng(cv);
}

// Uma nota para o Word: monta a folha fora da tela (para ler cores, tamanhos e onde cada coisa está) e converte.
async function notaParaWord(n, i, imagens, cv, est) {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true'); host.inert = true;
  host.style.cssText = 'position:fixed;left:-30000px;top:0;width:1200px;visibility:hidden;pointer-events:none';
  document.body.appendChild(host);
  const ed = criarCaderno({ html: n.html, texto: n.texto, camada: n.camada, pag: n.pag, folhaPadrao: 'a4',
    imagens: imagens ? { url: imagens.url, mini: () => '', guardar: async () => { throw new Error('só leitura'); } } : null });
  try {
    for (const [k, v] of [['--cdn-papel', PAPEL], ['--cdn-tinta', TINTA], ['--cdn-pauta', PAUTA], ['--cdn-margem', MARGEM]]) ed.el.style.setProperty(k, v);
    host.appendChild(ed.el);
    const r = await ed.retrato();
    try { await document.fonts?.ready; } catch {}
    await new Promise((ok) => { let fez = false; const f = () => { if (!fez) { fez = true; ok(); } }; requestAnimationFrame(() => requestAnimationFrame(f)); setTimeout(f, 150); });
    // a folha pode mudar de escala enquanto as figuras são montadas: cada medida lê a posição da folha na hora
    const cx = (q) => { const fr = r.folha.getBoundingClientRect(), k = fr.width / r.folha.offsetWidth || 1; return { x: (q.left - fr.left) / k, y: (q.top - fr.top) / k, w: q.width / k, h: q.height / k }; };
    const titulo = limpaTxt(n.titulo) || 'Sem título', W = r.f.w, x0 = Math.max(0, (PG_W - W) / 2) * (r.tipo === 'a4' ? 0 : 1);
    const palavras = colher(r.texto, cx).palavras;
    const achados = titulosDe(r.texto, palavras).filter((h, j) => !(j === 0 && limpaTxt(h.t).toLowerCase() === titulo.toLowerCase()));
    const titulos = new Map(achados.map((h, j) => [h.b, { t: h.t, marca: `nota${i + 1}_t${j + 1}`, y: h.y }]));

    // onde cada linha da folha começa (o meio da palavra menos meia linha) e onde uma figura pode ser presa:
    // a primeira palavra de cada linha e as linhas vazias
    const linhas = new Map(), lugares = [];
    let ultima = -1e9;
    for (const p of palavras) {
      if (!p.no) continue;
      const lt = p.y + p.h / 2 - PASSO / 2;
      if (!linhas.has(p.no)) linhas.set(p.no, []);
      linhas.get(p.no).push({ off: p.off, lt });
      if (Math.abs(lt - ultima) > PASSO * 0.5) { lugares.push({ y: lt, no: p.no, off: p.off }); ultima = lt; }
    }
    const topo = (el) => { const q = el.getBoundingClientRect(); return q.height ? cx(q).y : null; };
    for (const el of r.texto.querySelectorAll('div,p,li')) {
      if (limpaTxt(el.textContent) || el.querySelector('div,p,li,ul,ol')) continue;
      const y = topo(el); if (y !== null) lugares.push({ y, bloco: el });
    }
    let fimTexto = Math.max(TOPO * 2, ...lugares.map((l) => l.y + PASSO));
    const ancoras = new Map(), extras = []; // extras: linhas vazias acrescentadas no fim, até onde houver desenho
    const prender = (topo, xml, de2 = false) => {
      const pg = pagDe(topo);
      let l = null;
      for (const c of lugares) if (pagDe(c.y) === pg && c.y <= topo && (!l || c.y > l.y)) l = c;
      if (!l) for (const c of lugares) if (pagDe(c.y) === pg && (!l || c.y < l.y)) l = c;
      if (!l && !de2) { // abaixo do texto: linhas vazias até lá
        do { const c = { y: fimTexto, extra: extras.length }; extras.push([]); lugares.push(c); fimTexto += PASSO; } while (fimTexto <= topo || pagDe(fimTexto - PASSO) < pg);
        return prender(topo, xml, true);
      }
      if (!l) l = lugares.reduce((a, c) => (Math.abs(c.y - topo) < Math.abs(a.y - topo) ? c : a));
      const dy = topo - l.y, x2 = xml(dy);
      if (l.extra !== undefined) extras[l.extra].push(x2);
      else if (l.bloco) { if (!ancoras.has(l.bloco)) ancoras.set(l.bloco, []); ancoras.get(l.bloco).push(x2); }
      else { if (!ancoras.has(l.no)) ancoras.set(l.no, []); ancoras.get(l.no).push({ off: l.off, xml: x2 }); }
    };

    // desenhos e imagens: um por um, na ordem da folha (o de cima por último), cortados na divisa das páginas
    const ser = new XMLSerializer();
    let fundoAlto = 0;
    for (const g of r.svg.children) {
      let b; try { b = g.getBBox(); } catch { continue; }
      if (!(b.width + b.height > 0.5)) continue;
      const im = g.querySelector('image'), m = im ? 0 : 22;
      const bx = Math.max(-m, b.x - m), by = Math.max(0, b.y - m), bw = b.width + 2 * m, bh = b.y + b.height + m - by;
      fundoAlto = Math.max(fundoAlto, by + bh);
      let img = null, opaca = false;
      if (im) {
        let href = im.getAttribute('href') || ''; const w = +im.getAttribute('width'), h = +im.getAttribute('height');
        if (href.startsWith('data:image/svg+xml')) { try { href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(decodeURIComponent(href.slice(href.indexOf(',') + 1)).replace('<svg ', `<svg width="${Math.ceil(w * R)}" height="${Math.ceil(h * R)}" preserveAspectRatio="none" `)); } catch {} }
        else opaca = true;
        img = await carregar(href); if (!img) continue;
      } else {
        const xml = `<svg xmlns="${NS}" width="${Math.ceil(bw * R)}" height="${Math.ceil(bh * R)}" viewBox="${bx} ${by} ${bw} ${bh}" style="color:${TINTA}">${ser.serializeToString(g).replaceAll('var(--cdn-papel)', PAPEL)}</svg>`;
        img = await carregar('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml)); if (!img) continue;
      }
      // pedaços por página
      for (let y = by; y < by + bh - 0.5;) {
        const pg = pagDe(y), lim = Math.min(by + bh, TOPO + FAIXA * (pg + 1)), ph = lim - y;
        if (ph < 1) { y = lim + 0.01; continue; }
        cv.width = Math.max(1, Math.ceil(bw * R)); cv.height = Math.max(1, Math.ceil(ph * R));
        const ctx = cv.getContext('2d'); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
        ctx.drawImage(img, 0, ((y - by) / bh) * (im ? img.naturalHeight || bh : bh * R), im ? img.naturalWidth || bw : bw * R, (ph / bh) * (im ? img.naturalHeight || bh : bh * R), 0, 0, cv.width, cv.height);
        const rid = opaca ? poeImagem(est, await paraJpeg(cv), 'jpg') : poeImagem(est, await paraPng(cv), 'png');
        const z = ++est.z, nome = im ? 'Imagem da folha' : 'Desenho da folha', xx = x0 + bx, topo = y;
        prender(topo, (dy) => `<w:r><w:drawing>${ancora({ x: xx, y: dy, w: bw, h: ph, z, nome, corpo: figura(rid, bw, ph, z, nome) })}</w:drawing></w:r>`);
        y = lim;
        if (lim < by + bh) y = TOPO + FAIXA * (pg + 1); // continua no alto da página seguinte
      }
    }

    // caixas de texto: caixas do Word, editáveis, no mesmo lugar
    for (const d of r.caixas.children) {
      if (!limpaTxt(d.textContent)) continue;
      const c = cx(d.getBoundingClientRect()), cs = getComputedStyle(d), borda = hexDe(cs.borderTopColor), fundo = hexDe(cs.backgroundColor), lb = parseFloat(cs.borderTopWidth) || 0;
      fundoAlto = Math.max(fundoAlto, c.y + c.h);
      const dentro = paraWord(d, est, { linha: '<w:spacing w:before="0" w:after="0" w:line="357" w:lineRule="exact"/>' });
      const z = ++est.z, cor = (h) => `<a:srgbClr val="${h.hex}">${h.a < 0.99 ? `<a:alpha val="${Math.round(h.a * 100000)}"/>` : ''}</a:srgbClr>`;
      const corpo = `<a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(c.w * EMU)}" cy="${Math.round(c.h * EMU)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${fundo ? `<a:solidFill>${cor(fundo)}</a:solidFill>` : '<a:noFill/>'}<a:ln w="${Math.round(Math.max(lb, 0.5) * EMU)}">${borda && lb > 0 ? `<a:solidFill>${cor(borda)}</a:solidFill>` : '<a:noFill/>'}</a:ln></wps:spPr><wps:txbx><w:txbxContent>${dentro || '<w:p/>'}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="${Math.round(7 * EMU)}" tIns="${Math.round(4 * EMU)}" rIns="${Math.round(7 * EMU)}" bIns="${Math.round(4 * EMU)}" anchor="t" anchorCtr="0"><a:spAutoFit/></wps:bodyPr></wps:wsp></a:graphicData></a:graphic>`;
      prender(c.y, (dy) => `<w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing>${ancora({ x: x0 + c.x, y: dy, w: c.w, h: c.h, z, nome: 'Caixa de texto', corpo })}</w:drawing></mc:Choice><mc:Fallback/></mc:AlternateContent></w:r>`);
    }

    est.cursor = TOPO * 2; // o texto da folha começa em 60 px, logo abaixo da linha do título
    let xml = paraWord(r.texto, est, { titulos, ancoras, medir: { linhas, topo } });
    for (const l of extras) xml += `<w:p>${l.join('')}</w:p>`;
    xml = xml.replace(/@@DY1?:(-?[\d.e]+)@@/g, (_, v) => String(Math.round(+v * EMU)));
    const fim = Math.max(fimTexto, fundoAlto);
    const bg = await fundoDaFolha(cv, r.tipo, r.fundo, x0, W);
    return { titulo, xml, x0, W, ml: r.f.ml, mr: r.f.mr, bg, paginas: pagDe(Math.max(TOPO + 1, fim - 1)) + 1, titulos: [...titulos.values()].sort((a, b) => a.y - b.y) };
  } finally { ed.destruir(); host.remove(); }
}

function montarDocx({ titulo, notas, comSum, est }) {
  // número da página de cada nota e de cada título dentro dela (a geometria é a da folha, então dá para calcular)
  let nSum = 0; const linhasSum = [];
  const entradas = notas.flatMap((n, i) => [{ nivel: 0, t: n.titulo, marca: `nota${i + 1}`, nota: i }, ...n.titulos.map((h) => ({ nivel: 1, t: h.t, marca: h.marca, nota: i, y: h.y }))]);
  if (comSum) {
    nSum = 1; let gasto = 0, limite = 610;
    for (const e of entradas) { const h = e.nivel ? 18 : 22; let quebra = false; if (gasto + h > limite) { nSum++; gasto = 0; limite = 730; quebra = true; } gasto += h; linhasSum.push({ e, quebra }); }
  }
  const ini = []; let pag = nSum;
  notas.forEach((n, i) => { ini[i] = pag + 1; pag += n.paginas; });
  const numero = (e) => (e.nivel ? ini[e.nota] + pagDe(e.y) : ini[e.nota]);
  const campoPag = (e) => `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGEREF ${e.marca} \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${numero(e)}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`;
  const secao = (cab, { ml = 850, mr = 850, top = 1020, bottom = 1020, header = 400, footer = 400 } = {}) => `<w:sectPr><w:headerReference w:type="default" r:id="${cab}"/><w:footerReference w:type="default" r:id="rRod"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${top}" w:right="${mr}" w:bottom="${bottom}" w:left="${ml}" w:header="${header}" w:footer="${footer}" w:gutter="0"/></w:sectPr>`;
  let corpo = '', idMarca = 100000;
  const cabs = [{ id: 'rCab0', bg: null }];
  if (comSum) {
    corpo += `<w:p><w:pPr><w:pStyle w:val="Rotulo"/></w:pPr><w:r><w:t>SUMÁRIO</w:t></w:r></w:p>`;
    corpo += `<w:p><w:pPr><w:pStyle w:val="Title"/></w:pPr><w:r><w:t xml:space="preserve">${xe(corta(titulo, 52))}</w:t></w:r></w:p>`;
    corpo += `<w:p><w:pPr><w:pStyle w:val="Legenda"/></w:pPr><w:r><w:t xml:space="preserve">${notas.length} notas · ${new Date().toLocaleDateString('pt-BR')}</w:t></w:r></w:p>`;
    for (const l of linhasSum) {
      const e = l.e;
      corpo += `<w:p><w:pPr><w:pStyle w:val="${e.nivel ? 'TOC2' : 'TOC1'}"/>${l.quebra ? '<w:pageBreakBefore/>' : ''}</w:pPr><w:hyperlink w:anchor="${e.marca}" w:history="1"><w:r><w:t xml:space="preserve">${xe(corta(e.t, e.nivel ? 78 : 66))}</w:t></w:r><w:r><w:tab/></w:r>${campoPag(e)}</w:hyperlink></w:p>`;
    }
    corpo += `<w:p><w:pPr><w:spacing w:line="20" w:lineRule="exact"/>${secao('rCab0')}</w:pPr></w:p>`;
  }
  notas.forEach((n, i) => {
    const cab = `rCab${i + 1}`; cabs.push({ id: cab, bg: n.bg });
    const id = ++idMarca;
    // título da nota na primeira linha (de 30 a 60 px), onde a folha tem a margem de cima: o texto começa nos mesmos 60 px
    corpo += `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:bookmarkStart w:id="${id}" w:name="nota${i + 1}"/><w:r><w:t xml:space="preserve">${xe(n.titulo)}</w:t></w:r><w:bookmarkEnd w:id="${id}"/></w:p>`;
    corpo += n.xml;
    const geo = { ml: Math.round((n.x0 + n.ml) * TW), mr: Math.round((PG_W - n.x0 - n.W + n.mr) * TW), top: TOPO * TW, bottom: Math.round((PG_H - TOPO - FAIXA) * TW), header: 0, footer: 180 };
    if (i + 1 < notas.length) corpo += `<w:p><w:pPr><w:spacing w:line="20" w:lineRule="exact"/>${secao(cab, geo)}</w:pPr></w:p>`;
    else corpo += secao(cab, geo);
  });
  est.cabs = cabs;
  return corpo;
}

function empacotarDocx({ titulo, corpo, est }) {
  const raiz = `${WNS} xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"`;
  const doc = `${XML}<w:document ${raiz}><w:body>${corpo}</w:body></w:document>`;
  const est2 = (id, nome, ppr, rpr, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/><w:basedOn w:val="Normal"/>${extra}<w:qFormat/><w:pPr>${ppr}</w:pPr><w:rPr>${rpr}</w:rPr></w:style>`;
  const exata = `<w:spacing w:before="0" w:after="0" w:line="${PASSO * TW}" w:lineRule="exact"/>`;
  const estilos = `${XML}<w:styles ${WNS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Calibri"/><w:color w:val="${TINTA_HEX}"/><w:sz w:val="${SZ_PADRAO}"/><w:szCs w:val="${SZ_PADRAO}"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:widowControl w:val="0"/>${exata}</w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:widowControl w:val="0"/>${exata}</w:pPr></w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>
${est2('Rotulo', 'Rotulo', '<w:spacing w:before="0" w:after="0" w:line="320" w:lineRule="exact"/>', '<w:b/><w:color w:val="E8600A"/><w:spacing w:val="30"/><w:sz w:val="20"/>')}
${est2('Title', 'Title', '<w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="E8600A"/></w:pBdr><w:spacing w:before="0" w:after="80" w:line="640" w:lineRule="exact"/>', '<w:b/><w:sz w:val="44"/>')}
${est2('Legenda', 'Legenda', '<w:spacing w:before="0" w:after="200" w:line="320" w:lineRule="exact"/>', '<w:color w:val="6B645D"/><w:sz w:val="20"/>')}
${est2('Heading1', 'heading 1', `${exata}<w:outlineLvl w:val="0"/>`, '<w:b/><w:color w:val="E8600A"/><w:sz w:val="28"/>', '<w:next w:val="Normal"/>')}
${est2('Heading2', 'heading 2', `${exata}<w:outlineLvl w:val="1"/>`, '', '<w:next w:val="Normal"/>')}
${est2('TOC1', 'toc 1', `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${LARG_TXT}"/></w:tabs><w:spacing w:before="0" w:after="0" w:line="440" w:lineRule="exact"/>`, '<w:b/><w:sz w:val="24"/>')}
${est2('TOC2', 'toc 2', `<w:tabs><w:tab w:val="right" w:leader="dot" w:pos="${LARG_TXT}"/></w:tabs><w:spacing w:before="0" w:after="0" w:line="360" w:lineRule="exact"/><w:ind w:left="340"/>`, '<w:color w:val="4A4540"/><w:sz w:val="21"/>')}
</w:styles>`;
  // listas como na folha: o texto a 30 px por nível; numeradas recomeçam do 1
  const nivelLista = (ord, l) => {
    const fmt = ord ? ['decimal', 'lowerLetter', 'lowerRoman'][l % 3] : 'bullet', txt = ord ? `%${l + 1}.` : ['•', '◦', '▪'][l % 3];
    return `<w:lvl w:ilvl="${l}"><w:start w:val="1"/><w:numFmt w:val="${fmt}"/><w:lvlText w:val="${txt}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${450 * (l + 1)}" w:hanging="300"/></w:pPr>${ord ? '' : '<w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>'}</w:lvl>`;
  };
  const abstrato = (id, ord) => `<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="hybridMultilevel"/>${Array.from({ length: 9 }, (_, l) => nivelLista(ord, l)).join('')}</w:abstractNum>`;
  const numeracao = `${XML}<w:numbering ${WNS}>${abstrato(0, false)}${abstrato(1, true)}${est.nums.map((n) => `<w:num w:numId="${n.id}"><w:abstractNumId w:val="${n.ord ? 1 : 0}"/>${n.ord ? `<w:lvlOverride w:ilvl="${n.nivel}"><w:startOverride w:val="1"/></w:lvlOverride>` : ''}</w:num>`).join('')}</w:numbering>`;
  const campo = (rpr) => `<w:r>${rpr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${rpr}<w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r>${rpr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${rpr}<w:t>1</w:t></w:r><w:r>${rpr}<w:fldChar w:fldCharType="end"/></w:r>`;
  const cinza = '<w:rPr><w:color w:val="6B645D"/><w:sz w:val="16"/></w:rPr>';
  const rod = `${XML}<w:ftr ${raiz}><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="exact"/><w:jc w:val="center"/></w:pPr><w:r>${cinza}<w:t xml:space="preserve">${xe(corta(titulo, 80))} · </w:t></w:r>${campo(cinza)}</w:p></w:ftr>`;
  // cabeçalhos: vazios por fora; dentro, a imagem das linhas do caderno atrás do texto, na página inteira
  const cabRels = [], arqCab = [];
  for (const [j, c] of est.cabs.entries()) {
    let dentro = '', rel = '';
    if (c.bg) {
      const nomeImg = `media/fundo${j}.png`;
      arqCab.push({ nome: 'word/' + nomeImg, dados: c.bg });
      rel = `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rFundo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${nomeImg}"/></Relationships>`;
      const z = 1;
      dentro = `<w:r><w:drawing>${ancora({ x: 0, y: 0, w: PG_W, h: PG_H, z, atras: true, relV: 'page', nome: 'Linhas do caderno', corpo: figura('rFundo', PG_W, PG_H, 900000 + j, 'Linhas do caderno') })}</w:drawing></w:r>`;
    }
    arqCab.push({ nome: `word/header${j}.xml`, dados: `${XML}<w:hdr ${raiz}><w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr>${dentro}</w:p></w:hdr>` });
    if (rel) arqCab.push({ nome: `word/_rels/header${j}.xml.rels`, dados: rel });
    cabRels.push(`<Relationship Id="${c.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header${j}.xml"/>`);
  }
  const agora = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  const rels = est.imgs.map((m) => `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${m.nome.slice(5)}"/>`).join('');
  const tipos = est.cabs.map((c, j) => `<Override PartName="/word/header${j}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>`).join('');
  return zipar([
    { nome: '[Content_Types].xml', dados: `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>${tipos}<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>` },
    { nome: '_rels/.rels', dados: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>` },
    { nome: 'docProps/core.xml', dados: `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(titulo)}</dc:title><dc:creator>Hangar da Turma</dc:creator><dc:language>pt-BR</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified></cp:coreProperties>` },
    { nome: 'word/document.xml', dados: doc },
    { nome: 'word/_rels/document.xml.rels', dados: `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rEst" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rConf" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rNum" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/>${cabRels.join('')}<Relationship Id="rRod" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>${rels}</Relationships>` },
    { nome: 'word/styles.xml', dados: estilos },
    { nome: 'word/settings.xml', dados: `${XML}<w:settings ${WNS}><w:defaultTabStop w:val="720"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>` },
    { nome: 'word/numbering.xml', dados: numeracao },
    ...arqCab,
    { nome: 'word/footer1.xml', dados: rod },
    ...est.imgs.map((m) => ({ nome: m.nome, dados: m.dados })),
  ], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
}

export async function gerarArquivo({ titulo = '', notas = [], formato = 'pdf', sumario = false, imagens = null, progresso = () => {} }) {
  if (!notas.length) throw new Error('nada para enviar');
  const cv = document.createElement('canvas');
  metricas.clear();
  const comSum = sumario && notas.length > 1;
  const qual = (i) => (notas.length > 1 ? `nota ${i + 1} de ${notas.length}` : 'nota');
  let saida, tit;
  if (formato === 'docx') {
    // Word: texto editável
    const est = { nums: [], imgs: [], idMarca: 0, z: 10, lista(ord, nivel) { if (!ord && nivel === 0 && this.bala) return this.bala; const id = this.nums.length + 1; this.nums.push({ id, ord, nivel }); if (!ord && nivel === 0) this.bala = id; return id; } };
    const lidas = [];
    for (const [i, n] of notas.entries()) {
      progresso(`Montando a ${qual(i)}…`); await pausa();
      lidas.push(await notaParaWord(n, i, imagens, cv, est));
    }
    tit = limpaTxt(titulo) || lidas[0].titulo;
    progresso('Montando o Word…'); await pausa();
    const corpo = montarDocx({ titulo: tit, notas: lidas, comSum, est });
    const paginas = (comSum ? 1 : 0) + lidas.reduce((s, n) => s + (n.paginas || 1), 0);
    saida = { blob: empacotarDocx({ titulo: tit, corpo, est }), paginas, editavel: true };
  } else {
    const retratos = [];
    for (const [i, n] of notas.entries()) {
      progresso(`Montando a ${qual(i)}…`); await pausa();
      retratos.push(await retratarNota(n, imagens, cv, (p, t) => progresso(`Montando a ${qual(i)}${t > 1 ? `, folha ${p} de ${t}` : ''}…`)));
    }
    const paginas = [], entradas = [];
    retratos.forEach((r, i) => {
      const ini = paginas.length;
      entradas.push({ nivel: 0, t: r.titulo, pag: ini, y: 0, nota: i });
      r.titulos.forEach((h, j) => entradas.push({ nivel: 1, t: h.t, pag: ini + h.fatia, y: h.y, nota: i, sub: j }));
      r.fatias.forEach((f, j) => paginas.push({ ...f, nota: i, primeira: j === 0, tituloNota: r.titulo }));
    });
    tit = limpaTxt(titulo) || retratos[0].titulo;
    saida = await montarPdf({ titulo: tit, paginas, entradas, comSum, nNotas: notas.length, cv, progresso });
  }
  cv.width = cv.height = 1;
  const nome = (tit.replace(/[\\/:*?"<>|\u0000-\u001F]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Caderno') + (formato === 'docx' ? '.docx' : '.pdf');
  return { ...saida, nome, sumario: comSum };
}
