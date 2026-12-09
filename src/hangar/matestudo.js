// Aba Estudo › Materiais (reorganizada em 04/12/2026, a pedido do Juan): os PDFs por ASSUNTO, e não mais por origem,
// com a marcação de cada um: estudando, estudado ou fora do plano. O que está "estudando" fica fixo no topo, com a
// página em que parou. A marcação é de cada pessoa e fica em gastosMembros/{uid}.mat = { chave: { s, em, p } }
// (s: 'e' estudando, 'f' estudado, 'n' fora do meu plano; em: data; p: página em que parou).
// As chaves são as do DRIVE (materiais.js); material acrescentado pela turma usa 'x' + id do documento.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const dBR = (iso) => (iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '');

// leg = seção antiga (campo `secao` dos materiais acrescentados pela turma; as regras do banco só aceitam esses nomes)
const GRUPOS = [
  { id: 'manobras', nome: 'Manobras e procedimentos de voo', leg: 'eacar', txt: 'O que se faz na cabine: manobras, checklists e emergências, como a escola ensina.',
    itens: [
      ['eacarmanobras', 'Manual de Manobras da EACAR, edição revisada', '126 páginas. Cada manobra do curso, passo a passo.'],
      ['eacarproc', 'Manual de Procedimentos Operacionais', 'Manobras e padrões da escola, versão para alunos.'],
      ['eacaraprox', 'Procedimento de aproximação normal (R22)', ''],
      ['eacaremerg', 'Procedimentos de emergência do R22', ''],
      ['eacarpre', 'Checklist de pré-voo externo do R22', ''],
      ['eacaracio', 'Checklist de acionamento e corte do R22', ''],
    ],
    antigos: [['eacarman', 'Manual de Manobras R22 (Otavio Rosa e Rudi Barlem), edição anterior']] },
  { id: 'r22', nome: 'R22: manual, limites e peso', txt: 'O manual de voo da aeronave e o que vem junto dele.',
    itens: [
      ['eacarpoh27', 'POH R22 Beta II 2026/2027, tradução da EACAR', 'O manual de voo em português.'],
      ['r22poh', 'POH R22, original da Robinson (fev/2024)', 'Em inglês. É o que vale se houver dúvida na tradução.'],
      ['r22br', 'Suplemento Brasileiro do POH do R22', ''],
      ['eacarpeso', 'Peso e balanceamento do PR-HNE, passo a passo', ''],
    ],
    antigos: [['eacarpoh', 'POH R22: tradução para alunos (EACAR, 2026), edição anterior']] },
  { id: 'sn', nome: 'Avisos de segurança da Robinson (Safety Notices)', leg: 'sn', txt: 'Os avisos que a Robinson publica sobre os acidentes mais comuns do R22.',
    itens: [['eacarsn', 'Safety Notices em português (EACAR)', '19 avisos ilustrados, num arquivo só.']], sn: true },
  { id: 'regras', nome: 'Regulamentos e tráfego aéreo',
    itens: [
      ['ica10012', 'ICA 100-12: regras do ar (DECEA)', ''],
      ['ica1004', 'ICA 100-4: regras para helicópteros (DECEA)', ''],
      ['rbac67', 'RBAC 67: certificado médico (CMA)', ''],
      ['is141', 'IS 141-007: programas de instrução (ANAC)', ''],
    ] },
  { id: 'fonia', nome: 'Fonia e plano de voo',
    itens: [
      ['eacarfpl', 'Guia de Plano de Voo no FPL BR (EACAR)', 'Material urgente da escola, conferido em 30/11/2026.'],
      ['planovoo', 'Plano de voo', ''],
      ['mca10016', 'MCA 100-16: fraseologia (DECEA, 2025)', ''],
      ['eacarfonia', 'Roteiro de fonia do circuito SISY', ''],
    ] },
  { id: 'met', nome: 'Meteorologia', itens: [['codmet', 'Códigos meteorológicos (METAR, TAF)', '']] },
  { id: 'teoria', nome: 'Teoria de voo e conhecimentos técnicos', leg: 'essenciais',
    itens: [
      ['delanir', 'Delanir: apostila PPH/PCH (aluno)', ''],
      ['resumao', 'Resumão Piloto Privado', ''],
      ['faa6', 'FAA Helicopter Flying Handbook, cap. 6: peso e balanceamento', 'Em inglês.'],
      ['faa7', 'FAA Helicopter Flying Handbook, cap. 7: desempenho', 'Em inglês.'],
    ] },
  { id: 'esquilo', nome: 'Esquilo (2º momento)', leg: 'esquilo', txt: 'Livro comprado pela turma: uso só entre nós.',
    itens: [['dominio', 'Livro Domínio da Máquina: emergências do Esquilo AS350/H125 (Cmte Deccache, 2024)', '']] },
  { id: 'outros', nome: 'Outros, acrescentados pela turma', leg: 'outros', itens: [] },
];
const DOCS = [['contrato', 'Contrato 089/2026 (CBMERJ x EACAR), assinado'], ['edital', 'Edital 34 da SENASP e anexos: Termo de Referência, ETP e IMR']];

