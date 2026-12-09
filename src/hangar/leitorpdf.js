// Leitor de PDF para a tela dividida (PDF de Meus materiais de um lado, o caderno do outro).
// Usa o pdf.js (Mozilla, licença Apache 2.0), carregado só quando alguém abre um PDF pessoal.
// Diferente do leitor do Google Drive, este sabe em que página a pessoa está: abre na página guardada
// e avisa (aoMudarPagina) quando ela rola para outra, para o "Parei na pág." se preencher sozinho.
// Por cima de cada página vai a camada de texto do pdf.js (letras invisíveis no mesmo lugar das do desenho),
// para dar para marcar um trecho com o mouse ou o dedo, copiar e colar no caderno. PDF escaneado (foto) não tem texto.
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import trabalhador from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = trabalhador;

// caixa: elemento que rola; url: blob do PDF. Devolve { ir(pagina), total, folhas, fechar() } (folhas: as páginas, para a camada de marcação).
export async function abrirPdf(caixa, url, { pagina = 1, aoMudarPagina = () => {} } = {}) {
  const pdf = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
  const total = pdf.numPages;
  caixa.classList.add('lp');
  caixa.innerHTML = '';
  // tamanho de cada página já reservado (pela 1ª), para a rolagem não pular quando as páginas forem sendo desenhadas
  const p1 = await pdf.getPage(1), v1 = p1.getViewport({ scale: 1 }), prop = v1.height / v1.width;
  const folhas = [];
  for (let n = 1; n <= total; n++) {
    const f = document.createElement('div'); f.className = 'lp-folha'; f.dataset.n = n; f.style.aspectRatio = `1 / ${prop}`;
    f.dataset.prop = prop; f.innerHTML = `<span class="lp-num">${n}</span>`;
    caixa.appendChild(f); folhas.push(f);
  }
  const feitas = new Map(); // n -> largura em que foi desenhada
  let vivo = true;
  async function desenhar(n) {
    const f = folhas[n - 1], larg = Math.round(f.clientWidth);
    if (!vivo || !larg || feitas.get(n) === larg) return;
    feitas.set(n, larg);
    const pg = await pdf.getPage(n), base = pg.getViewport({ scale: 1 });
    const dpr = Math.min(window.devicePixelRatio || 1, 2), vp = pg.getViewport({ scale: (larg / base.width) * dpr });
    const cv = document.createElement('canvas'); cv.width = Math.floor(vp.width); cv.height = Math.floor(vp.height);
    f.style.aspectRatio = `${base.width} / ${base.height}`;
    if (+f.dataset.prop !== base.height / base.width) { f.dataset.prop = base.height / base.width; f.dispatchEvent(new Event('lp-tamanho')); } // a camada de marcação (marcapdf.js) acompanha
    await pg.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
    if (!vivo || feitas.get(n) !== larg) return;
    f.querySelector('canvas')?.remove(); f.prepend(cv);
    // camada de texto para selecionar e copiar (na escala da tela, sem o dpr)
    try {
      const vt = pg.getViewport({ scale: larg / base.width });
      const tl = document.createElement('div'); tl.className = 'textLayer';
      tl.style.setProperty('--scale-factor', String(vt.scale));
      const camada = new pdfjs.TextLayer({ textContentSource: pg.streamTextContent(), container: tl, viewport: vt });
      await camada.render();
      if (!vivo || feitas.get(n) !== larg) return;
      f.querySelector('.textLayer')?.remove(); f.insertBefore(tl, f.querySelector('.lp-num'));
    } catch { /* sem texto: a página continua só para ler */ }
  }
  const olho = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) desenhar(+e.target.dataset.n).catch(() => feitas.delete(+e.target.dataset.n)); }), { root: caixa, rootMargin: '600px 0px' });
  folhas.forEach((f) => olho.observe(f));
  // página atual = a que ocupa o meio da caixa
  let atual = 0, espera = 0;
  const medir = () => {
    const r = caixa.getBoundingClientRect(), meio = r.top + r.height / 3;
    const f = folhas.find((x) => { const b = x.getBoundingClientRect(); return b.bottom > meio; }) || folhas[total - 1];
    const n = +f.dataset.n; if (n !== atual) { atual = n; aoMudarPagina(n, total); }
  };
  caixa.addEventListener('scroll', () => { clearTimeout(espera); espera = setTimeout(medir, 250); }, { passive: true });
  // ao mudar a largura (arrastar a barra do meio, girar o celular), redesenha mantendo a mesma página à vista
  // (só a largura importa: mudar a altura, como quando a barra de marcação cresce, não mexe na rolagem)
  let largRo = 0;
  const ro = new ResizeObserver(() => { const w = Math.round(caixa.clientWidth); if (w === largRo) return; const primeira = !largRo; largRo = w; if (primeira) return; const n = atual || 1; feitas.clear(); folhas.forEach((f) => olho.unobserve(f)); folhas.forEach((f) => olho.observe(f)); ir(n, false); });
  ro.observe(caixa);
  function ir(n, avisar = true) {
    n = Math.max(1, Math.min(total, Math.round(+n || 1)));
    caixa.scrollTop = folhas[n - 1].offsetTop - caixa.offsetTop - 8;
    if (avisar) { atual = n; aoMudarPagina(n, total); } else atual = n;
  }
  requestAnimationFrame(() => ir(pagina, false));
  return { ir, total, folhas, fechar() { vivo = false; olho.disconnect(); ro.disconnect(); pdf.destroy(); } };
}
