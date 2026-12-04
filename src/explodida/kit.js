// Kit de modelagem por código da Vista explodida: materiais e formas básicas (cilindro, tubo, casca de fuselagem,
// placa, pá de rotor). Cada aeronave em ./aeronaves usa este kit para montar suas peças, uma a uma.
// Eixos: X para o nariz, Y para cima, Z para a direita da aeronave. Medidas em metros.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const EIXO_Y = V(0, 1, 0);
const RAD = Math.PI / 180;

// ---------- materiais ----------
export function materiais(c = {}) {
  const m = (cor, rough = 0.55, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: rough, metalness: metal, side: THREE.DoubleSide, ...extra });
  return {
    pintura: m(c.pintura ?? 0xf4f2ee, 0.36, 0.04),
    pintura2: m(c.pintura2 ?? 0xe8600a, 0.4, 0.04),
    pintura3: m(c.pintura3 ?? 0x2a2c30, 0.45, 0.05),
    vidro: m(c.vidro ?? 0x9ec6dc, 0.06, 0, { transparent: true, opacity: 0.3, depthWrite: false }),
    alu: m(0xc8ccd2, 0.34, 0.85),
    aco: m(0x8d9299, 0.42, 0.9),
    escuro: m(0x34373c, 0.55, 0.45),
    preto: m(0x1a1b1e, 0.8, 0.05),
    borracha: m(0x202124, 0.95, 0),
    motor: m(0x767c85, 0.5, 0.65),
    motor2: m(0x4b5058, 0.55, 0.6),
    pa: m(c.pa ?? 0xdcdfe3, 0.5, 0.15),
    amarelo: m(0xf2b705, 0.5, 0),
    vermelho: m(0xc62828, 0.45, 0.05),
    verde: m(0x2e9d5b, 0.45, 0.05),
    azul: m(0x3d6ea8, 0.5, 0.1),
    laranja: m(0xe8600a, 0.45, 0.05),
    cobre: m(0xb87333, 0.4, 0.8),
    tecido: m(c.tecido ?? 0x4a4f57, 0.95, 0),
    branco: m(0xf7f7f5, 0.5, 0),
    luz: m(0xfff3c4, 0.2, 0, { emissive: 0xffe9a0, emissiveIntensity: 0.35 }),
    tela: m(0x0d1b24, 0.25, 0.1, { emissive: 0x1d6f8f, emissiveIntensity: 0.55 }),
  };
}

// ---------- utilidades de geometria ----------
export function junta(...gs) {
  const l = gs.flat(Infinity).filter(Boolean).map((g) => {
    const n = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
    if (!n.attributes.normal) n.computeVertexNormals();
    return n;
  });
  return l.length === 1 ? l[0] : mergeGeometries(l, false);
}
export const mv = (g, x = 0, y = 0, z = 0) => g.translate(x, y, z);
// gira a geometria (graus) em torno de X, Y e Z, nessa ordem, e depois desloca
export function gira(g, rx = 0, ry = 0, rz = 0, p) {
  if (rx) g.rotateX(rx * RAD); if (ry) g.rotateY(ry * RAD); if (rz) g.rotateZ(rz * RAD);
  if (p) g.translate(...p);
  return g;
}
export function espelhaZ(g) {
  const n = g.clone(); n.scale(1, 1, -1);
  if (n.index) { const a = n.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  else { const p = n.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } }
  n.computeVertexNormals();
  return n;
}