let filtro = 'todos', busca = '';

// lista única de materiais: { k, t, d, link, grupo, extra? }
function catalogo({ ARQ, SN, mats, linkSeguro, uid }) {
  return GRUPOS.map((g) => {
    const itens = g.itens.map(([k, t, d]) => ({ k, t, d, link: ARQ[k] || '' }));
    if (g.sn) for (const [k, cod, t] of SN || []) itens.push({ k, t: `${cod} · ${t}`, d: '', link: ARQ[k] || '' });
    for (const m of (mats || []).filter((x) => x.secao === g.leg)) itens.push({ k: 'x' + m.id, t: m.titulo, d: m.nome ? `Acrescentado por ${m.nome}` : '', link: linkSeguro(m.link) || '', extra: m.id, meu: m.autor === uid });
    return { ...g, itens };
  }).filter((g) => g.itens.length);
}
const estado = (membro, k) => membro?.mat?.[k]?.s || '';
function contar(grupos, membro) {
  const c = { plano: 0, f: 0, e: 0, falta: 0, n: 0, todos: 0 };
  for (const g of grupos) for (const i of g.itens) {
    const s = estado(membro, i.k); c.todos++;
    if (s === 'n') { c.n++; continue; }
    c.plano++; if (s === 'f') c.f++; else if (s === 'e') c.e++; else c.falta++;
  }
  return c;
}

const abrir = (i, rotulo, classe = 'mt-tit') => (i.link ? `<a class="${classe}" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">${rotulo}</a>` : `<span class="${classe} sub">${rotulo}</span>`);
function linha(i, membro) {
  const s = estado(membro, i.k), m = membro?.mat?.[i.k];
  const nota = s === 'f' ? `Estudado em ${dBR(m.em)}` : s === 'e' ? `Estudando desde ${dBR(m.em)}${m.p ? ` · parei na pág. ${m.p}` : ''}` : s === 'n' ? 'Fora do meu plano de estudo' : '';
  return `<li class="mt-item${s ? ' mt-' + s : ''}" data-st="${s || 'falta'}" data-busca="${esc(semAcento(i.t + ' ' + i.d))}">
    <i class="mt-marca" aria-hidden="true">${s === 'f' ? '✓' : s === 'e' ? '▶' : ''}</i>
    <div class="mt-tx">${abrir(i, esc(i.t))}${i.d || nota ? `<span class="sub">${esc([i.d, nota].filter(Boolean).join(' · '))}</span>` : ''}</div>
    <div class="mt-acoes">${s === 'n' ? `<button type="button" class="mt-b" data-mt="${esc(i.k)}" data-s="">Voltar ao plano</button>` : `
      ${i.link ? `<button type="button" class="mt-b mt-cad" data-mtdiv="${esc(i.k)}" title="Abre o material de um lado e o seu caderno do outro">📝 Com caderno</button>` : ''}
      <button type="button" class="mt-b" data-mt="${esc(i.k)}" data-s="e" aria-pressed="${s === 'e'}">Estudando</button>
      <button type="button" class="mt-b mt-ok" data-mt="${esc(i.k)}" data-s="f" aria-pressed="${s === 'f'}">✓ Estudado</button>
      ${s ? '' : `<button type="button" class="mt-x" data-mt="${esc(i.k)}" data-s="n" title="Não conta no que falta estudar">não vou estudar</button>`}`}
      ${i.meu ? `<button type="button" class="mini fantasma" data-matdel="${esc(i.extra)}" aria-label="Tirar ${esc(i.t)} da lista da turma">×</button>` : ''}</div>
  </li>`;
}

