// Vista explodida (explodida.html; no Hangar da Turma abre dentro da aba Voo › Vista explodida, com ?embed=1).
// Três modos: Explorar (clicar nas peças), Tutorial (peça a peça, por sistema) e Teste (reconhecer as peças).
// As aeronaves ficam em ./aeronaves (índice em indice.js); o desenho 3D é feito por código em <id>.modelo.js.
import '../embutido.js';
import { criarVisor } from './visor.js';
import { AERONAVES } from './aeronaves/indice.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const embutido = document.documentElement.classList.contains('embed');
const MODOS = [['explorar', 'Explorar'], ['tutorial', 'Tutorial'], ['teste', 'Teste']];
const VISTAS = [['iso', '3D'], ['lado', 'Lado'], ['frente', 'Frente'], ['cima', 'Cima']];
const N_TESTE = 10;
const ICO_CHEIA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';

const E = { aero: null, id: null, modo: 'explorar', sel: null, sis: null, nomes: false, passo: -1, teste: null, carregando: false };
let visor = null, passos = [];

const peca = (id) => E.aero?.partes.find((p) => p.id === id);
const sistema = (id) => E.aero?.sistemas.find((s) => s.id === id);
const doSistema = (id) => E.aero.partes.filter((p) => p.sis === id);
const embaralha = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };

// ---------- início ----------
function iniciar() {
  visor = criarVisor($('#cena'), { aoClicar: clicouNoModelo, aoExplodir: atualizarBarra });
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__vx = { visor, E }; // só para teste local
  $('#btCheia').innerHTML = ICO_CHEIA;
  $('#vistas').innerHTML = VISTAS.map(([k, n]) => `<button type="button" class="vx-hb" data-vista="${k}">${n}</button>`).join('');
  $('#aeronaves').innerHTML = AERONAVES.map((a) => `<button type="button" role="tab" data-aero="${a.id}" aria-selected="false"><b>${esc(a.curto)}</b><small>${esc(a.sub)}</small></button>`).join('');
  $('#modos').innerHTML = MODOS.map(([k, n]) => `<button type="button" role="tab" data-modo="${k}" aria-selected="false">${n}</button>`).join('');
  ligar();
  const [a, p] = (location.hash || '').slice(1).split('/');
  trocarAeronave(AERONAVES.some((x) => x.id === a) ? a : AERONAVES[0].id, p);
}

async function trocarAeronave(id, pecaInicial) {
  if (E.carregando || (id === E.id && !pecaInicial)) return;
  if (id === E.id && peca(pecaInicial)) { E.modo = 'explorar'; aplicarModo(); selecionar(pecaInicial); return; }
  E.carregando = true;
  $('#carregando').hidden = false; $('#carregando').textContent = 'Montando a aeronave…';
  document.querySelectorAll('#aeronaves button').forEach((b) => b.setAttribute('aria-selected', b.dataset.aero === id));
  try {
    const mod = (await AERONAVES.find((a) => a.id === id).carregar()).default;
    await new Promise((r) => requestAnimationFrame(() => r()));
    const objs = mod.construir();
    const faltam = mod.partes.filter((p) => !objs[p.id]).map((p) => p.id);
    if (faltam.length) console.warn('Vista explodida: peças sem desenho', faltam);
    E.aero = mod; E.id = id; E.sel = null; E.sis = null; E.passo = -1; E.teste = null;
    visor.carregar(mod.partes.filter((p) => objs[p.id]).map((p) => ({ id: p.id, nome: p.nome, curto: p.curto, sis: p.sis, obj: objs[p.id] })), { sobe: mod.sobe });
    passos = [];
    for (const s of mod.sistemas) { passos.push({ sis: s.id }); for (const p of doSistema(s.id)) passos.push({ peca: p.id }); }
    $('#carregando').hidden = true;
    $('#aviso').textContent = mod.aviso || '';
    $('#rgExplodir').value = 0;
    visor.nomes(E.nomes);
    if (pecaInicial && peca(pecaInicial)) { E.modo = 'explorar'; selecionar(pecaInicial); }
    else { aplicarModo(); }
  } catch (e) {
    console.error(e);
    $('#carregando').textContent = 'Não foi possível montar esta aeronave. Recarregue a página.';
  }
  E.carregando = false;
  atualizarBarra(); marcarModo();
}