// cilindro: r na ponta negativa do eixo, r2 na positiva
export function cil(r, h, o = {}) {
  const { r2 = r, eixo = 'y', seg = 22, aberto = false, p } = o;
  const g = new THREE.CylinderGeometry(r2, r, h, seg, 1, aberto);
  if (eixo === 'x') g.rotateZ(-Math.PI / 2); else if (eixo === 'z') g.rotateX(Math.PI / 2);
  if (p) g.translate(...p);
  return g;
}
// cilindro entre dois pontos
export function entre(a, b, r, o = {}) {
  const { r2 = r, seg = 10 } = o;
  const A = V(...a), B = V(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(EIXO_Y, d.clone().normalize()));
  const c = A.add(B).multiplyScalar(0.5);
  g.translate(c.x, c.y, c.z);
  return g;
}
// caixa de cantos arredondados: w em X, h em Y, d em Z
export function caixa(w, h, d, o = {}) {
  const { raio = Math.min(w, h, d) * 0.18, p, rot } = o;
  const g = raio > 0 ? new RoundedBoxGeometry(w, h, d, 3, raio) : new THREE.BoxGeometry(w, h, d);
  if (rot) gira(g, ...rot);
  if (p) g.translate(...p);
  return g;
}
export function esfera(r, o = {}) {
  const { p, esc, seg = 20 } = o;
  const g = new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.7)));
  if (esc) g.scale(...esc);
  if (p) g.translate(...p);
  return g;
}
// anel: eixo é a direção do furo
export function toro(R, r, o = {}) {
  const { eixo = 'y', p, arco = Math.PI * 2, seg = 32, lados = 10 } = o;
  const g = new THREE.TorusGeometry(R, r, lados, seg, arco);
  if (eixo === 'y') g.rotateX(Math.PI / 2); else if (eixo === 'x') g.rotateY(Math.PI / 2);
  if (p) g.translate(...p);
  return g;
}
// tubo que passa pelos pontos (curva suave, ou reto entre eles)
export function tubo(pts, r, o = {}) {
  const { fechado = false, seg, lados = 10, reto = false, tampas = true } = o;
  const vs = pts.map((p) => (Array.isArray(p) ? V(...p) : p));
  if (reto) {
    const gs = [];
    for (let i = 0; i < vs.length - 1; i++) gs.push(entre(vs[i].toArray(), vs[i + 1].toArray(), r, { seg: lados }));
    for (const v of vs) gs.push(esfera(r, { p: v.toArray(), seg: lados }));
    return junta(gs);
  }
  const curva = new THREE.CatmullRomCurve3(vs, fechado, 'centripetal');
  const g = new THREE.TubeGeometry(curva, seg ?? Math.max(16, vs.length * 8), r, lados, fechado);
  if (fechado || !tampas) return g;
  return junta(g, esfera(r, { p: vs[0].toArray(), seg: lados }), esfera(r, { p: vs[vs.length - 1].toArray(), seg: lados }));
}
// placa: contorno 2D (x, y) com espessura em Z, centrada, de bordas arredondadas
export function placa(pts, esp, o = {}) {
  const { suave = false } = o;
  const p2 = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const s = new THREE.Shape();
  if (suave) {
    const c = new THREE.CatmullRomCurve3(p2.map((p) => V(p.x, p.y, 0)), true, 'centripetal');
    s.setFromPoints(c.getPoints(pts.length * 8).map((p) => new THREE.Vector2(p.x, p.y)));
  } else s.setFromPoints(p2);
  const b = Math.min(esp * 0.45, o.chanfro ?? esp * 0.4);
  const g = new THREE.ExtrudeGeometry(s, { depth: esp - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -(esp - 2 * b) / 2);
  return g;
}
// disco com furo (arruela, flange): eixo é a direção do furo
export function disco(r, esp, o = {}) { return cil(r, esp, { seg: 28, ...o }); }

// ---------- casca de fuselagem (seções em superelipse ao longo de X) ----------
// seção: { x, y (altura da linha mais larga), z (desvio lateral), w (largura), h ou ht/hb (altura acima e abaixo da linha),
//          n ou nt/nb (2 = elipse, maior = mais quadrado, menor = mais pontudo) }
const CAMPOS = ['x', 'y', 'z', 'w', 'ht', 'hb', 'nt', 'nb'];
const normSec = (s) => ({ x: s.x, y: s.y ?? 0, z: s.z ?? 0, w: s.w, ht: s.ht ?? (s.h ?? 0) / 2, hb: s.hb ?? (s.h ?? 0) / 2, nt: s.nt ?? s.n ?? 2, nb: s.nb ?? s.n ?? 2 });
const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);