export function telaMateriais(ctx) {
  const { membro, ARQ, DRIVE_PASTA } = ctx, grupos = catalogo(ctx), c = contar(grupos, membro);
  const agora = grupos.flatMap((g) => g.itens.filter((i) => estado(membro, i.k) === 'e').map((i) => ({ ...i, g: g.nome })));
  const pc = c.plano ? Math.round((c.f / c.plano) * 100) : 0;
  const chip = (k, n, q) => `<button type="button" class="chip" data-mtf="${k}" aria-pressed="${filtro === k}">${n} <b>${q}</b></button>`;
  return `<div class="cab"><h2>Materiais</h2><span class="selo ${c.falta + c.e ? 'la' : 'ok'}">${c.f} de ${c.plano} estudados</span></div>
  <div class="caixa mt-resumo">
    <div class="mt-num"><b>${c.falta + c.e}</b><span>${c.falta + c.e === 1 ? 'material falta' : 'materiais faltam'} para fechar o seu plano${c.e ? ` (${c.e} em andamento)` : ''}</span></div>
    <div class="barra" role="img" aria-label="${pc}% estudado"><i style="width:${pc}%"></i></div>
    <div class="mt-filtros"><div class="chips">${chip('todos', 'Tudo', c.todos)}${chip('falta', 'Falta estudar', c.falta)}${chip('e', 'Estudando', c.e)}${chip('f', 'Estudados', c.f)}</div>
      <input id="mtBusca" type="search" placeholder="Buscar pelo nome: manual, POH, fonia..." aria-label="Buscar material" value="${esc(busca)}" autocomplete="off"></div>
    <p class="sub">Só você vê a sua marcação. Os PDFs abrem no Google Drive; se ele pedir acesso, use a mesma conta Google daqui.</p>
  </div>
  <div class="caixa destaque mt-agora"><div class="rotulo">Estudando agora</div>
    ${agora.length ? agora.map((i) => `<div class="mt-agora-item">
        <div class="mt-tx"><b>${esc(i.t)}</b><span class="sub">${esc(i.g)} · desde ${dBR(membro.mat[i.k].em)}</span></div>
        <label class="mt-pag">Parei na pág.<input type="number" inputmode="numeric" min="1" max="9999" data-mtpag="${esc(i.k)}" value="${esc(membro.mat[i.k].p || '')}" aria-label="Página em que parei em ${esc(i.t)}"></label>
        ${abrir(i, '📖 Abrir', 'btn pri')}${i.link ? `<button type="button" class="pri" data-mtdiv="${esc(i.k)}" title="Abre o material de um lado e o seu caderno do outro">📝 Abrir com caderno</button>` : ''}<button type="button" data-mt="${esc(i.k)}" data-s="f">✓ Terminei</button></div>`).join('')
    : '<p class="sub">Nada marcado. Toque em <b>Estudando</b> no material que você está lendo: ele fica fixo aqui em cima, com a página em que você parou, e aparece também no Início. Em <b>📝 Com caderno</b> a tela se divide: o material de um lado e o seu caderno de anotações do outro.</p>'}
  </div>
  <div id="mtGrupos">${grupos.map((g) => { const cg = contar([g], membro); return `<div class="caixa mt-grupo" data-grupo="${g.id}">
      <div class="cab"><h3>${esc(g.nome)}</h3><span class="selo ${cg.plano && cg.f === cg.plano ? 'ok' : 'la'}">${cg.f}/${cg.plano}</span></div>
      ${g.txt ? `<p class="sub">${esc(g.txt)}</p>` : ''}
      <ul class="mt-lista">${g.itens.map((i) => linha(i, membro)).join('')}</ul>
      ${g.antigos?.length ? `<details class="mt-antigos"><summary>Edições anteriores (${g.antigos.length})</summary><div class="links">${g.antigos.map(([k, t]) => (ARQ[k] ? `<a class="pdf" href="${esc(ARQ[k])}" target="_blank" rel="noopener">📄 ${esc(t)}</a>` : '')).join('')}</div></details>` : ''}
    </div>`; }).join('')}
    <p class="sub" id="mtVazio" hidden>Nenhum material com esse filtro.</p></div>
  <div class="caixa"><h3>Documentos do curso</h3><div class="links">${DOCS.map(([k, t]) => (ARQ[k] ? `<a class="pdf" href="${esc(ARQ[k])}" target="_blank" rel="noopener">📄 ${esc(t)}</a>` : '')).join('')}</div>
    <p class="sub">O resumo do que a escola deve fazer, o que é nosso e os prazos está na aba <a href="#contrato" data-ir="contrato">Contrato</a>. Os cartões de checklist, para marcar item a item, estão em <a href="#checklists" data-ir="checklists">Checklists</a>.</p></div>
  <div class="caixa"><h3>Acrescentar material</h3><p class="sub">Coloque o arquivo no seu Google Drive (ou em outro site), copie o link de compartilhamento e cole aqui. Ele aparece na hora para a turma. No Drive, deixe o arquivo como "Qualquer pessoa com o link".</p>
    <form id="fMat" class="form"><label class="largo">Título<input id="mTit" required data-m="texto" maxlength="120" placeholder="Ex.: Resumo de autorrotação do Meira"></label>
      <label>Assunto<select id="mSec"><option value="eacar">Manobras e material da escola</option><option value="essenciais">Teoria e conhecimentos técnicos</option><option value="sn">Safety Notices</option><option value="esquilo">Esquilo</option><option value="outros">Outros</option></select></label>
      <label>Link<input id="mLink" required type="url" maxlength="1000" autocomplete="off" spellcheck="false" placeholder="https://drive.google.com/..."></label>
      <div class="largo linha-acao"><button class="pri" type="submit">Acrescentar</button><span class="sub" id="mMsg"></span></div></form></div>
  <div class="caixa"><h3>Pasta completa</h3><div class="links">${DRIVE_PASTA ? `<a class="pdf" href="https://drive.google.com/drive/folders/${DRIVE_PASTA}" target="_blank" rel="noopener">📁 Abrir a pasta no Google Drive</a>` : ''}<a href="explodida.html" target="_blank" rel="noopener">Vista explodida (R22 e AW169)</a></div></div>`;
}

