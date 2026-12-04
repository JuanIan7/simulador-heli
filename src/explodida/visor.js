// Visor 3D da Vista explodida: cena, câmera, clique nas peças, afastamento das peças (explosão), destaque e nomes.
// Não sabe nada de aeronave: recebe as peças prontas (grupos do three.js) e devolve os eventos de clique e passagem.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const LARANJA = new THREE.Color(0xff7a1a);
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const VISTAS = { iso: [35, 20], lado: [90, 4], frente: [0, 6], cima: [90, 89], tras: [150, 18] };

export function criarVisor(host, cb = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const canvas = renderer.domElement;
  canvas.className = 'vx-canvas';
  canvas.setAttribute('aria-label', 'Modelo 3D da aeronave. Arraste para girar, use dois dedos ou a roda do mouse para aproximar e toque em uma peça para ver o que ela é.');
  canvas.setAttribute('role', 'img');
  host.prepend(canvas);
  const camadaNomes = document.createElement('div'); camadaNomes.className = 'vx-nomes'; host.append(camadaNomes);
  const dica = document.createElement('div'); dica.className = 'vx-dica'; dica.hidden = true; host.append(dica);

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  cena.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 400);
  const ctl = new OrbitControls(camera, canvas);
  ctl.enableDamping = true; ctl.dampingFactor = 0.09; ctl.rotateSpeed = 0.75; ctl.zoomSpeed = 0.9; ctl.panSpeed = 0.8;
  ctl.maxPolarAngle = Math.PI * 0.92; ctl.screenSpacePanning = true;

  cena.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a8, 0.55));
  const sol = new THREE.DirectionalLight(0xffffff, 2.1);
  sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02; sol.shadow.radius = 5;
  cena.add(sol, sol.target);
  const contra = new THREE.DirectionalLight(0xdfe8ff, 0.6); contra.position.set(-6, 4, -8); cena.add(contra);
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.2 }));
  chao.rotation.x = -Math.PI / 2; chao.receiveShadow = true; cena.add(chao);

  const raiz = new THREE.Group(); cena.add(raiz);
  let pecas = new Map();      // id → { obj, malhas, mats, linhas, ordem }
  let explodiveis = [];       // objetos com userData.ex
  let malhasClicaveis = [];
  let t = 0, sobe = 0, raioBase = 5;
  let sel = null, passando = null, filtro = null, mostrarNomes = false, somente = null, comDicas = true;
  let sujo = true, vivo = true;
  const anims = new Map();    // chave → { de, para, t0, dur, passo, fim }

  // ---------- carga ----------
  function limpar() {
    raiz.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    for (const p of pecas.values()) for (const m of p.mats) m.dispose();
    raiz.clear(); pecas = new Map(); explodiveis = []; malhasClicaveis = []; camadaNomes.innerHTML = '';
    sel = passando = filtro = somente = null; anims.clear();
  }
  // lista: [{ id, nome, curto, obj }]; opcoes: { sobe (quanto o conjunto sobe ao explodir), vista }
  function carregar(lista, opcoes = {}) {
    limpar();
    sobe = opcoes.sobe ?? 0; t = 0;
    lista.forEach((it, ordem) => {
      const reg = { id: it.id, nome: it.nome, curto: it.curto || it.nome, sis: it.sis, obj: it.obj, malhas: [], mats: [], linhas: [], ordem };
      const clones = new Map();
      it.obj.traverse((o) => {
        if (!o.isMesh) return;
        let m = clones.get(o.material);
        if (!m) {
          m = o.material.clone();
          m.userData.base = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity };
          clones.set(o.material, m); reg.mats.push(m);
        }
        o.material = m; o.userData.peca = it.id;
        const vidro = m.userData.base.transparent;
        o.castShadow = !vidro && !o.userData.semSombra; o.receiveShadow = !vidro;
        if (vidro) o.renderOrder = 2;
        reg.malhas.push(o); malhasClicaveis.push(o);
      });
      // contorno fino nas quinas: dá cara de desenho técnico
      const matLinha = new THREE.LineBasicMaterial({ color: 0x15120f, transparent: true, opacity: 0.32 });
      matLinha.userData.base = 0.32; reg.matLinha = matLinha;
      for (const o of reg.malhas) {
        if (o.material.userData.base.transparent) continue;
        const l = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 32), matLinha);
        l.raycast = () => {}; l.userData.linha = true; o.add(l); reg.linhas.push(l);
      }
      raiz.add(it.obj); pecas.set(it.id, reg);
      const el = document.createElement('button'); el.type = 'button'; el.className = 'vx-nome'; el.textContent = reg.curto; el.dataset.peca = it.id; el.hidden = true;
      camadaNomes.append(el); reg.rotulo = el;
    });
    raiz.traverse((o) => { if (o.userData.ex) { o.userData.p0 = o.position.clone(); explodiveis.push(o); } });
    aplicarT(0);
    const cx = caixaDe(raiz); raioBase = cx.getBoundingSphere(new THREE.Sphere()).radius;
    const [az, el] = VISTAS[opcoes.vista || 'iso'];
    olhar(az, el, raiz, 0);
    pintar(); sujo = true;
  }

  // ---------- explosão ----------
  function aplicarT(v) {
    t = v;
    for (const o of explodiveis) o.position.copy(o.userData.p0).addScaledVector(o.userData.ex, t);
    raiz.position.y = sobe * t;
    raiz.updateMatrixWorld(true);
    sujo = true;
  }
  function caixaDe(obj) { obj.updateMatrixWorld(true); return new THREE.Box3().setFromObject(obj); }
  function explodir(v, { anim = true, enquadra = true } = {}) {
    v = Math.min(1, Math.max(0, v));
    if (!anim) { anims.delete('t'); aplicarT(v); if (enquadra) enquadrar(sel, 0); cb.aoExplodir?.(t); return; }
    const de = t;
    if (enquadra) enquadrar(sel, 900, v);
    animar('t', 900, (k) => { aplicarT(de + (v - de) * k); cb.aoExplodir?.(t); });
  }

  // ---------- câmera ----------
  function distanciaPara(raio) {
    const fv = (camera.fov * Math.PI) / 180, fh = 2 * Math.atan(Math.tan(fv / 2) * camera.aspect);
    return (raio / Math.sin(Math.min(fv, fh) / 2)) * 1.02;
  }
  // cantos das caixas de cada malha (bem mais justo do que a caixa do conjunto todo)
  function pontosDe(obj) {
    const pts = [];
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(o.matrixWorld));
    });
    return pts;
  }
  // distância para todos os pontos caberem na tela, olhando na direção dir (do alvo para a câmera)
  function distanciaPontos(pts, centro, dir, folga = 1.1) {
    const tv = Math.tan((camera.fov * Math.PI) / 360), th = tv * camera.aspect;
    const z = dir.clone().normalize(), x = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), z);
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize(); const y = new THREE.Vector3().crossVectors(z, x);
    let d = 0; const p = new THREE.Vector3();
    for (const q of pts) {
      p.copy(q).sub(centro);
      const pz = p.dot(z);
      d = Math.max(d, pz + (Math.abs(p.dot(x)) * folga) / th, pz + (Math.abs(p.dot(y)) * folga) / tv);
    }
    return d;
  }
  // centro e pontos do objeto com a explosão em v
  function medir(obj, v = t) {
    const antes = t; if (v !== antes) aplicarT(v);
    const pts = pontosDe(obj), cx = new THREE.Box3().setFromPoints(pts);
    if (v !== antes) aplicarT(antes);
    return { pts, cx, centro: cx.getCenter(new THREE.Vector3()) };
  }
  function moverCamera(alvo, pos, dur) {
    if (!dur) { ctl.target.copy(alvo); camera.position.copy(pos); ctl.update(); sujo = true; return; }
    const a0 = ctl.target.clone(), p0 = camera.position.clone();
    // gira em torno do alvo (interpola direção e distância, não a posição em linha reta)
    const d0 = p0.clone().sub(a0), d1 = pos.clone().sub(alvo);
    const e0 = new THREE.Spherical().setFromVector3(d0), e1 = new THREE.Spherical().setFromVector3(d1);
    let dth = e1.theta - e0.theta; if (dth > Math.PI) dth -= 2 * Math.PI; if (dth < -Math.PI) dth += 2 * Math.PI;
    animar('cam', dur, (k) => {
      const e = new THREE.Spherical(e0.radius + (e1.radius - e0.radius) * k, e0.phi + (e1.phi - e0.phi) * k, e0.theta + dth * k);
      ctl.target.lerpVectors(a0, alvo, k);
      camera.position.setFromSpherical(e).add(ctl.target);
      ctl.update();
    });
  }
  // enquadra a peça (ou tudo), mantendo a direção atual; emT = valor de explosão para o qual enquadrar
  function enquadrar(id = null, dur = 700, emT = t) {
    const reg = id ? pecas.get(id) : null;
    const m = medir(reg ? reg.obj : raiz, emT);
    if (!m.pts.length) return;
    const dir = camera.position.clone().sub(ctl.target).normalize();
    const d = reg ? Math.max(distanciaPontos(m.pts, m.centro, dir, 2.3), distanciaPara(raioBase * 0.13)) : distanciaPontos(m.pts, m.centro, dir);
    moverCamera(m.centro, m.centro.clone().addScaledVector(dir, d), dur);
  }
  function olhar(az, el, obj = raiz, dur = 700) {
    const m = medir(obj);
    const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
    const dir = new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a));
    const d = obj === raiz ? distanciaPontos(m.pts, m.centro, dir) : Math.max(distanciaPontos(m.pts, m.centro, dir, 2.3), distanciaPara(raioBase * 0.13));
    moverCamera(m.centro, m.centro.clone().addScaledVector(dir, d), dur);
  }
  function vista(nome) { const v = VISTAS[nome]; if (v) olhar(v[0], v[1], sel ? pecas.get(sel).obj : raiz); }

  // ---------- destaque ----------
  function pintar() {
    const haFoco = !!sel || !!filtro;
    for (const p of pecas.values()) {
      const escondida = somente && !somente.has(p.id);
      p.obj.visible = !escondida;
      const foco = sel ? p.id === sel : filtro ? p.sis === filtro : true;
      const apagada = haFoco && !foco;
      const brilho = p.id === sel ? 0.42 : p.id === passando ? 0.3 : 0;
      for (const m of p.mats) {
        const b = m.userData.base;
        m.transparent = apagada || b.transparent;
        m.opacity = apagada ? Math.min(b.opacity, b.transparent ? 0.04 : 0.065) : b.opacity;
        m.depthWrite = apagada ? false : b.depthWrite;
        if (brilho) { m.emissive.copy(LARANJA); m.emissiveIntensity = brilho; } else { m.emissive.copy(b.emissive); m.emissiveIntensity = b.emissiveIntensity; }
        m.needsUpdate = true;
      }
      p.matLinha.opacity = apagada ? 0.13 : p.id === sel ? 0.6 : p.matLinha.userData.base;
      for (const o of p.malhas) { o.castShadow = !apagada && !o.material.userData.base.transparent && !o.userData.semSombra; o.renderOrder = apagada ? 1 : o.material.userData.base.transparent ? 2 : 0; }
    }
    sujo = true;
  }
  function selecionar(id, { voar = true } = {}) {
    sel = id && pecas.has(id) ? id : null;
    pintar();
    if (voar) enquadrar(sel, 750);
  }
  function filtrar(sis) { filtro = sis || null; pintar(); }
  function mostrarSomente(ids) { somente = ids ? new Set(ids) : null; pintar(); }
  function nomes(v) { mostrarNomes = !!v; if (!mostrarNomes) for (const p of pecas.values()) p.rotulo.hidden = true; sujo = true; }

  // ---------- nomes sobre o desenho ----------
  const v3 = new THREE.Vector3();
  function posicionarNomes() {
    if (!mostrarNomes) return;
    const w = host.clientWidth, h = host.clientHeight, ocupados = [];
    const lista = [...pecas.values()].filter((p) => p.obj.visible && (sel ? p.id === sel : filtro ? p.sis === filtro : true));
    // o nome fica logo acima da peça (não em cima dela), no meio da largura que ela ocupa na tela
    const itens = lista.map((p) => {
      const cx = new THREE.Box3().setFromObject(p.obj), c = cx.getCenter(new THREE.Vector3());
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, atras = false;
      for (let i = 0; i < 8; i++) {
        v3.set(i & 1 ? cx.max.x : cx.min.x, i & 2 ? cx.max.y : cx.min.y, i & 4 ? cx.max.z : cx.min.z).project(camera);
        if (v3.z > 1) atras = true;
        const sx = (v3.x * 0.5 + 0.5) * w, sy = (-v3.y * 0.5 + 0.5) * h;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy);
      }
      v3.copy(c).project(camera);
      const cyTela = (-v3.y * 0.5 + 0.5) * h;
      return { p, d: c.distanceTo(camera.position), x: (x0 + x1) / 2, y: Math.max(y0, cyTela - 70) - 16, atras };
    }).sort((a, b) => a.d - b.d);
    const usados = new Set();
    for (const { p, x, y, atras } of itens) {
      const lw = p.rotulo.dataset.w ? +p.rotulo.dataset.w : (p.rotulo.hidden = false, p.rotulo.dataset.w = p.rotulo.offsetWidth, +p.rotulo.dataset.w);
      const r = { x0: x - lw / 2 - 3, x1: x + lw / 2 + 3, y0: y - 13, y1: y + 13 };
      const fora = atras || r.x0 < 2 || r.x1 > w - 2 || r.y0 < 2 || r.y1 > h - 2;
      const bate = ocupados.some((o) => r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0);
      if (fora || bate) continue;
      ocupados.push(r); usados.add(p.id);
      p.rotulo.style.transform = `translate(${Math.round(x - lw / 2)}px, ${Math.round(y - 12)}px)`;
    }
    for (const p of pecas.values()) p.rotulo.hidden = !usados.has(p.id);
  }
  camadaNomes.addEventListener('click', (e) => { const b = e.target.closest('[data-peca]'); if (b) cb.aoClicar?.(b.dataset.peca); });

  // ---------- clique e passagem ----------
  const raio = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
  function pecasSob(ev) {
    const r = canvas.getBoundingClientRect();
    ponteiro.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raio.setFromCamera(ponteiro, camera);
    const ids = [];
    for (const h of raio.intersectObjects(malhasClicaveis.filter((m) => pecas.get(m.userData.peca).obj.visible), false)) { const id = h.object.userData.peca; if (!ids.includes(id)) ids.push(id); }
    return ids;
  }
  let baixo = null;
  canvas.addEventListener('pointerdown', (e) => { baixo = { x: e.clientX, y: e.clientY, t: performance.now() }; dica.hidden = true; });
  canvas.addEventListener('pointerup', (e) => {
    if (!baixo) return;
    const moveu = Math.hypot(e.clientX - baixo.x, e.clientY - baixo.y), demorou = performance.now() - baixo.t; baixo = null;
    if (moveu > 6 || demorou > 600) return;
    const ids = pecasSob(e);
    if (!ids.length) { cb.aoClicar?.(null); return; }
    // com peça em foco, o que está apagado na frente não atrapalha; clicar de novo na mesma pega a de trás
    const emFoco = (id) => (sel ? id === sel : filtro ? pecas.get(id).sis === filtro : true);
    let alvo = ids[0];
    if (filtro && !sel) alvo = ids.find(emFoco) ?? ids[0];
    if (alvo === sel && ids.length > 1) alvo = ids[(ids.indexOf(sel) + 1) % ids.length];
    cb.aoClicar?.(alvo);
  });
  let ultimoMove = null;
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && !e.buttons) ultimoMove = e; });
  canvas.addEventListener('pointerleave', () => { ultimoMove = null; if (passando) { passando = null; pintar(); } dica.hidden = true; canvas.style.cursor = ''; });
  function passar() {
    if (!ultimoMove) return;
    const e = ultimoMove; ultimoMove = null;
    const id = pecasSob(e)[0] ?? null;
    if (id !== passando) { passando = id; pintar(); canvas.style.cursor = id ? 'pointer' : ''; }
    if (id && comDicas) {
      const r = host.getBoundingClientRect();
      dica.textContent = pecas.get(id).nome; dica.hidden = false;
      dica.style.transform = `translate(${Math.round(Math.min(e.clientX - r.left + 14, r.width - dica.offsetWidth - 6))}px, ${Math.round(e.clientY - r.top + 16)}px)`;
    } else dica.hidden = true;
  }

  // ---------- laço ----------
  function animar(chave, dur, passo, fim) { anims.set(chave, { t0: performance.now(), dur, passo, fim }); }
  function tamanho() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sujo = true;
  }
  const obs = new ResizeObserver(tamanho); obs.observe(host); tamanho();
  ctl.addEventListener('change', () => { sujo = true; });
  function quadro(agora) {
    if (!vivo) return;
    requestAnimationFrame(quadro);
    for (const [k, a] of anims) {
      const x = Math.min(1, (agora - a.t0) / a.dur);
      a.passo(suave(x));
      if (x >= 1) { anims.delete(k); a.fim?.(); }
      sujo = true;
    }
    if (!anims.has('cam')) ctl.update();
    passar();
    if (!sujo) return;
    sujo = false;
    // a luz acompanha o conjunto, para a sombra não cortar na vista explodida
    const cx = caixaDe(raiz), esf = cx.getBoundingSphere(new THREE.Sphere()), R = esf.radius * 1.15;
    sol.target.position.copy(esf.center); sol.position.copy(esf.center).add(new THREE.Vector3(R * 0.55, R * 1.6, R * 0.75));
    const sc = sol.shadow.camera; sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 0.1; sc.far = R * 4.5; sc.updateProjectionMatrix();
    camera.near = Math.max(0.03, camera.position.distanceTo(ctl.target) / 60); camera.far = camera.position.distanceTo(ctl.target) + esf.radius * 6 + 50; camera.updateProjectionMatrix();
    ctl.minDistance = raioBase * 0.12; ctl.maxDistance = raioBase * 9;
    renderer.render(cena, camera);
    posicionarNomes();
  }
  requestAnimationFrame(quadro);

  return {
    carregar, explodir, selecionar, filtrar, mostrarSomente, nomes, vista, enquadrar,
    dicas(v) { comDicas = !!v; if (!comDicas) dica.hidden = true; },
    get t() { return t; },
    get selecionada() { return sel; },
    destruir() { vivo = false; obs.disconnect(); limpar(); ctl.dispose(); pmrem.dispose(); renderer.dispose(); canvas.remove(); camadaNomes.remove(); dica.remove(); },
    // para testes e capturas de tela
    _debug: { cena, camera, ctl, renderer, pecas: () => pecas },
  };
}