export class Corpo {
  constructor(secoes, { sub = 12, suave = true } = {}) {
    const S = secoes.map(normSec).sort((a, b) => a.x - b.x);
    const R = [];
    for (let k = 0; k < S.length - 1; k++) {
      const p0 = S[Math.max(0, k - 1)], p1 = S[k], p2 = S[k + 1], p3 = S[Math.min(S.length - 1, k + 2)];
      for (let i = 0; i < sub; i++) {
        const t = i / sub, r = {};
        for (const c of CAMPOS) r[c] = suave && c !== 'x' ? cr(p0[c], p1[c], p2[c], p3[c], t) : p1[c] + (p2[c] - p1[c]) * t;
        R.push(r);
      }
    }
    R.push({ ...S[S.length - 1] });
    for (const r of R) { r.w = Math.max(r.w, 0); r.ht = Math.max(r.ht, 0); r.hb = Math.max(r.hb, 0); }
    this.R = R; this.x0 = R[0].x; this.x1 = R[R.length - 1].x;
  }
  sec(x) {
    const R = this.R;
    if (x <= R[0].x) return R[0];
    if (x >= R[R.length - 1].x) return R[R.length - 1];
    let a = 0, b = R.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (R[m].x <= x) a = m; else b = m; }
    const t = (x - R[a].x) / ((R[b].x - R[a].x) || 1), r = {};
    for (const c of CAMPOS) r[c] = R[a][c] + (R[b][c] - R[a][c]) * t;
    return r;
  }
  // ponto da superfície em x e no ângulo a (graus: 0 em cima, 90 à direita, 180 embaixo, 270 à esquerda); fora > 0 afasta da superfície
  ponto(x, a, fora = 0) {
    const r = this.sec(x), c = Math.cos(a * RAD), s = Math.sin(a * RAD);
    const e = 2 / Math.max(c >= 0 ? r.nt : r.nb, 0.5);
    const k = 1 + fora / Math.max(0.05, Math.min(r.w / 2, r.ht + r.hb));
    return V(r.x, r.y + (c >= 0 ? r.ht : r.hb) * Math.sign(c) * Math.pow(Math.abs(c), e) * k, r.z + (r.w / 2) * Math.sign(s) * Math.pow(Math.abs(s), e) * k);
  }
  // pedaço da casca entre x0..x1 e a0..a1 (graus)
  casca(o = {}) {
    const { x0 = this.x0, x1 = this.x1, a0 = 0, a1 = 360, seg = 44, passo = 0.03, tampas = true, fora = 0 } = o;
    const nx = Math.max(2, Math.ceil(Math.abs(x1 - x0) / passo));
    const fechado = Math.abs(a1 - a0 - 360) < 1e-6;
    const ns = fechado ? seg : Math.max(2, Math.round(seg * (a1 - a0) / 360));
    const nj = fechado ? ns : ns + 1;
    const pos = [];
    for (let i = 0; i <= nx; i++) {
      const x = x0 + (x1 - x0) * i / nx;
      for (let j = 0; j < nj; j++) { const p = this.ponto(x, a0 + (a1 - a0) * j / ns, fora); pos.push(p.x, p.y, p.z); }
    }
    const idx = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ns; j++) {
      const a = i * nj + j, b = i * nj + (j + 1) % nj, c = (i + 1) * nj + j, d = (i + 1) * nj + (j + 1) % nj;
      idx.push(a, b, c, b, d, c);
    }
    if (fechado && tampas) {
      for (const [i, lado] of [[0, -1], [nx, 1]]) {
        const r = this.sec(i ? x1 : x0);
        if (r.w < 0.02 || r.ht + r.hb < 0.02) continue;
        const c0 = pos.length / 3; pos.push(r.x, r.y + (r.ht - r.hb) / 2, r.z);
        for (let j = 0; j < ns; j++) { const a = i * nj + j, b = i * nj + (j + 1) % nj; if (lado < 0) idx.push(c0, b, a); else idx.push(c0, a, b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // tampa plana na seção x (parede, antepara)
  tampa(x, o = {}) {
    const { seg = 44, a0 = 0, a1 = 360 } = o;
    const r = this.sec(x), pos = [r.x, r.y + (r.ht - r.hb) / 2, r.z], idx = [];
    for (let j = 0; j <= seg; j++) { const p = this.ponto(x, a0 + (a1 - a0) * j / seg); pos.push(p.x, p.y, p.z); }
    for (let j = 1; j <= seg; j++) idx.push(0, j, j + 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  // pontos de uma linha sobre a superfície, passando pelos pares [x, ângulo]
  linha(pares, { passo = 0.03, fora = 0, fechada = false } = {}) {
    const ps = fechada ? [...pares, pares[0]] : pares, out = [];
    for (let i = 0; i < ps.length - 1; i++) {
      const [xa, aa] = ps[i], [xb, ab] = ps[i + 1];
      const pa = this.ponto(xa, aa), pb = this.ponto(xb, ab);
      const n = Math.max(2, Math.ceil(Math.max(pa.distanceTo(pb), Math.abs(ab - aa) * 0.006) / passo));
      for (let k = 0; k < n; k++) out.push(this.ponto(xa + (xb - xa) * k / n, aa + (ab - aa) * k / n, fora));
    }
    if (!fechada) { const [x, a] = ps[ps.length - 1]; out.push(this.ponto(x, a, fora)); }
    return out;
  }
  // moldura: tubo sobre a superfície passando pelos pares [x, ângulo]
  moldura(pares, r, o = {}) {
    const pts = this.linha(pares, o);
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, !!o.fechada, 'centripetal', 0.5), pts.length * 2, r, 8, !!o.fechada);
  }
}
export const casca = (secoes, o = {}) => new Corpo(secoes, o).casca(o);

// ---------- pá de rotor ----------
// ao longo de +X, de r0 a r1; ba = lado do bordo de ataque em Z (-1 ou +1); esp = espessura relativa do perfil
export function pa({ r0, r1, corda, corda2 = corda, esp = 0.12, torcao = 0, n = 16, ba = -1, pontos = 22 }) {
  const perfil = [];
  for (let j = 0; j < pontos; j++) {
    const f = (2 * Math.PI * j) / pontos, xc = 0.5 * (1 + Math.cos(f));
    const yt = 5 * esp * (0.2969 * Math.sqrt(xc) - 0.126 * xc - 0.3516 * xc * xc + 0.2843 * xc ** 3 - 0.1036 * xc ** 4);
    perfil.push([xc, (Math.sin(f) >= 0 ? 1 : -1) * yt]);
  }
  const pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = corda + (corda2 - corda) * t, ang = torcao * (1 - t) * RAD, co = Math.cos(ang), si = Math.sin(ang);
    for (const [xc, yt] of perfil) {
      const z0 = ba * (xc - 0.25) * c * -1, y0 = yt * c;
      pos.push(r0 + (r1 - r0) * t, y0 * co - z0 * si * ba, z0 * co + y0 * si * ba);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < pontos; j++) {
    const a = i * pontos + j, b = i * pontos + (j + 1) % pontos, c = (i + 1) * pontos + j, d = (i + 1) * pontos + (j + 1) % pontos;
    idx.push(a, b, c, b, d, c);
  }
  for (const i of [0, n]) {
    const c0 = pos.length / 3, x = i ? r1 : r0; pos.push(x, 0, 0);
    for (let j = 0; j < pontos; j++) idx.push(c0, i * pontos + j, i * pontos + (j + 1) % pontos);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---------- montagem das peças ----------
// malha(geometria, material) → Mesh; peca(id, ...filhos) → Group marcado com o id da peça; ex(obj, x, y, z) = quanto se afasta na vista explodida
export const malha = (g, mat, o = {}) => {
  const m = new THREE.Mesh(g, mat);
  if (o.p) m.position.set(...o.p);
  if (o.r) m.rotation.set(o.r[0] * RAD, o.r[1] * RAD, o.r[2] * RAD);
  if (o.ex) m.userData.ex = V(...o.ex);
  if (o.sombra === false) m.userData.semSombra = true;
  return m;
};
export const grupo = (filhos, o = {}) => {
  const g = new THREE.Group();
  for (const f of [filhos].flat(Infinity)) if (f) g.add(f);
  if (o.p) g.position.set(...o.p);
  if (o.r) g.rotation.set(o.r[0] * RAD, o.r[1] * RAD, o.r[2] * RAD);
  if (o.ex) g.userData.ex = V(...o.ex);
  return g;
};