// esconde o que não bate com o filtro e com a busca (sem redesenhar, para não perder o que está sendo digitado)
function aplicar(c) {
  const q = semAcento(busca.trim()); let algum = false;
  c.querySelectorAll('.mt-grupo').forEach((g) => {
    let n = 0;
    g.querySelectorAll('.mt-item').forEach((li) => {
      const ok = (filtro === 'todos' || li.dataset.st === filtro) && (!q || li.dataset.busca.includes(q));
      li.hidden = !ok; if (ok) n++;
    });
    g.hidden = !n; if (n) algum = true;
    const ant = g.querySelector('.mt-antigos'); if (ant) ant.hidden = filtro !== 'todos' || !!q;
  });
  const v = c.querySelector('#mtVazio'); if (v) v.hidden = algum;
}

// ctx: { membro(), dados() (o mesmo objeto da tela), hoje(), salvar(chave, valor|null) → Promise, render(), toast(),
//        caderno: { desenhar(el), digitando(), vendo(), ir(t, id), assentar(), temNota(id), criarNota(titulo, caderno) } }
export function ligarMateriais(c, ctx) {
  aplicar(c);
  c.querySelectorAll('[data-mtf]').forEach((b) => (b.onclick = () => {
    filtro = b.dataset.mtf; c.querySelectorAll('[data-mtf]').forEach((x) => x.setAttribute('aria-pressed', x === b)); aplicar(c);
  }));
  const cb = c.querySelector('#mtBusca'); if (cb) cb.oninput = () => { busca = cb.value; aplicar(c); };
  c.querySelectorAll('[data-mt]').forEach((b) => (b.onclick = () => {
    const k = b.dataset.mt, atual = ctx.membro()?.mat?.[k], novo = b.dataset.s === (atual?.s || '') ? '' : b.dataset.s;
    const v = novo ? { s: novo, em: ctx.hoje(), ...(novo === 'e' && atual?.p ? { p: atual.p } : {}) } : null;
    ctx.salvar(k, v).catch(() => ctx.toast('Não salvou. Tente de novo.'));
    if (novo === 'f') ctx.toast('Marcado como estudado'); else if (novo === 'e') ctx.toast('Fixado em Estudando agora');
    ctx.render();
  }));
  c.querySelectorAll('[data-mtdiv]').forEach((b) => (b.onclick = () => {
    const i = catalogo(ctx.dados()).flatMap((g) => g.itens).find((x) => x.k === b.dataset.mtdiv);
    if (i) abrirDivisao(i, ctx);
  }));
  // a página recarregou com a tela dividida aberta (o navegador descarta a aba quando falta memória): abre de novo, uma vez
  if (!divisao && !reabriu && ctx.membro()) { // só com a ficha do membro já lida, para não gravar por cima da marcação
    reabriu = true;
    let k = ''; try { k = sessionStorage.getItem(CHAVE_ABERTA) || ''; } catch {}
    const i = k && catalogo(ctx.dados()).flatMap((g) => g.itens).find((x) => x.k === k);
    if (i) { abrirDivisao(i, ctx, { reaberta: true }); const p = ctx.membro()?.mat?.[k]?.p; ctx.toast(p ? `A página recarregou. O material e o caderno voltaram; role até a pág. ${p}.` : 'A página recarregou. O material e o caderno voltaram.'); }
  }
  c.querySelectorAll('[data-mtpag]').forEach((inp) => (inp.onchange = () => {
    const k = inp.dataset.mtpag, atual = ctx.membro()?.mat?.[k]; if (!atual) return;
    const p = Math.max(0, Math.min(9999, Math.round(+inp.value || 0)));
    const v = { s: atual.s, em: atual.em, ...(p ? { p } : {}) };
    ctx.salvar(k, v).then(() => ctx.toast(p ? `Página ${p} guardada` : 'Página apagada'), () => ctx.toast('Não salvou. Tente de novo.'));
  }));
}