// ---------- ações ----------
function gravarHash() { try { history.replaceState(null, '', '#' + E.id + (E.sel && E.modo === 'explorar' ? '/' + E.sel : '')); } catch {} }
function selecionar(id, { voar = true } = {}) {
  E.sel = id && peca(id) ? id : null;
  if (E.sel) { E.sis = null; visor.filtrar(null); }
  visor.selecionar(E.sel, { voar });
  if (!E.sel && E.sis) visor.filtrar(E.sis);
  gravarHash(); painel();
}
function filtrarSistema(id) {
  E.sis = id === E.sis ? null : id; E.sel = null;
  visor.selecionar(null, { voar: false }); visor.filtrar(E.sis); visor.enquadrar(null);
  gravarHash(); painel();
}
function vizinha(d) {
  const l = E.aero.partes, i = l.findIndex((p) => p.id === E.sel);
  selecionar(l[(i + d + l.length) % l.length].id);
}
function irPasso(i) {
  E.passo = Math.max(-1, Math.min(passos.length, i));
  const p = passos[E.passo];
  if (!p) { E.sel = null; visor.filtrar(null); visor.selecionar(null, { voar: false }); visor.enquadrar(null); }
  else if (p.sis) { E.sel = null; visor.selecionar(null, { voar: false }); visor.filtrar(p.sis); visor.enquadrar(null); }
  else { E.sel = p.peca; visor.filtrar(null); visor.selecionar(p.peca); }
  painel();
}
function aplicarModo() {
  E.sel = null; E.sis = null; E.passo = -1; E.teste = null;
  visor.filtrar(null); visor.selecionar(null, { voar: false }); visor.dicas(E.modo !== 'teste'); visor.nomes(E.modo !== 'teste' && E.nomes);
  marcarModo(); gravarHash(); painel();
}
function marcarModo() {
  document.querySelectorAll('#modos button').forEach((b) => b.setAttribute('aria-selected', b.dataset.modo === E.modo));
  $('#btNomes').disabled = E.modo === 'teste';
  $('#btNomes').setAttribute('aria-pressed', E.nomes && E.modo !== 'teste');
}
function atualizarBarra() {
  const t = visor.t;
  $('#btExplodir').textContent = t > 0.5 ? 'Montar' : 'Explodir';
  if (document.activeElement !== $('#rgExplodir')) $('#rgExplodir').value = Math.round(t * 100);
}
function clicouNoModelo(id) {
  if (!E.aero) return;
  if (E.modo === 'explorar') { if (id || E.sel) selecionar(id); return; }
  if (E.modo === 'tutorial') { const i = passos.findIndex((p) => p.peca === id); if (id && i >= 0) irPasso(i); return; }
  const T = E.teste;
  if (T && T.tipo === 'onde' && !T.resp && id) responder(id);
}

// ---------- teste ----------
function comecarTeste(tipo) {
  const base = E.aero.partes.filter((p) => !E.teste?.sis || p.sis === E.teste.sis);
  E.teste = { tipo, sis: E.teste?.sis || null, fila: embaralha(base).slice(0, Math.min(N_TESTE, base.length)).map((p) => p.id), i: 0, acertos: 0, resp: null, alts: [] };
  visor.filtrar(null); proximaPergunta(true);
}
function proximaPergunta(primeira) {
  const T = E.teste; if (!primeira) T.i++;
  T.resp = null;
  if (T.i >= T.fila.length) {
    const chave = `vx-teste-${E.id}-${T.tipo}`; let melhor = 0;
    try { melhor = +localStorage.getItem(chave) || 0; if (T.acertos > melhor) localStorage.setItem(chave, T.acertos); } catch {}
    T.fim = true; T.melhor = Math.max(melhor, T.acertos);
    visor.selecionar(null, { voar: false }); visor.enquadrar(null); painel(); return;
  }
  const certa = peca(T.fila[T.i]);
  if (T.tipo === 'qual') {
    const mesmos = embaralha(E.aero.partes.filter((p) => p.sis === certa.sis && p.id !== certa.id)), outros = embaralha(E.aero.partes.filter((p) => p.sis !== certa.sis));
    T.alts = embaralha([certa, ...[...mesmos.slice(0, 2), ...outros].slice(0, 3)]).map((p) => p.id);
    visor.selecionar(certa.id);
  } else { visor.selecionar(null, { voar: false }); visor.enquadrar(null); }
  painel();
}
function responder(id) {
  const T = E.teste, certa = T.fila[T.i];
  T.resp = { escolhida: id, ok: id === certa };
  if (T.resp.ok) T.acertos++;
  visor.selecionar(certa);
  painel();
}

