// Leonardo AW169 modelado por código, peça a peça. Modelo ESQUEMÁTICO: as medidas gerais seguem o TCDS EASA.R.509
// (rotor principal 12,12 m com 5 pás, rotor de cauda 2,40 m com 3 pás, fuselagem 12,19 m, casco 2,15 m, estabilizador
// 3,21 m) e os folhetos da Leonardo (comprimento 14,65 m, altura 4,50 m). A forma, a pintura e a posição das peças
// internas (tanques, baterias, bagageiro) e o lado do rotor de cauda são aproximados; os equipamentos de missão são
// opcionais. Origem no eixo do mastro, ao nível do solo. X = nariz, Y = cima, Z = direita.
import { materiais, Corpo, junta, cil, entre, caixa, esfera, toro, tubo, placa, pa, gira, malha, grupo } from '../kit.js';

export function construirAW169() {
  const M = materiais({ pintura: 0xc5281c, pintura2: 0xf4f2ee, pintura3: 0x3a3d42, pa: 0x2f3237, vidro: 0x86b4cc, tecido: 0x3c4148 });
  const P = {};
  const peca = (id, filhos, ex = [0, 0, 0]) => { P[id] = grupo(filhos, { ex }); };
  const dois = (f) => [f(1), f(-1)];
  const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const pol = (r, a, y = 0) => [r * Math.cos(a * Math.PI / 180), y, -r * Math.sin(a * Math.PI / 180)]; // gira como rotation.y
  const CAU = [-2.6, 0.4, 0];

  // ================= FUSELAGEM =================
  const fus = new Corpo([
    { x: 4.2, w: 0.1, ht: 0.05, hb: 0.05, y: 1.05 }, { x: 4.07, w: 0.85, ht: 0.3, hb: 0.3, y: 1.05 }, { x: 3.65, w: 1.55, ht: 0.56, hb: 0.5, y: 1.1 },
    { x: 3.05, w: 1.95, ht: 0.86, hb: 0.62, y: 1.15 }, { x: 2.35, w: 2.12, ht: 1.1, hb: 0.69, y: 1.2 }, { x: 1.2, w: 2.15, ht: 1.12, hb: 0.72, y: 1.2 },
    { x: -0.6, w: 2.15, ht: 1.12, hb: 0.72, y: 1.2 }, { x: -1.6, w: 2.0, ht: 1.06, hb: 0.66, y: 1.25 }, { x: -2.4, w: 1.5, ht: 0.86, hb: 0.46, y: 1.45 }, { x: -3.1, w: 0.95, ht: 0.6, hb: 0.32, y: 1.7 },
  ].map((s) => ({ ...s, nt: 2.7, nb: 3.3 })));
  const AT = 50, AB = 112;                       // teto até 50°, portas de 50° a 112°, barriga abaixo
  const XR = 3.75, XW = 2.75, XP0 = 2.15, XP1 = 3.1, XC0 = 0.35, XC1 = 1.95, XF = -3.1;
  {
    peca('fuselagem', [
      malha(junta(
        fus.casca({ a0: -AT, a1: AT, x0: XF, x1: XW }),
        dois((s) => [fus.casca({ a0: s > 0 ? AT : -AB, a1: s > 0 ? AB : -AT, x0: XF, x1: XC0 }), fus.casca({ a0: s > 0 ? AT : -AB, a1: s > 0 ? AB : -AT, x0: XC1, x1: XP0 }), fus.casca({ a0: s > 0 ? 88 : -AB, a1: s > 0 ? AB : -88, x0: XP1, x1: XR })]),
        dois((s) => esfera(0.5, { esc: [1.5, 0.5, 0.36], p: [-0.85, 0.78, s * 1.0] })),                     // carenagens do trem principal
      ), M.pintura),
      malha(junta(fus.casca({ a0: AB, a1: 360 - AB, x0: XF, x1: XR }), fus.tampa(XF), caixa(5.6, 0.03, 1.9, { raio: 0, p: [0.6, 0.74, 0] }), caixa(0.03, 1.5, 1.9, { raio: 0, p: [-0.02, 1.5, 0] })), M.pintura3), // barriga, piso e parede traseira da cabine
      malha(junta(dois((s) => fus.casca({ a0: s > 0 ? 98 : -AB, a1: s > 0 ? AB : -98, x0: XF, x1: XC0, fora: 0.004 })), dois((s) => fus.casca({ a0: s > 0 ? 98 : -AB, a1: s > 0 ? AB : -98, x0: XP1, x1: XR, fora: 0.004 }))), M.pintura2), // faixa
      malha(junta(dois((s) => fus.casca({ a0: s > 0 ? 58 : -86, a1: s > 0 ? 86 : -58, x0: -1.25, x1: -0.3, fora: 0.004 }))), M.vidro),                                                                              // janelas traseiras
    ]);
    peca('radome', [malha(fus.casca({ x0: XR, x1: 4.2, seg: 40 }), M.pintura3), malha(fus.tampa(XR), M.pintura3)], [2.6, 0, 0]);
    peca('parabrisa', [
      malha(junta(fus.casca({ a0: -AT, a1: AT, x0: XW, x1: XR }), dois((s) => fus.casca({ a0: s > 0 ? AT : -88, a1: s > 0 ? 88 : -AT, x0: XP1, x1: XR })), dois((s) => fus.casca({ a0: s > 0 ? 116 : -150, a1: s > 0 ? 150 : -116, x0: 3.25, x1: 3.72, fora: 0.005 }))), M.vidro),
      malha(junta(fus.moldura([[XW, 0], [3.3, 0], [XR, 0]], 0.03), fus.moldura([[XW, -AT], [XW, AT]], 0.03), fus.moldura([[XR, -88], [XR, 88]], 0.025), dois((s) => fus.moldura([[XP1, s * AT], [XR, s * AT]], 0.025)), dois((s) => fus.moldura([[XP1, s * 88], [XR, s * 88]], 0.02))), M.pintura),
    ], [1.7, 0.6, 0]);
    const portaPil = (s) => grupo([
      malha(fus.casca({ a0: s > 0 ? 54 : -90, a1: s > 0 ? 90 : -54, x0: XP0 + 0.06, x1: XP1 - 0.06 }), M.vidro),
      malha(junta(fus.casca({ a0: s > 0 ? 90 : -AB, a1: s > 0 ? AB : -90, x0: XP0, x1: XP1 }), fus.casca({ a0: s > 0 ? AT : -54, a1: s > 0 ? 54 : -AT, x0: XP0, x1: XP1 }),
        fus.moldura([[XP0, s * AT], [XP1, s * AT], [XP1, s * AB], [XP0, s * AB]], 0.022, { fechada: true })), M.pintura),
      malha(caixa(0.14, 0.03, 0.03, { p: fus.ponto(2.3, s * 94, 0.02).toArray() }), M.escuro),
    ], { ex: [0, 0, s * 3.4] });
    peca('portas-pil', dois(portaPil));
    const portaCab = (s) => grupo([
      malha(fus.casca({ a0: s > 0 ? 56 : -88, a1: s > 0 ? 88 : -56, x0: XC0 + 0.2, x1: XC1 - 0.2 }), M.vidro),
      malha(junta(fus.casca({ a0: s > 0 ? 88 : -AB, a1: s > 0 ? AB : -88, x0: XC0, x1: XC1 }), fus.casca({ a0: s > 0 ? AT : -56, a1: s > 0 ? 56 : -AT, x0: XC0, x1: XC1 }),
        fus.casca({ a0: s > 0 ? 56 : -88, a1: s > 0 ? 88 : -56, x0: XC0, x1: XC0 + 0.2 }), fus.casca({ a0: s > 0 ? 56 : -88, a1: s > 0 ? 88 : -56, x0: XC1 - 0.2, x1: XC1 }),
        fus.moldura([[XC0, s * AT], [XC1, s * AT], [XC1, s * AB], [XC0, s * AB]], 0.022, { fechada: true })), M.pintura),
      malha(fus.casca({ a0: s > 0 ? 98 : -AB, a1: s > 0 ? AB : -98, x0: XC0, x1: XC1, fora: 0.004 }), M.pintura2),
      malha(caixa(0.16, 0.03, 0.03, { p: fus.ponto(1.75, s * 93, 0.02).toArray() }), M.escuro),
    ], { ex: [0, 0, s > 0 ? 4.8 : -2.2] });
    peca('portas-cab', dois(portaCab));
  }

  // ================= POR DENTRO =================
  {
    const banco = (x, z, alto = 0.62) => [
      malha(junta(caixa(0.48, 0.1, 0.48, { p: [x, 1.08, z] }), caixa(0.1, alto, 0.46, { p: [x - 0.24, 1.08 + alto / 2, z], rot: [0, 0, 8] }), caixa(0.1, 0.16, 0.26, { p: [x - 0.29, 1.2 + alto, z] })), M.tecido),
      malha(junta(caixa(0.36, 0.3, 0.36, { p: [x, 0.9, z] })), M.escuro),
    ];
    peca('assentos-pil', dois((s) => grupo(banco(2.5, s * 0.52, 0.7), { ex: [0, 0, s * 2.2] })));
    peca('painel', [
      malha(junta(caixa(0.14, 0.44, 1.56, { p: [3.18, 1.42, 0] }), caixa(0.34, 0.05, 1.66, { p: [3.1, 1.67, 0] }), caixa(0.78, 0.34, 0.3, { p: [2.78, 0.93, 0] }), caixa(0.2, 0.5, 0.3, { p: [3.1, 1.1, 0] })), M.preto),
      malha(junta([-0.5, 0, 0.5].map((z) => caixa(0.012, 0.27, 0.36, { raio: 0, p: [3.105, 1.44, z] })), caixa(0.012, 0.09, 0.09, { raio: 0, p: [3.105, 1.44, 0.25] })), M.tela),       // 3 telas e instrumento reserva
      malha(junta(dois((s) => caixa(0.2, 0.012, 0.11, { raio: 0, p: [2.85, 1.107, s * 0.07] }))), M.tela),                                                                              // painéis de toque
    ], [0.5, 1.9, 0]);
    const ciclico = (z) => junta(entre([2.86, 0.78, z], [2.8, 1.2, z], 0.016), entre([2.8, 1.2, z], [2.77, 1.32, z], 0.026));
    const coletivo = (z) => junta(entre([2.3, 0.86, z], [2.62, 1.0, z], 0.016), entre([2.62, 1.0, z], [2.74, 1.05, z], 0.026));
    const pedal = (z) => junta(caixa(0.03, 0.12, 0.1, { p: [3.32, 0.94, z], rot: [0, 0, 14] }), entre([3.33, 0.9, z], [3.28, 0.78, z], 0.012));
    peca('comandos', [
      malha(junta(ciclico(0.52), ciclico(-0.52), coletivo(0.24), coletivo(-0.8), [0.4, 0.64, -0.4, -0.64].map(pedal)), M.escuro),
    ], [0.3, 3.0, 0]);
    peca('cabine-int', [
      malha(junta(caixa(1.86, 0.06, 0.46, { p: [1.02, 1.02, -0.6] }), dois((s) => entre([0.2, 0.78, -0.6 + s * 0.2], [0.2, 0.99, -0.6 + s * 0.2], 0.02)), dois((s) => entre([1.85, 0.78, -0.6 + s * 0.2], [1.85, 0.99, -0.6 + s * 0.2], 0.02))), M.alu), // maca
      malha(junta(caixa(1.8, 0.08, 0.42, { p: [1.02, 1.09, -0.6] }), caixa(0.3, 0.07, 0.36, { p: [1.75, 1.16, -0.6] })), M.branco),
      ...banco(0.42, 0.56), ...banco(0.42, 0.0), ...banco(1.75, 0.6),
      malha(junta(caixa(0.3, 0.9, 0.5, { p: [1.05, 1.22, 0.78] })), M.pintura2),                                                                                                          // armário de equipamento médico
      malha(junta(caixa(0.012, 0.16, 0.22, { raio: 0, p: [0.9, 1.45, 0.78] })), M.tela),
    ], [0, 0, 3.2]);
    peca('bagageiro', [malha(caixa(1.15, 0.8, 1.3, { p: [-1.5, 1.42, 0], raio: 0.06 }), M.pintura3), malha(caixa(0.5, 0.3, 0.4, { p: [-1.5, 1.2, 0.5] }), M.laranja)], [0, 0, 3.0]);
    peca('tanques', [
      malha(junta(dois((s) => caixa(0.62, 0.95, 0.88, { p: [-0.42, 1.25, s * 0.5], raio: 0.1 }))), M.azul),
      malha(junta(cil(0.05, 0.05, { eixo: 'z', p: [-0.42, 1.55, -0.96] }), entre([-0.42, 1.2, -0.06], [-0.42, 1.2, 0.06], 0.03)), M.vermelho),                                              // bocal (lado esquerdo) e interligação
    ], [0, -1.15, 0]);
    peca('baterias', [malha(junta(caixa(0.3, 0.2, 0.34, { p: [3.48, 0.92, 0.22] }), caixa(0.22, 0.16, 0.24, { p: [3.5, 0.9, -0.22] })), M.escuro), malha(junta(cil(0.015, 0.03, { p: [3.42, 1.03, 0.22] }), cil(0.015, 0.03, { p: [3.46, 0.99, -0.22] })), M.vermelho)], [1.6, -1.0, 0]);
  }

  // ================= MOTORES E CAPÔ =================
  const RY = 3.75; // altura do cubo do rotor
  {
    const capo = new Corpo([{ x: 1.75, w: 0.5, ht: 0.04 }, { x: 1.25, w: 1.25, ht: 0.42 }, { x: 0.3, w: 1.62, ht: 0.8 }, { x: -0.8, w: 1.72, ht: 0.82 }, { x: -1.9, w: 1.5, ht: 0.64 }, { x: -2.75, w: 0.8, ht: 0.28 }].map((s) => ({ ...s, y: 2.26, hb: 0.02, nt: 2.9 })));
    peca('capo', [malha(capo.casca({ a0: -90, a1: 90, seg: 44 }), M.pintura), malha(capo.casca({ a0: -14, a1: 14, x0: -2.6, x1: 1.6, fora: 0.004 }), M.pintura2)], [0, 4.2, 0]);
    peca('entradas', dois((s) => grupo([
      malha(esfera(0.2, { esc: [1.5, 1.0, 0.35], p: capo.ponto(-0.05, s * 62, 0.0).toArray() }), M.preto),
      malha(gira(toro(0.2, 0.03, { eixo: 'z', seg: 28 }), 0, 0, 0, capo.ponto(-0.05, s * 62, 0.03).toArray()).scale(1, 1, 1), M.alu),
    ], { ex: [0, 0, s * 1.7] })), [0, 2.9, 0]);
    peca('escapes', dois((s) => grupo([malha(junta(entre([-1.72, 2.72, s * 0.45], [-2.05, 2.86, s * 0.66], 0.15, { seg: 20 }), entre([-2.05, 2.86, s * 0.66], [-2.3, 2.93, s * 0.86], 0.16, { r2: 0.18, seg: 20 })), M.aco)], { ex: [0, 0, s * 0.9] })), [-1.7, 2.5, 0]);
    const motor = (s) => grupo([
      malha(junta(cil(0.19, 0.62, { eixo: 'x', p: [-1.15, 2.62, s * 0.42], seg: 28 }), cil(0.19, 0.2, { eixo: 'x', r2: 0.12, p: [-0.74, 2.62, s * 0.42], seg: 28 }), cil(0.14, 0.26, { eixo: 'x', r2: 0.19, p: [-1.59, 2.62, s * 0.42], seg: 28 })), M.aco),
      malha(junta(caixa(0.3, 0.2, 0.3, { p: [-1.1, 2.42, s * 0.42] }), cil(0.07, 0.2, { eixo: 'x', p: [-1.1, 2.46, s * 0.62] })), M.motor2),                 // caixa de acessórios e gerador-partida
      malha(entre([-0.64, 2.62, s * 0.42], [-0.3, 2.6, s * 0.3], 0.045), M.escuro),                                                                           // eixo de saída até a caixa principal
      malha(caixa(0.16, 0.1, 0.12, { p: [-1.2, 2.84, s * 0.42] }), M.laranja),                                                                                // FADEC
    ], { ex: [0, 0, s * 1.6] });
    peca('motor-e', [motor(-1)], [-0.5, 1.6, 0]);
    peca('motor-d', [motor(1)], [-0.5, 1.6, 0]);
  }

  // ================= TRANSMISSÃO =================
  {
    peca('cxp', [
      malha(junta(cil(0.42, 0.44, { p: [0, 2.58, 0], seg: 36 }), cil(0.42, 0.22, { r2: 0.15, p: [0, 2.91, 0], seg: 36 }), dois((s) => cil(0.11, 0.2, { eixo: 'x', p: [-0.38, 2.6, s * 0.3] })), cil(0.09, 0.22, { eixo: 'x', p: [-0.5, 2.48, 0] })), M.alu),
      malha(junta([45, 135, 225, 315].map((a) => caixa(0.12, 0.12, 0.12, { p: pol(0.5, a, 2.38) }))), M.escuro),          // apoios
      malha(caixa(0.3, 0.26, 0.42, { p: [0.5, 2.62, 0] }), M.motor),                                                       // radiador de óleo
      malha(junta([30, 150, 270].map((a) => cil(0.025, 0.04, { p: pol(0.43, a, 2.42) }))), M.cobre),                       // detectores de partículas
    ], [0, 1.6, 0]);
    peca('freio', [malha(cil(0.14, 0.02, { eixo: 'x', p: [-0.66, 2.48, 0], seg: 28 }), M.aco), malha(caixa(0.07, 0.1, 0.12, { p: [-0.66, 2.6, 0] }), M.vermelho)], [-1.3, 2.3, 0]);
    peca('hidraulica', [
      malha(junta(dois((s) => [cil(0.07, 0.22, { eixo: 'z', p: [0.1, 2.52, s * 0.52] }), caixa(0.22, 0.2, 0.16, { p: [0.25, 2.78, s * 0.42] })])), M.verde),
      malha(junta(dois((s) => tubo([[0.1, 2.55, s * 0.6], [0.2, 2.7, s * 0.55], [0.25, 2.78, s * 0.48]], 0.014, { lados: 6 }))), M.aco),
    ], [1.3, 2.2, 0]);
    peca('eixo-rc', [
      malha(junta(entre([-0.7, 2.48, 0], [-3.05, 2.36, 0], 0.035), entre([-3.05, 2.36, 0], [-6.72, 2.52, 0], 0.035), entre([-6.78, 2.56, 0], [-7.36, 3.24, 0.02], 0.035)), M.aco),
      malha(junta([-1.6, -3.05, -4.3, -5.5].map((x) => cil(0.07, 0.05, { eixo: 'x', p: [x, x > -3.05 ? 2.48 + (x + 0.7) * 0.051 : 2.36 + (-3.05 - x) * 0.0436, 0] }))), M.escuro), // mancais e acoplamentos
    ], soma(CAU, [0, 1.6, 0]));
    peca('cx-int', [malha(junta(caixa(0.22, 0.2, 0.2, { p: [-6.76, 2.54, 0] }), cil(0.07, 0.1, { eixo: 'x', p: [-6.62, 2.52, 0] })), M.alu), malha(cil(0.02, 0.03, { p: [-6.76, 2.42, 0] }), M.cobre)], soma(CAU, [-0.9, 0.9, 0]));
    peca('cx-rc', [malha(junta(caixa(0.26, 0.24, 0.24, { p: [-7.39, 3.3, 0.02] }), cil(0.08, 0.2, { eixo: 'z', p: [-7.39, 3.3, 0.2] })), M.alu), malha(cil(0.02, 0.03, { p: [-7.39, 3.17, 0.02] }), M.cobre)], soma(CAU, [-2.4, 1.3, 0]));
  }

  // ================= ROTOR PRINCIPAL =================
  {
    const ANG = [0, 72, 144, 216, 288];
    peca('mastro', [malha(junta(cil(0.075, 0.72, { p: [0, 3.36, 0], seg: 24 }), cil(0.11, 0.06, { p: [0, 3.05, 0], seg: 24 })), M.aco)], [0, 5.0, 0]);
    peca('servos', [
      malha(junta([40, 160, 280].map((a) => [entre(pol(0.27, a, 2.96), pol(0.27, a, 3.18), 0.045), entre(pol(0.27, a, 3.18), pol(0.27, a, 3.3), 0.02)])), M.verde),
      malha(junta([40, 160, 280].map((a) => esfera(0.035, { p: pol(0.27, a, 3.3) }))), M.escuro),
    ], [0, 2.9, 0]);
    peca('prato', [
      malha(junta(cil(0.3, 0.05, { p: [0, 3.31, 0], seg: 36 }), [40, 160, 280].map((a) => caixa(0.1, 0.045, 0.1, { p: pol(0.29, a, 3.31) }))), M.escuro),          // parte fixa
      malha(junta(cil(0.28, 0.05, { p: [0, 3.37, 0], seg: 36 }), cil(0.11, 0.16, { p: [0, 3.34, 0] })), M.alu),                                                    // parte rotativa
      malha(junta(ANG.map((a) => [entre(pol(0.27, a + 24, 3.39), pol(0.36, a + 20, RY - 0.03), 0.014), esfera(0.026, { p: pol(0.27, a + 24, 3.39) }), esfera(0.026, { p: pol(0.36, a + 20, RY - 0.03) })])), M.aco), // hastes de passo
      malha(junta(entre(pol(0.2, 10, 3.4), pol(0.14, 10, 3.52), 0.014), entre(pol(0.14, 10, 3.52), pol(0.09, 10, 3.62), 0.014)), M.aco),                           // tesoura
    ], [0, 5.9, 0]);
    peca('cubo', [
      malha(junta(cil(0.2, 0.2, { p: [0, RY, 0], seg: 30 }), esfera(0.2, { esc: [1, 0.45, 1], p: [0, RY + 0.11, 0] }), ANG.map((a) => gira(caixa(0.4, 0.13, 0.15, { p: [0.36, 0, 0] }), 0, a, 0, [0, RY, 0]))), M.alu),
      malha(junta(ANG.map((a) => esfera(0.085, { p: pol(0.58, a, RY) }))), M.borracha),                                                                             // rolamentos elastoméricos
    ], [0, 6.9, 0]);
    peca('amortecedores', [
      malha(junta(ANG.map((a) => [entre(pol(0.78, a + 13, RY), pol(0.78, a + 59, RY), 0.038), entre(pol(0.78, a + 13, RY), pol(0.74, a + 4, RY), 0.02), entre(pol(0.78, a + 59, RY), pol(0.74, a + 68, RY), 0.02)])), M.cobre),
    ], [0, 7.6, 0]);
    const lam = pa({ r0: 1.05, r1: 5.8, corda: 0.4, corda2: 0.4, esp: 0.11, torcao: 7, n: 24 });
    const ponta = pa({ r0: 5.8, r1: 6.06, corda: 0.4, corda2: 0.24, esp: 0.11, n: 4 });
    const punho = junta(caixa(0.44, 0.1, 0.2, { p: [0.87, 0, 0.02] }), cil(0.06, 0.12, { eixo: 'x', p: [0.63, 0, 0] }), entre([0.72, 0, 0], [0.42, -0.03, -0.14], 0.02));
    peca('pas', ANG.map((a) => grupo([malha(lam, M.pa), malha(ponta, M.amarelo), malha(punho, M.aco)], { p: [0, RY, 0], r: [0, a, -1.6], ex: pol(1.6, a) })), [0, 8.2, 0]);
  }

  // ================= CAUDA =================
  {
    const cone = new Corpo([{ x: -6.95, y: 2.3, w: 0.34, ht: 0.22, hb: 0.2 }, { x: -4.4, y: 2.03, w: 0.6, ht: 0.36, hb: 0.3 }, { x: XF, y: 1.7, w: 0.95, ht: 0.6, hb: 0.32 }].map((s) => ({ ...s, nt: 2.7, nb: 3.3 })), { suave: false });
    peca('cone', [
      malha(cone.casca({ seg: 36, passo: 0.25 }), M.pintura),
      malha(junta(dois((s) => cone.casca({ a0: s > 0 ? 80 : -112, a1: s > 0 ? 112 : -80, fora: 0.004, passo: 0.25 }))), M.pintura2),
      malha(cone.casca({ a0: -9, a1: 9, x0: -6.7, x1: -3.15, fora: 0.03, passo: 0.25 }), M.pintura3),                 // tampa do eixo do rotor de cauda
    ], CAU);
    peca('deriva', [
      malha(placa([[-6.2, 2.4], [-7.0, 3.82], [-7.72, 3.82], [-7.6, 3.0], [-7.25, 2.12], [-6.65, 2.06]], 0.15), M.pintura),
      malha(placa([[-6.93, 3.7], [-7.0, 3.82], [-7.72, 3.82], [-7.7, 3.7]], 0.156), M.pintura2),
    ], soma(CAU, [-1.6, 0.5, 0]));
    peca('estab-h', [malha(gira(placa([[-6.42, -1.605], [-5.86, -1.605], [-5.78, -0.2], [-5.78, 0.2], [-5.86, 1.605], [-6.42, 1.605]], 0.06), 90, 0, 0, [0, 2.12, 0]), M.pintura)], soma(CAU, [0, -1.4, 0]));
    const lamC = gira(pa({ r0: 0.2, r1: 1.08, corda: 0.2, esp: 0.12, n: 10 }), 90, 0, 0);
    const ponC = gira(pa({ r0: 1.08, r1: 1.2, corda: 0.2, corda2: 0.14, esp: 0.12, n: 2 }), 90, 0, 0);
    const umaC = (rz) => grupo([malha(lamC, M.pa), malha(ponC, M.amarelo), malha(cil(0.035, 0.14, { eixo: 'x', p: [0.14, 0, 0] }), M.aco)], { r: [0, 0, rz] });
    peca('rc', [grupo([umaC(90), umaC(210), umaC(330), malha(junta(cil(0.11, 0.1, { eixo: 'z', seg: 24 }), esfera(0.09, { esc: [1, 1, 0.6], p: [0, 0, 0.07] })), M.alu),
      malha(junta([90, 210, 330].map((a) => esfera(0.04, { p: [0.12 * Math.cos(a * Math.PI / 180), 0.12 * Math.sin(a * Math.PI / 180), 0.03] }))), M.borracha)], { p: [-7.39, 3.3, 0.36] })], soma(CAU, [-2.4, 1.3, 1.4]));
    peca('servo-rc', [malha(junta(cil(0.045, 0.24, { eixo: 'z', p: [-7.39, 3.3, -0.22] }), cil(0.02, 0.1, { eixo: 'z', p: [-7.39, 3.3, -0.06] })), M.verde)], soma(CAU, [-2.4, 1.3, -1.0]));
  }

  // ================= TREM DE POUSO =================
  {
    const roda = (r, l, p) => [malha(gira(toro(r - l * 0.42, l * 0.42, { eixo: 'z', seg: 28, lados: 12 }), 0, 0, 0, p), M.borracha), malha(cil(r - l * 0.62, l * 0.5, { eixo: 'z', p, seg: 20 }), M.alu)];
    peca('trem-nariz', [
      malha(junta(cil(0.05, 0.3, { p: [3.0, 0.62, 0] }), cil(0.035, 0.28, { p: [3.0, 0.36, 0] }), cil(0.025, 0.3, { eixo: 'z', p: [3.0, 0.2, 0] }), entre([3.0, 0.5, 0], [2.78, 0.72, 0], 0.02)), M.aco),
      ...roda(0.2, 0.11, [3.0, 0.2, 0.12]), ...roda(0.2, 0.11, [3.0, 0.2, -0.12]),
    ], [0.4, -1.9, 0]);
    peca('trem-princ', dois((s) => grupo([
      malha(junta(entre([-0.55, 0.72, s * 0.98], [-0.95, 0.25, s * 1.08], 0.05), entre([-0.95, 0.72, s * 0.98], [-0.95, 0.33, s * 1.05], 0.035), cil(0.03, 0.16, { eixo: 'z', p: [-0.95, 0.25, s * 1.14] })), M.aco),
      ...roda(0.25, 0.16, [-0.95, 0.25, s * 1.22]),
      malha(cil(0.1, 0.03, { eixo: 'z', p: [-0.95, 0.25, s * 1.12], seg: 20 }), M.vermelho),          // freio
    ], { ex: [0, 0, s * 0.6] })), [0, -1.9, 0]);
  }

  // ================= EQUIPAMENTOS DE MISSÃO =================
  {
    peca('guincho', [
      malha(junta(caixa(0.5, 0.2, 0.22, { p: [1.6, 2.36, 1.02] }), entre([1.45, 2.32, 0.95], [1.45, 2.12, 0.8], 0.03), entre([1.75, 2.32, 0.95], [1.75, 2.12, 0.8], 0.03)), M.pintura2),
      malha(junta(cil(0.09, 0.2, { eixo: 'x', p: [1.6, 2.3, 1.2], seg: 20 }), entre([1.6, 2.22, 1.22], [1.6, 2.02, 1.22], 0.006), toro(0.03, 0.008, { eixo: 'z', p: [1.6, 1.99, 1.22], seg: 14, lados: 6 })), M.escuro),
    ], [0, 0.9, 2.1]);
    peca('gancho', [malha(junta(caixa(0.2, 0.1, 0.14, { p: [0, 0.44, 0] }), toro(0.05, 0.016, { eixo: 'z', p: [0, 0.35, 0], seg: 16, lados: 8, arco: Math.PI * 1.5 })), M.amarelo)], [0, -1.5, 0]);
    peca('farol', [malha(junta(cil(0.13, 0.2, { eixo: 'x', p: [3.3, 0.48, 0.42], seg: 22 }), entre([3.26, 0.6, 0.42], [3.26, 0.7, 0.42], 0.03)), M.escuro), malha(cil(0.115, 0.02, { eixo: 'x', p: [3.41, 0.48, 0.42], seg: 22 }), M.luz)], [1.3, -1.3, 0.3]);
    peca('flutuadores', dois((s) => grupo([
      malha(junta(caixa(0.9, 0.2, 0.14, { p: [2.75, 0.66, s * 0.94], raio: 0.06 }), caixa(1.0, 0.22, 0.14, { p: [-1.75, 0.86, s * 0.96], raio: 0.06 })), M.amarelo),
    ], { ex: [0, 0, s * 1.7] })), [0, -0.5, 0]);
    peca('luzes', [
      malha(junta(dois((s) => cil(0.07, 0.03, { p: [2.2, 0.47, s * 0.3], seg: 18 }))), M.luz, { ex: [0.2, -1.3, 0] }),                                          // luzes de pouso
      malha(esfera(0.045, { p: [-6.1, 2.12, 1.62] }), M.verde, { ex: soma(CAU, [0, -1.4, 0.5]) }),
      malha(esfera(0.045, { p: [-6.1, 2.12, -1.62] }), M.vermelho, { ex: soma(CAU, [0, -1.4, -0.5]) }),
      malha(junta(cil(0.045, 0.06, { p: [-7.35, 3.87, 0] }), esfera(0.045, { p: [-7.35, 3.9, 0] })), M.vermelho, { ex: soma(CAU, [-1.6, 1.0, 0]) }),             // anticolisão
    ]);
  }

  return P;
}

export const SOBE_AW169 = 2.3;