// Cartão do Início: o que está em andamento, a um toque
export function cartaoEstudando(ctx) {
  const { membro } = ctx, grupos = catalogo(ctx), c = contar(grupos, membro);
  const agora = grupos.flatMap((g) => g.itens.filter((i) => estado(membro, i.k) === 'e'));
  if (!agora.length) return '';
  return `<div class="caixa destaque mt-inicio"><div class="cab"><div class="rotulo">Estudando agora</div><button class="mini" data-ir="materiais">Todos os materiais</button></div>
    ${agora.map((i) => `<div class="mt-agora-item"><div class="mt-tx"><b>${esc(i.t)}</b>${membro.mat[i.k].p ? `<span class="sub">parei na pág. ${esc(membro.mat[i.k].p)}</span>` : ''}</div>${abrir(i, '📖 Abrir', 'btn pri')}</div>`).join('')}
    <p class="sub">${c.f} de ${c.plano} materiais estudados; faltam ${c.falta + c.e}.</p></div>`;
}

// ---------- tela dividida: o material de um lado e o caderno (Meus materiais) do outro ----------
// O caderno é o mesmo da aba Meus materiais: tudo o que for escrito aqui aparece lá. A última nota aberta com um
// material fica ligada a ele (mat[chave].nota) e volta sozinha na vez seguinte.
let divisao = null, reabriu = false;
const CHAVE_ABERTA = 'hangar-divisao-aberta'; // material com a tela dividida aberta nesta aba do navegador (some ao fechar)
const driveId = (link) => /drive\.google\.com\/(?:file\/d\/|open\?id=)([\w-]{10,})/.exec(link || '')?.[1] || '';
const previa = (link) => { const id = driveId(link); return id ? `https://drive.google.com/file/d/${id}/preview` : ''; };