// ---------- painel ----------
const selo = (s) => `<span class="vx-selo" style="--c:${s.cor}"><i></i>${esc(s.nome)}</span>`;
const ficha = (l) => (l?.length ? `<dl class="vx-ficha">${l.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '');
function corpoPeca(p) {
  return `${selo(sistema(p.sis))}
    <h2>${esc(p.nome)}</h2>
    <div class="vx-bloco"><h4>O que é</h4><p>${esc(p.oque)}</p></div>
    <div class="vx-bloco"><h4>Para que serve</h4><p>${esc(p.funcao)}</p></div>
    ${p.prevoo?.length ? `<div class="vx-bloco vx-prevoo"><h4>No pré-voo</h4><ul>${p.prevoo.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${p.atencao ? `<div class="vx-bloco vx-atencao"><h4>Atenção</h4><p>${esc(p.atencao)}</p></div>` : ''}
    ${ficha(p.dados)}
    ${p.fonte ? `<p class="vx-fonte">Fonte: ${esc(p.fonte)}</p>` : ''}`;
}
function listaPecas(so) {
  const A = E.aero; let n = 0; const num = new Map(A.partes.map((p, i) => [p.id, i + 1]));
  return `<ul class="vx-lista">${A.sistemas.filter((s) => !so || s.id === so).map((s) => `${so ? '' : `<li class="vx-grupo">${esc(s.nome)}</li>`}${doSistema(s.id).map((p) => `<li><button type="button" class="vx-item" data-peca="${p.id}" style="--c:${s.cor}"><i></i><span>${esc(p.nome)}</span><b>${String(num.get(p.id)).padStart(2, '0')}</b></button></li>`).join('')}`).join('')}</ul>`;
}
const TELAS = {
  explorar() {
    const A = E.aero;
    if (E.sel) {
      const p = peca(E.sel), i = A.partes.indexOf(p);
      return `<div class="vx-cartao vx-peca">
        <div class="vx-peca-topo"><button type="button" class="vx-voltar" data-acao="fechar">← Todas as peças</button><span class="vx-passo">${i + 1} de ${A.partes.length}</span></div>
        ${corpoPeca(p)}
        <div class="vx-nav"><button type="button" data-acao="ant">← Anterior</button><button type="button" class="pri" data-acao="prox">Próxima →</button></div>
      </div>`;
    }
    const s = E.sis && sistema(E.sis);
    return `<div class="vx-cartao">
        <span class="rotulo">Aeronave</span><h2>${esc(A.nome)}</h2><p>${esc(A.resumo)}</p>${ficha(A.ficha)}
      </div>
      <div class="vx-cartao">
        <h3>Sistemas e peças</h3>
        <div class="vx-sis">${A.sistemas.map((x) => `<button type="button" class="vx-chip" data-sis="${x.id}" aria-pressed="${x.id === E.sis}" style="--c:${x.cor}"><i></i>${esc(x.nome)} <small>${doSistema(x.id).length}</small></button>`).join('')}</div>
        ${s ? `<p class="vx-sis-txt" style="--c:${s.cor}">${esc(s.texto)}</p>` : ''}
        ${listaPecas(E.sis)}
      </div>
      ${A.fontes ? `<p class="vx-fonte">Fontes: ${esc(A.fontes)}</p>` : ''}`;
  },
  tutorial() {
    const A = E.aero, p = passos[E.passo], total = passos.length;
    if (E.passo < 0) {
      return `<div class="vx-cartao">
        <span class="rotulo">Tutorial guiado</span><h2>${esc(A.curto)}, peça por peça</h2>
        <p>São ${A.partes.length} peças em ${A.sistemas.length} sistemas, na ordem em que as coisas acontecem: do motor ao rotor, depois a cauda, os comandos e o resto. Em cada peça: o que é, para que serve e o que conferir.</p>
        <button type="button" class="pri" data-acao="tut-ir" data-i="0">▶ Começar</button>
        <h3>Ou vá direto a um sistema</h3>
        <ul class="vx-cap">${A.sistemas.map((s) => `<li><button type="button" data-acao="tut-ir" data-i="${passos.findIndex((x) => x.sis === s.id)}" class="vx-item" style="--c:${s.cor}"><i></i><span>${esc(s.nome)}</span><small>${doSistema(s.id).length} peças</small></button></li>`).join('')}</ul>
      </div>`;
    }
    if (E.passo >= total) {
      return `<div class="vx-cartao"><span class="rotulo">Tutorial guiado</span><h2>Fim do tutorial</h2><p>Você passou por todas as ${A.partes.length} peças do ${esc(A.curto)}. Que tal conferir o que ficou?</p>
        <div class="vx-nav"><button type="button" data-acao="tut-ir" data-i="-1">Recomeçar</button><button type="button" class="pri" data-acao="modo-teste">Fazer o teste →</button></div></div>`;
    }
    const barra = `<div class="vx-peca-topo"><button type="button" class="vx-voltar" data-acao="tut-ir" data-i="-1">← Início do tutorial</button><span class="vx-passo">${E.passo + 1} de ${total}</span></div><div class="vx-prog"><i style="width:${((E.passo + 1) / total) * 100}%"></i></div>`;
    const nav = `<div class="vx-nav"><button type="button" data-acao="tut-ir" data-i="${E.passo - 1}">← Anterior</button><button type="button" class="pri" data-acao="tut-ir" data-i="${E.passo + 1}">${E.passo + 1 >= total ? 'Concluir' : 'Próxima →'}</button></div>`;
    if (p.sis) {
      const s = sistema(p.sis), l = doSistema(s.id);
      return `<div class="vx-cartao">${barra}<span class="rotulo">Sistema ${A.sistemas.indexOf(s) + 1} de ${A.sistemas.length}</span><h2>${esc(s.nome)}</h2><p>${esc(s.texto)}</p>
        <p class="vx-fonte">No desenho, as peças deste sistema ficam em destaque. São ${l.length}: ${esc(l.map((x) => x.curto).join(', '))}.</p>${nav}</div>`;
    }
    return `<div class="vx-cartao vx-peca">${barra}${corpoPeca(peca(p.peca))}${nav}</div>`;
  },
  teste() {
    const A = E.aero, T = E.teste;
    if (!T || !T.fila) {
      const so = T?.sis || null;
      const melhor = (tipo) => { try { const m = +localStorage.getItem(`vx-teste-${E.id}-${tipo}`) || 0; return m ? ` · seu melhor: ${m}/${N_TESTE}` : ''; } catch { return ''; } };
      return `<div class="vx-cartao">
        <span class="rotulo">Teste</span><h2>Você reconhece as peças do ${esc(A.curto)}?</h2>
        <p>${N_TESTE} perguntas sorteadas. Pode girar e explodir o desenho à vontade.</p>
        <div class="vx-sis"><button type="button" class="vx-chip" data-tsis="" aria-pressed="${!so}">Todos os sistemas</button>${A.sistemas.map((x) => `<button type="button" class="vx-chip" data-tsis="${x.id}" aria-pressed="${x.id === so}" style="--c:${x.cor}"><i></i>${esc(x.nome)}</button>`).join('')}</div>
        <div class="vx-tipos">
          <button type="button" data-acao="teste" data-tipo="qual"><b>Que peça é esta?</b><small>O desenho destaca uma peça e você escolhe o nome${melhor('qual')}</small></button>
          <button type="button" data-acao="teste" data-tipo="onde"><b>Onde fica?</b><small>Eu digo o nome e você toca na peça no desenho${melhor('onde')}</small></button>
        </div>
      </div>`;
    }
    if (T.fim) {
      const n = T.fila.length, pc = Math.round((T.acertos / n) * 100);
      return `<div class="vx-cartao"><span class="rotulo">Resultado</span><div class="vx-nota">${T.acertos}/${n}</div>
        <p>${pc >= 90 ? 'Excelente. Você conhece a aeronave.' : pc >= 70 ? 'Bom resultado. Reveja no tutorial as que errou.' : 'Vale passar pelo tutorial de novo e repetir o teste.'}${T.melhor > T.acertos ? ` Seu melhor até aqui: ${T.melhor}/${n}.` : ''}</p>
        <div class="vx-nav"><button type="button" data-acao="teste-sair">Voltar</button><button type="button" class="pri" data-acao="teste" data-tipo="${T.tipo}">Repetir</button></div></div>`;
    }
    const certa = peca(T.fila[T.i]);
    const placar = `<div class="vx-placar"><span>Pergunta ${T.i + 1} de ${T.fila.length}</span><span>${T.acertos} certa${T.acertos === 1 ? '' : 's'}</span></div><div class="vx-prog"><i style="width:${((T.i + (T.resp ? 1 : 0)) / T.fila.length) * 100}%"></i></div>`;
    const res = T.resp ? `<div class="vx-res ${T.resp.ok ? 'ok' : 'no'}"><b>${T.resp.ok ? 'Certo.' : `${T.resp.escolhida ? 'Não. ' : ''}${T.tipo === 'onde' ? `${T.resp.escolhida ? `Você tocou em: ${esc(peca(T.resp.escolhida).nome)}. ` : ''}A peça está em destaque.` : `É: ${esc(certa.nome)}.`}`}</b> ${esc(certa.funcao)}</div>
      <div class="vx-nav"><button type="button" data-acao="teste-sair">Sair do teste</button><button type="button" class="pri" data-acao="teste-prox">${T.i + 1 >= T.fila.length ? 'Ver resultado' : 'Próxima →'}</button></div>` : '';
    if (T.tipo === 'qual') {
      return `<div class="vx-cartao">${placar}<p class="vx-perg">Que peça é esta?</p>
        <div class="vx-alts">${T.alts.map((id) => `<button type="button" class="vx-alt ${T.resp ? (id === certa.id ? 'certa' : id === T.resp.escolhida ? 'errada' : 'apagada') : ''}" data-resp="${id}" ${T.resp ? 'disabled' : ''}>${esc(peca(id).nome)}</button>`).join('')}</div>${res}</div>`;
    }
    return `<div class="vx-cartao">${placar}<span class="rotulo">Toque no desenho em</span><p class="vx-perg">${esc(certa.nome)}</p>
      ${T.resp ? res : `<p>Gire, aproxime ou exploda o desenho para achar. <button type="button" class="vx-voltar" data-acao="teste-pular">Não sei, mostrar</button></p>`}</div>`;
  },
};
function painel() {
  if (!E.aero) return;
  const el = $('#painel');
  el.innerHTML = TELAS[E.modo]();
  el.scrollTop = 0;
}

// ---------- ligações ----------
function telaCheia() {
  const g = $('#grade');
  if (document.fullscreenElement) { document.exitFullscreen(); return; }
  if (g.classList.contains('cheia')) { g.classList.remove('cheia'); return; }
  if (!embutido) { g.classList.add('cheia'); return; }
  const abrir = () => window.open(location.pathname + location.hash, '_blank', 'noopener');
  if (g.requestFullscreen) g.requestFullscreen().catch(abrir); else abrir();
}
function ligar() {
  $('#aeronaves').addEventListener('click', (e) => { const b = e.target.closest('[data-aero]'); if (b) trocarAeronave(b.dataset.aero); });
  $('#modos').addEventListener('click', (e) => { const b = e.target.closest('[data-modo]'); if (b && E.aero && b.dataset.modo !== E.modo) { E.modo = b.dataset.modo; aplicarModo(); } });
  $('#vistas').addEventListener('click', (e) => { const b = e.target.closest('[data-vista]'); if (b) visor.vista(b.dataset.vista); });
  $('#btCheia').addEventListener('click', telaCheia);
  document.addEventListener('fullscreenchange', () => $('#grade').classList.toggle('cheia', !!document.fullscreenElement));
  $('#btExplodir').addEventListener('click', () => visor.explodir(visor.t > 0.5 ? 0 : 1));
  $('#rgExplodir').addEventListener('input', (e) => visor.explodir(e.target.value / 100, { anim: false }));
  $('#btNomes').addEventListener('click', () => { E.nomes = !E.nomes; visor.nomes(E.nomes); marcarModo(); });
  $('#btEnquadrar').addEventListener('click', () => visor.enquadrar(E.sel));
  $('#painel').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.peca) { selecionar(b.dataset.peca); if (window.matchMedia('(max-width: 899px)').matches) $('#cena').scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (b.dataset.sis) { filtrarSistema(b.dataset.sis); return; }
    if ('tsis' in b.dataset) { E.teste = { sis: b.dataset.tsis || null }; painel(); return; }
    if (b.dataset.resp) { responder(b.dataset.resp); return; }
    const a = b.dataset.acao;
    if (a === 'fechar') selecionar(null);
    else if (a === 'ant') vizinha(-1);
    else if (a === 'prox') vizinha(1);
    else if (a === 'tut-ir') irPasso(+b.dataset.i);
    else if (a === 'modo-teste') { E.modo = 'teste'; aplicarModo(); }
    else if (a === 'teste') comecarTeste(b.dataset.tipo);
    else if (a === 'teste-prox') proximaPergunta();
    else if (a === 'teste-pular') responder(null);
    else if (a === 'teste-sair') aplicarModo();
  });
  window.addEventListener('hashchange', () => { const [a, p] = (location.hash || '').slice(1).split('/'); if (AERONAVES.some((x) => x.id === a) && (a !== E.id || (p && p !== E.sel))) trocarAeronave(a, p); });
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea, select')) return;
    if (e.key === 'Escape') { if ($('#grade').classList.contains('cheia') && !document.fullscreenElement) $('#grade').classList.remove('cheia'); else if (E.modo === 'explorar' && E.sel) selecionar(null); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const d = e.key === 'ArrowRight' ? 1 : -1;
      if (E.modo === 'explorar' && E.sel) vizinha(d); else if (E.modo === 'tutorial' && E.passo >= 0) irPasso(E.passo + d);
    }
  });
}

iniciar();