// i: { k, t, link } (material do Drive) ou { k, t, arquivo: { url() → blob, mime, caderno } } (PDF ou imagem de Meus materiais).
// O arquivo pessoal abre no leitor próprio (leitorpdf.js): volta na página guardada e anota sozinho a página em que a pessoa está.
// Marcações (09/12/2026, marcapdf.js): o PDF do Drive da turma também abre no leitor próprio, com caneta, marca-texto, texto e borracha.
// A primeira marcação num material da turma cria a cópia dele em Meus materiais (ctx.meus.criarCopia); as marcações ficam só lá.
// Se o Drive não entregar o arquivo, volta ao leitor do Drive (sem marcação), como antes.
export function abrirDivisao(i, ctx, { reaberta = false } = {}) {
  if (divisao) return;
  try { sessionStorage.setItem(CHAVE_ABERTA, i.k); } catch {}
  const cad = ctx.caderno, k = i.k, arq = i.arquivo || null, mm = ctx.meus || null;
  const did = arq ? '' : driveId(i.link), leitorProprio = !!arq || !!(did && mm?.drivePronto);
  let copiaId = arq ? arq.id || '' : (did && mm ? mm.copia(k)?.id || '' : ''), drivePuro = !leitorProprio;
  let st = ctx.membro()?.mat?.[k];
  if (arq) { if (!st) { st = { em: ctx.hoje() }; ctx.salvar(k, st).catch(() => {}); } }
  else if (!reaberta && (!st || st.s !== 'e')) {   // abrir com o caderno já é estar estudando
    st = { ...(st?.nota ? { nota: st.nota } : {}), s: 'e', em: st?.s === 'e' ? st.em : ctx.hoje(), ...(st?.p ? { p: st.p } : {}) };
    ctx.salvar(k, st).catch(() => {}); ctx.toast('Fixado em Estudando agora');
  }
  st ||= {};
  let quer = st.nota || '';
  const url = arq ? '' : previa(i.link);
  const el = document.createElement('div'); el.className = 'ed'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Estudar com o caderno ao lado');
  let p = 50;
  el.innerHTML = `<header class="ed-topo">
      <button type="button" class="ed-fechar" data-ed="fechar">← ${arq ? 'Meus materiais' : 'Materiais'}</button>
      <b class="ed-tit">${esc(i.t)}</b>
      <label class="mt-pag" title="Página em que parei"><span class="ed-longo">Parei na pág.</span><span class="ed-curto">Pág.</span><input type="number" inputmode="numeric" min="1" max="9999" id="edPag" value="${esc(st.p || '')}" aria-label="Página em que parei"></label>
      <div class="ed-modos" role="group" aria-label="O que mostrar"><button type="button" data-edm="mat" aria-pressed="false">Material</button><button type="button" data-edm="dois" aria-pressed="true">Os dois</button><button type="button" data-edm="cad" aria-pressed="false">Caderno</button></div>
      <a class="btn mini" ${arq ? 'hidden data-ed-fora' : `href="${esc(i.link)}"`} target="_blank" rel="noopener noreferrer" title="Abrir o material em outra aba">↗</a>
    </header>
    <p class="ed-pag-aviso" role="status"${st.p && drivePuro ? '' : ' hidden'}>${st.p && drivePuro ? `Você parou na pág. ${esc(st.p)}. O leitor abre na pág. 1: role até a pág. ${esc(st.p)}.` : ''}</p>
    <div class="ed-corpo" data-modo="dois">
      <div class="ed-mat">${leitorProprio ? '<div class="ed-arq"><p class="ed-abrindo">Abrindo…</p></div>' : url ? `<iframe src="${esc(url)}" title="${esc(i.t)}" allow="fullscreen" allowfullscreen referrerpolicy="no-referrer"></iframe>`
        : `<div class="ed-semprevia"><p>Este material não abre aqui dentro (não é um arquivo do Google Drive).</p><a class="btn pri" href="${esc(i.link)}" target="_blank" rel="noopener noreferrer">Abrir em outra aba</a><p class="sub">Deixe a outra aba ao lado e use o caderno aqui.</p></div>`}</div>
      <div class="ed-barra" role="separator" aria-label="Arraste para mudar o tamanho das duas metades" tabindex="0"><i></i></div>
      <div class="ed-cad"><div class="ed-cad-topo"><span class="sub">📝 Seu caderno<span class="ed-longo"> (o mesmo de Meus materiais)</span></span><button type="button" class="mini pri" data-ed="nova">＋ Nota deste material</button></div><div class="ed-cad-in"></div></div>
    </div>`;
  document.body.appendChild(el); document.documentElement.classList.add('ed-aberta');
  // arquivo de Meus materiais (blob) ou PDF do Drive da turma (baixado agora): abre no leitor próprio (PDF) ou como imagem
  let leitor = null, urlArq = '', vivo = true, guardaPag = 0, marcas = null, criando = null, timerM = 0;
  const campoPag = el.querySelector('#edPag'), pend = new Map();
  const AVISO_COPIA = 'Esta é a sua cópia, com as suas marcações (fica em Meus materiais). Só você vê.';
  const descarregar = () => {
    clearTimeout(timerM); if (!copiaId) return;
    for (const [n, j] of [...pend]) { pend.delete(n); mm.gravar(copiaId, n, j).catch((er) => { if (!pend.has(n)) pend.set(n, j); ctx.toast('Uma marcação não foi guardada (' + (er.code || er.message) + ').'); }); }
  };
  const copiar = (tamanho) => {
    if (criando) return;
    criando = mm.criarCopia({ nome: i.t, origem: k, drive: did, tamanho }).then((id) => {
      copiaId = id; marcas?.aviso(AVISO_COPIA); descarregar();
      ctx.toast('PDF copiado para Meus materiais (em Arquivos soltos), com as suas marcações. Só você vê.');
    }, (er) => { criando = null; ctx.toast('Não deu para copiar o PDF para Meus materiais (' + (er.code || er.message) + '). A marcação ainda não foi guardada.'); });
  };
  if (leitorProprio) (async () => {
    const caixa = el.querySelector('.ed-arq'), msg = caixa.querySelector('.ed-abrindo');
    let tamanho = 0;
    try {
      if (arq) urlArq = await arq.url();
      else ({ url: urlArq, tamanho } = await mm.baixarDrive(did, (pc) => { if (msg) msg.textContent = `Baixando o PDF… ${pc}%`; }));
      if (!vivo) return URL.revokeObjectURL(urlArq);
      if (arq) { const fora = el.querySelector('[data-ed-fora]'); fora.href = urlArq; fora.hidden = false; }
      if (arq?.mime.startsWith('image/')) { caixa.innerHTML = `<img src="${urlArq}" alt="${esc(i.t)}">`; return; }
      const { abrirPdf } = await import('./leitorpdf.js');
      leitor = await abrirPdf(caixa, urlArq, { pagina: +st.p || 1, aoMudarPagina: (n) => {
        campoPag.value = n; clearTimeout(guardaPag);
        guardaPag = setTimeout(() => { const a = ctx.membro()?.mat?.[k] || {}; if (a.p !== n) ctx.salvar(k, { ...a, p: n }).catch(() => {}); }, 1500);
      } });
      if (!vivo) return leitor.fechar();
    } catch (er) {
      if (!vivo) return;
      if (!arq && did) { // o leitor do Hangar não conseguiu o arquivo: volta ao leitor do Drive, sem marcação
        drivePuro = true; caixa.outerHTML = `<iframe src="${esc(previa(i.link))}" title="${esc(i.t)}" allow="fullscreen" allowfullscreen referrerpolicy="no-referrer"></iframe>`;
        const av = el.querySelector('.ed-pag-aviso'); if (st.p) { av.hidden = false; av.textContent = `Você parou na pág. ${st.p}. O leitor abre na pág. 1: role até a pág. ${st.p}.`; }
        ctx.toast('O material abriu no leitor do Drive. Nele não dá para marcar (' + (er.code || er.message || er) + ').');
        return;
      }
      caixa.innerHTML = urlArq ? `<iframe src="${urlArq}" title="${esc(i.t)}"></iframe>` : `<div class="ed-semprevia"><p>Não deu para abrir o arquivo (${esc(er.code || er.message || er)}).</p></div>`;
      return;
    }
    if (!mm) return;
    // camada de marcação: o que já foi marcado volta; a mudança vai para Meus materiais (a cópia nasce na primeira marcação)
    try {
      const inicial = copiaId ? await mm.ler(copiaId) : new Map();
      if (!vivo) return;
      const { criarMarcas } = await import('./marcapdf.js');
      if (!vivo) return;
      marcas = criarMarcas({ caixa, folhas: leitor.folhas, onde: el.querySelector('.ed-mat'), inicial,
        aviso: copiaId ? (arq && !mm.copia(k) ? 'Só você vê as marcações.' : AVISO_COPIA) : 'Ao marcar, o PDF vira uma cópia sua em Meus materiais. Só você vê.',
        aoMudar: (n, json) => { pend.set(n, json); if (copiaId) { clearTimeout(timerM); timerM = setTimeout(descarregar, 800); } else copiar(tamanho); } });
    } catch (er) { ctx.toast('As marcações não abriram (' + (er.code || er.message || er) + ').'); }
  })();
  const pane = el.querySelector('.ed-cad-in'), corpo = el.querySelector('.ed-corpo');
  // a proporção das duas metades é guardada por orientação: lado a lado (l) ou um em cima do outro (c)
  const chaveP = () => 'hangar-divisao-' + (getComputedStyle(corpo).flexDirection === 'row' ? 'l' : 'c');
  const lerP = () => { try { p = Math.min(80, Math.max(20, +localStorage.getItem(chaveP()) || 50)); } catch { p = 50; } el.style.setProperty('--ed-p', p + '%'); };
  const guardarP = () => { try { localStorage.setItem(chaveP(), Math.round(p)); } catch {} };
  lerP(); addEventListener('resize', lerP);
  let visto = '';
  const desenhar = () => {
    if (quer) { if (cad.temNota(quer)) { cad.ir('nota', quer); quer = ''; } else if (cad.vendo().t !== 'inicio') quer = ''; }
    const v = cad.vendo(), chave = v.t + ':' + v.id, y = pane.scrollTop; cad.desenhar(pane); pane.scrollTop = chave === visto ? y : 0; visto = chave; };
  desenhar();
  const guardarNota = () => { const v = cad.vendo(), a = ctx.membro()?.mat?.[k]; if (a && v.t === 'nota' && v.id !== a.nota) ctx.salvar(k, { ...a, nota: v.id }).catch(() => {}); };
  const fechar = (voltar = true) => {
    if (!divisao) return;
    cad.assentar(); guardarNota(); vivo = false; marcas?.assentar(); descarregar(); marcas?.destruir(); leitor?.fechar();
    if (guardaPag && campoPag.value) { clearTimeout(guardaPag); const a = ctx.membro()?.mat?.[k] || {}, n = +campoPag.value; if (a.p !== n) ctx.salvar(k, { ...a, p: n }).catch(() => {}); }
    if (urlArq) setTimeout(() => URL.revokeObjectURL(urlArq), 1000);
    try { sessionStorage.removeItem(CHAVE_ABERTA); } catch {}
    removeEventListener('popstate', aoVoltar); removeEventListener('resize', lerP); el.remove(); document.documentElement.classList.remove('ed-aberta'); divisao = null;
    if (voltar && history.state?.hangarDivisao) history.back();
    ctx.render();
  };
  const aoVoltar = () => fechar(false);
  try { history.pushState({ hangarDivisao: 1 }, ''); } catch {}
  addEventListener('popstate', aoVoltar);
  divisao = { desenhar, fechar, digitando: () => cad.digitando() || el.contains(document.activeElement) && (/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) };

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-ed],[data-edm]'); if (!b) return;
    if (b.dataset.edm) { corpo.dataset.modo = b.dataset.edm; el.querySelectorAll('[data-edm]').forEach((x) => x.setAttribute('aria-pressed', x === b)); return; }
    if (b.dataset.ed === 'fechar') return fechar();
    if (b.dataset.ed === 'nova') {
      b.disabled = true;
      try { const v = cad.vendo(), id = await cad.criarNota(i.t, v.t === 'caderno' ? v.id : (arq?.caderno || '')); cad.ir('nota', id); const a = ctx.membro()?.mat?.[k]; if (a) ctx.salvar(k, { ...a, nota: id }).catch(() => {}); desenhar(); ctx.toast('Nota criada e ligada a este material'); }
      catch (er) { ctx.toast('Não deu para criar a nota (' + (er.code || er.message) + ').'); }
      b.disabled = false;
    }
  });
  campoPag.onchange = (e) => {
    const a = ctx.membro()?.mat?.[k]; if (!a) return;
    const pg = Math.max(0, Math.min(9999, Math.round(+e.target.value || 0))), v = { ...a }; if (pg) v.p = pg; else delete v.p;
    if (leitor && pg) { clearTimeout(guardaPag); leitor.ir(pg, false); }
    ctx.salvar(k, v).then(() => { ctx.toast(pg ? `Página ${pg} guardada` : 'Página apagada'); if (!drivePuro) return; const av = el.querySelector('.ed-pag-aviso'); av.hidden = !pg; av.textContent = pg ? `Você parou na pág. ${pg}. O leitor abre na pág. 1: role até a pág. ${pg}.` : ''; }, () => ctx.toast('Não salvou. Tente de novo.'));
  };
  // arrastar a barra do meio (a camada por cima impede o PDF de engolir o movimento)
  const barra = el.querySelector('.ed-barra');
  const mover = (e) => {
    const r = corpo.getBoundingClientRect(), emLinha = getComputedStyle(corpo).flexDirection === 'row';
    p = Math.min(80, Math.max(20, emLinha ? ((e.clientX - r.left) / r.width) * 100 : ((e.clientY - r.top) / r.height) * 100));
    el.style.setProperty('--ed-p', p + '%');
  };
  barra.addEventListener('pointerdown', (e) => { e.preventDefault(); el.classList.add('ed-arrastando'); try { barra.setPointerCapture(e.pointerId); } catch {} });
  barra.addEventListener('pointermove', (e) => { if (el.classList.contains('ed-arrastando')) mover(e); });
  const solta = () => { if (!el.classList.contains('ed-arrastando')) return; el.classList.remove('ed-arrastando'); guardarP(); };
  barra.addEventListener('pointerup', solta); barra.addEventListener('pointercancel', solta);
  barra.addEventListener('keydown', (e) => { const d = { ArrowLeft: -5, ArrowUp: -5, ArrowRight: 5, ArrowDown: 5 }[e.key]; if (!d) return; e.preventDefault(); p = Math.min(80, Math.max(20, p + d)); el.style.setProperty('--ed-p', p + '%'); guardarP(); });
}
// chamado quando as notas mudam no banco: redesenha o caderno da tela dividida, se ela estiver aberta e ninguém estiver digitando
// (forcar = pedido da própria tela do caderno, que sempre redesenha)
export function redesenharDivisao(forcar = false) { if (divisao && (forcar || !divisao.digitando())) divisao.desenhar(); }
// (a classe vem antes de `divisao`: o caderno é desenhado pela primeira vez quando a tela dividida ainda está montando)
export const divisaoAberta = () => !!divisao || document.documentElement.classList.contains('ed-aberta');
// chave do material que estava aberto na tela dividida antes de a página recarregar (uma vez só, como nos Materiais)
export function divisaoParaReabrir(prefixo) { if (divisao) return ''; let k = ''; try { k = sessionStorage.getItem(CHAVE_ABERTA) || ''; } catch {} return k.startsWith(prefixo) ? k : ''; }
