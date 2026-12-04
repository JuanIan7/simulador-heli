// Robinson R22 Beta II modelado por código, peça a peça. Modelo ESQUEMÁTICO: as proporções gerais seguem o POH 1-3
// (rotor 7,67 m, comprimento 8,76 m, altura 2,72 m, esquis 1,93 m, cabine 1,12 m), mas a forma e a posição de cada
// peça são aproximadas, para estudo. Origem no eixo do mastro, ao nível do solo. X = nariz, Y = cima, Z = direita.
import { THREE, materiais, Corpo, junta, cil, entre, caixa, esfera, toro, tubo, placa, pa, gira, espelhaZ, malha, grupo } from '../kit.js';

export function construirR22() {
  const M = materiais({ pintura: 0xf4f2ee, pintura2: 0xe8600a, pa: 0xd9dce0 });
  const P = {};
  const peca = (id, filhos, ex = [0, 0, 0]) => { P[id] = grupo(filhos, { ex }); };
  const dois = (f) => [f(1), f(-1)];           // direita (+Z) e esquerda (−Z)

  const CAB = [1.6, 0, 0];                     // a cabine vai para a frente
  const CAU = [-1.9, 0.3, 0];                  // a cauda vai para trás
  const MOT = [0, -0.9, 0];                   // o motor desce
  const soma = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

  // ================= ROTOR PRINCIPAL =================
  const HY = 2.62; // altura do cubo
  {
    const lamina = pa({ r0: 0.46, r1: 3.7, corda: 0.183, corda2: 0.19, esp: 0.12, torcao: 6, n: 22 });
    const ponta = pa({ r0: 3.7, r1: 3.835, corda: 0.19, corda2: 0.196, esp: 0.12, n: 2 });
    const raiz = junta(
      cil(0.034, 0.27, { eixo: 'x', p: [0.335, 0, 0] }),               // carcaça dos rolamentos de passo
      cil(0.05, 0.1, { eixo: 'x', r2: 0.036, p: [0.25, 0, 0] }),       // bota de mudança de passo
      caixa(0.2, 0.03, 0.15, { p: [0.52, 0, 0.012] }),                 // reforço do pé da pá
      entre([0.27, 0, 0], [0.215, -0.02, -0.105], 0.011),              // braço de passo (pitch horn)
    );
    const aba = caixa(0.3, 0.004, 0.035, { raio: 0, p: [2.75, -0.002, 0.15] }); // compensador (trim tab)
    const umaPa = (ry, ex) => grupo([malha(lamina, M.pa), malha(ponta, M.amarelo), malha(raiz, M.aco), malha(aba, M.alu)], { p: [0, HY, 0], r: [0, ry, -2.2], ex });
    peca('pas', [umaPa(0, [0.8, 0, 0]), umaPa(180, [-0.8, 0, 0])], [0, 2.5, 0]);

    peca('cubo', [
      malha(junta(caixa(0.15, 0.1, 0.1, { p: [0, HY, 0] }), caixa(0.46, 0.018, 0.085, { p: [0, HY + 0.045, 0] }), caixa(0.46, 0.018, 0.085, { p: [0, HY - 0.045, 0] })), M.alu),
      malha(junta(cil(0.017, 0.17, { eixo: 'z', p: [0, HY + 0.012, 0] }), cil(0.014, 0.14, { eixo: 'z', p: [0.2, HY, 0] }), cil(0.014, 0.14, { eixo: 'z', p: [-0.2, HY, 0] }),
        cil(0.026, 0.012, { eixo: 'z', p: [0, HY + 0.012, 0.088] }), cil(0.026, 0.012, { eixo: 'z', p: [0, HY + 0.012, -0.088] })), M.escuro),
      malha(junta(caixa(0.05, 0.03, 0.06, { p: [0.1, HY - 0.07, 0] }), caixa(0.05, 0.03, 0.06, { p: [-0.1, HY - 0.07, 0] })), M.aco), // batentes de queda
    ], [0, 2.1, 0]);

    peca('hastes', [
      malha(junta(entre([0.05, 2.4, -0.1], [0.215, HY - 0.02, -0.105], 0.008), entre([-0.05, 2.4, 0.1], [-0.215, HY - 0.02, 0.105], 0.008)), M.aco),
      malha(junta(esfera(0.016, { p: [0.05, 2.4, -0.1] }), esfera(0.016, { p: [0.215, HY - 0.02, -0.105] }), esfera(0.016, { p: [-0.05, 2.4, 0.1] }), esfera(0.016, { p: [-0.215, HY - 0.02, 0.105] })), M.escuro),
    ], [0, 1.8, 0]);

    peca('prato', [
      malha(junta(cil(0.1, 0.028, { p: [0, 2.345, 0], seg: 32 }), caixa(0.05, 0.024, 0.05, { p: [0.105, 2.345, 0] }), caixa(0.05, 0.024, 0.05, { p: [-0.06, 2.345, 0.09] }), caixa(0.05, 0.024, 0.05, { p: [-0.06, 2.345, -0.09] })), M.escuro), // estrela fixa
      malha(junta(cil(0.094, 0.028, { p: [0, 2.385, 0], seg: 32 }), caixa(0.04, 0.022, 0.06, { p: [0.05, 2.39, -0.1] }), caixa(0.04, 0.022, 0.06, { p: [-0.05, 2.39, 0.1] })), M.alu),                                           // estrela rotativa
      malha(cil(0.044, 0.11, { p: [0, 2.365, 0] }), M.aco),                                                                                                                                                                 // rótula deslizante
      malha(junta(entre([0, 2.4, 0.09], [0, 2.47, 0.06], 0.007), entre([0, 2.47, 0.06], [0, 2.53, 0.03], 0.007), esfera(0.012, { p: [0, 2.47, 0.06] })), M.aco),                                                             // tesoura
    ], [0, 1.5, 0]);

    peca('mastro', [
      malha(cil(0.026, 1.02, { p: [0, 2.09, 0] }), M.aco),
      malha(cil(0.04, 0.05, { p: [0, 2.56, 0] }), M.escuro),
    ], [0, 0.95, 0]);

    const fair = new Corpo([{ x: 1.66, w: 0.13, ht: 0.24, hb: 0.11 }, { x: 1.9, w: 0.105, ht: 0.2, hb: 0.095 }, { x: 2.27, w: 0.095, ht: 0.18, hb: 0.085 }].map((s) => ({ ...s, nt: 1.35, nb: 2 })), { suave: false });
    peca('carenagem', [malha(gira(fair.casca({ seg: 32 }), 0, 0, 90), M.pintura)], [0.75, 1.15, 0]);
    peca('pitot', [malha(junta(cil(0.008, 0.13, { eixo: 'x', p: [0.16, 2.02, 0] }), cil(0.012, 0.03, { eixo: 'x', p: [0.105, 2.02, 0] })), M.alu)], [1.15, 1.2, 0]);

    peca('tubos', [
      malha(junta([0, 120, 240].map((a) => { const x = 0.082 * Math.cos(a * Math.PI / 180), z = 0.082 * Math.sin(a * Math.PI / 180); const k = 0.42; return [entre([x * k, 1.45, z * k], [x * k, 2.24, z * k], 0.008), entre([x * k, 2.24, z * k], [x * 1.25, 2.33, z * 1.25], 0.008), esfera(0.013, { p: [x * 1.25, 2.33, z * 1.25] }), esfera(0.01, { p: [x * k, 2.24, z * k] }), esfera(0.013, { p: [x * k, 1.45, z * k] })]; })), M.alu),
    ], [0, 0.7, 0.6]);
  }

  // ================= TRANSMISSÃO =================
  const TY = 1.44; // altura da linha de transmissão (polia superior, eixos, cone de cauda)
  const PX = -0.8; // posição das polias
  {
    peca('cxp', [
      malha(junta(cil(0.13, 0.17, { p: [0, 1.485, 0], seg: 28 }), cil(0.13, 0.07, { r2: 0.05, p: [0, 1.605, 0], seg: 28 }), cil(0.062, 0.17, { eixo: 'x', p: [-0.17, TY, 0] }), caixa(0.3, 0.02, 0.3, { p: [0, 1.4, 0] })), M.alu),
      malha(junta([[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => cil(0.026, 0.045, { p: [0.125 * a, 1.37, 0.125 * b] }))), M.borracha), // coxins
      malha(cil(0.02, 0.012, { eixo: 'z', p: [0.02, 1.47, 0.132] }), M.azul),                                                                    // visor de óleo
      malha(cil(0.014, 0.03, { p: [0, 1.385, 0.04] }), M.cobre),                                                                                 // bujão com detector de limalha
    ], [0, 0.4, 0]);

    peca('freio', [
      malha(cil(0.05, 0.008, { eixo: 'x', p: [-0.262, TY, 0], seg: 24 }), M.aco),
      malha(caixa(0.04, 0.05, 0.06, { p: [-0.262, TY + 0.05, 0] }), M.vermelho),
    ], [-0.3, 0.75, 0]);

    peca('eixo-emb', [
      malha(cil(0.018, 0.42, { eixo: 'x', p: [-0.5, TY, 0] }), M.aco),
      malha(junta(cil(0.052, 0.008, { eixo: 'x', p: [-0.29, TY, 0], seg: 24 }), cil(0.052, 0.008, { eixo: 'x', p: [-0.7, TY, 0], seg: 24 }), cil(0.03, 0.03, { eixo: 'x', p: [-0.31, TY, 0] }), cil(0.03, 0.03, { eixo: 'x', p: [-0.68, TY, 0] })), M.escuro), // acoplamentos flexíveis e flanges
    ], [-0.25, 0.3, 0]);

    const sulcos = (r, x0) => [-0.027, -0.009, 0.009, 0.027].map((d) => toro(r, 0.007, { eixo: 'x', p: [x0 + d, 0, 0], seg: 36, lados: 6 }));
    peca('polia-sup', [
      malha(junta(cil(0.123, 0.074, { eixo: 'x', p: [PX, 0, 0], seg: 40 }), sulcos(0.123, PX)), M.alu, { p: [0, TY, 0] }),
      malha(cil(0.046, 0.05, { eixo: 'x', p: [PX - 0.06, TY, 0] }), M.escuro), // rolamento superior
    ], [-0.85, 0.3, 0]);
    peca('roda-livre', [
      malha(junta(cil(0.05, 0.12, { eixo: 'x', p: [PX, TY, 0], seg: 28 }), cil(0.058, 0.014, { eixo: 'x', p: [PX + 0.06, TY, 0], seg: 28 })), M.cobre),
    ], [-0.55, 0.3, 0]);
    peca('polia-inf', [
      malha(junta(cil(0.105, 0.074, { eixo: 'x', p: [PX, 0, 0], seg: 40 }), sulcos(0.105, PX)), M.alu, { p: [0, 0.86, 0] }),
      malha(cil(0.15, 0.012, { eixo: 'x', p: [PX + 0.055, 0.86, 0], seg: 48 }), M.escuro), // cremalheira de partida
      malha(cil(0.04, 0.05, { eixo: 'x', p: [PX - 0.055, 0.86, 0] }), M.escuro),            // rolamento inferior
    ], [-0.6, -0.9, 0]);

    const laco = (x) => {
      const pts = [];
      for (let i = 0; i < 56; i++) {
        const a = (2 * Math.PI * i) / 56, uy = Math.sin(a), uz = Math.cos(a);
        const cima = TY * uy + 0.134 >= 0.86 * uy + 0.116;
        pts.push([x, (cima ? TY : 0.86) + (cima ? 0.134 : 0.116) * uy, (cima ? 0.134 : 0.116) * uz]);
      }
      return tubo(pts, 0.011, { fechado: true, seg: 120, lados: 6 });
    };
    peca('correias', [malha(junta(laco(PX - 0.018), laco(PX + 0.018)), M.borracha)], [-1.05, -0.3, 0]);

    peca('atuador', [
      malha(junta(cil(0.028, 0.2, { p: [PX - 0.11, 1.08, 0] }), caixa(0.07, 0.09, 0.07, { p: [PX - 0.11, 0.955, 0] })), M.escuro),
      malha(junta(cil(0.012, 0.2, { p: [PX - 0.11, 1.28, 0] }), entre([PX - 0.11, 1.38, 0], [PX - 0.065, TY, 0], 0.012), entre([PX - 0.11, 0.91, 0], [PX - 0.06, 0.86, 0], 0.012)), M.aco),
    ], [-1.4, -0.3, 0]);
  }

  // ================= CAUDA =================
  const RCX = -4.39; // posição do rotor de cauda
  {
    const cone = new Corpo([{ x: -4.3, y: TY, w: 0.11, h: 0.11 }, { x: -0.98, y: TY, w: 0.33, h: 0.33 }], { suave: false });
    peca('cone', [
      malha(cone.casca({ seg: 28, passo: 0.2 }), M.pintura),
      malha(toro(0.167, 0.012, { eixo: 'x', p: [-0.985, TY, 0], seg: 32 }), M.aco),
      malha(junta([-1.8, -2.6, -3.4].map((x) => toro(cone.sec(x).w / 2 + 0.001, 0.0035, { eixo: 'x', p: [x, TY, 0], seg: 28, lados: 5 }))), M.alu), // linhas de rebites
    ], CAU);

    peca('eixo-rc', [
      malha(cil(0.014, 3.36, { eixo: 'x', p: [-2.62, TY, 0], seg: 12 }), M.aco),
      malha(junta(cil(0.045, 0.008, { eixo: 'x', p: [-0.94, TY, 0], seg: 24 }), cil(0.04, 0.008, { eixo: 'x', p: [-4.3, TY, 0], seg: 24 }), cil(0.035, 0.03, { eixo: 'x', p: [-2.65, TY, 0] }), caixa(0.03, 0.07, 0.02, { p: [-2.65, TY + 0.04, 0] })), M.escuro), // acoplamentos e mancal amortecedor
    ], soma(CAU, [0, 0.75, 0]));

    peca('cx-rc', [
      malha(junta(caixa(0.13, 0.11, 0.1, { p: [RCX, TY, 0] }), cil(0.03, 0.12, { eixo: 'z', p: [RCX, TY, -0.09] }), cil(0.03, 0.06, { eixo: 'x', p: [RCX + 0.09, TY, 0] })), M.alu),
      malha(cil(0.016, 0.01, { eixo: 'x', p: [RCX - 0.068, TY - 0.01, 0] }), M.azul),   // visor de óleo, atrás
      malha(cil(0.012, 0.025, { p: [RCX, TY + 0.065, 0] }), M.vermelho),                // bocal de enchimento
    ], soma(CAU, [-0.6, 0, 0]));

    const lam = gira(pa({ r0: 0.075, r1: 0.47, corda: 0.1, esp: 0.13, n: 8 }), 90, 0, 0);
    const pon = gira(pa({ r0: 0.47, r1: 0.535, corda: 0.1, esp: 0.13, n: 2 }), 90, 0, 0);
    const umaRc = (rz) => grupo([malha(lam, M.branco), malha(pon, M.vermelho), malha(cil(0.02, 0.07, { eixo: 'x', p: [0.05, 0, 0] }), M.aco)], { r: [0, 0, rz] });
    peca('rc', [grupo([
      umaRc(62), umaRc(242),
      malha(junta(caixa(0.07, 0.07, 0.04), cil(0.012, 0.09, { eixo: 'z', p: [0, 0, -0.02] })), M.aco),
      malha(junta(cil(0.03, 0.012, { eixo: 'z', p: [0, 0, -0.06] }), entre([0.02, 0.02, -0.06], [0.05, 0.03, -0.01], 0.005), entre([-0.02, -0.02, -0.06], [-0.05, -0.03, -0.01], 0.005)), M.escuro), // comando de passo
    ], { p: [RCX, TY, -0.175] })], soma(CAU, [-0.6, 0, -0.7]));

    peca('estab-v', [
      malha(placa([[-3.8, 1.5], [-3.99, 2.03], [-4.15, 2.03], [-4.21, 1.5]], 0.022), M.pintura, { ex: [0, 0.45, 0] }),
      malha(placa([[-3.82, 1.38], [-3.97, 0.9], [-4.13, 0.9], [-4.21, 1.38]], 0.022), M.pintura, { ex: [0, -0.45, 0] }),
      malha(junta(placa([[-3.99, 1.9], [-4.03, 2.03], [-4.15, 2.03], [-4.165, 1.9]], 0.024)), M.pintura2, { ex: [0, 0.45, 0] }),
    ], soma(CAU, [-0.1, 0, 0]));
    peca('esqui-cauda', [malha(tubo([[-3.95, 0.92, 0], [-4.04, 0.87, 0], [-4.17, 0.865, 0], [-4.23, 0.9, 0]], 0.011), M.aco)], soma(CAU, [-0.1, -0.95, 0]));
    peca('estab-h', [malha(gira(placa([[-3.74, -0.42], [-3.48, -0.42], [-3.46, 0], [-3.48, 0.42], [-3.74, 0.42]], 0.02), 90, 0, 0, [0, 1.345, 0]), M.pintura)], soma(CAU, [0.15, -0.75, 0]));
    peca('antena', [malha(placa([[-1.75, 1.3], [-1.82, 1.14], [-1.9, 1.14], [-1.93, 1.3]], 0.012), M.branco)], soma(CAU, [0, -0.5, 0]));
  }

  // ================= MOTOR =================
  const EY = 0.86; // altura do eixo do motor
  {
    const cilindro = (x, s) => junta(
      cil(0.066, 0.2, { eixo: 'z', p: [x, EY, s * 0.21] }),
      [-0.07, -0.04, -0.01, 0.02, 0.05, 0.08].map((d) => cil(0.086, 0.007, { eixo: 'z', p: [x, EY, s * (0.21 + d)], seg: 20 })),
      caixa(0.17, 0.17, 0.06, { p: [x, EY, s * 0.335] }),
    );
    peca('motor', [
      malha(junta(caixa(0.62, 0.25, 0.23, { p: [-0.38, EY, 0] }), caixa(0.07, 0.25, 0.23, { p: [-0.035, EY, 0] }), cil(0.05, 0.05, { eixo: 'x', p: [-0.71, EY, 0] })), M.motor),
      malha(junta(cilindro(-0.24, 1), cilindro(-0.52, 1), cilindro(-0.24, -1), cilindro(-0.52, -1)), M.motor),
      malha(junta(dois((s) => [caixa(0.15, 0.12, 0.03, { p: [-0.24, EY, s * 0.375] }), caixa(0.15, 0.12, 0.03, { p: [-0.52, EY, s * 0.375] })]), caixa(0.44, 0.11, 0.2, { p: [-0.38, 0.69, 0] })), M.motor2), // tampas de válvulas e cárter
      malha(junta(entre([-0.3, 0.76, -0.1], [-0.2, 0.93, -0.34], 0.012), cil(0.017, 0.03, { p: [-0.2, 0.94, -0.34] })), M.amarelo), // vareta de óleo (lado esquerdo)
    ], MOT);

    peca('magnetos', [
      malha(junta(dois((s) => [cil(0.042, 0.1, { eixo: 'x', p: [0.045, EY + 0.06, s * 0.065] }), cil(0.03, 0.03, { eixo: 'x', p: [0.105, EY + 0.06, s * 0.065] })])), M.escuro),
      malha(junta(dois((s) => tubo([[0.1, EY + 0.08, s * 0.065], [0.08, EY + 0.17, s * 0.12], [-0.2, EY + 0.15, s * 0.2], [-0.24, EY + 0.09, s * 0.25]], 0.006, { lados: 6 }))), M.vermelho), // cabos de vela
    ], soma(MOT, [0.5, 0, 0]));
    peca('alternador', [
      malha(junta(cil(0.052, 0.11, { eixo: 'x', p: [-0.62, 0.73, -0.25] }), cil(0.03, 0.02, { eixo: 'x', p: [-0.69, 0.73, -0.25] })), M.alu),
      malha(tubo([[-0.7, 0.73, -0.22], [-0.7, 0.78, -0.25], [-0.7, 0.73, -0.28], [-0.7, 0.68, -0.25]], 0.005, { fechado: true, lados: 5 }), M.borracha),
    ], soma(MOT, [-0.05, -0.1, -0.8]));
    peca('partida', [
      malha(junta(cil(0.04, 0.17, { eixo: 'x', p: [-0.6, 0.72, 0.24] }), cil(0.026, 0.05, { eixo: 'x', p: [-0.71, 0.72, 0.24] })), M.escuro),
    ], soma(MOT, [-0.05, -0.1, 0.8]));

    peca('ventoinha', [
      malha(junta(cil(0.27, 0.13, { eixo: 'x', p: [-0.94, EY, 0], seg: 40, aberto: true }), toro(0.2, 0.07, { eixo: 'x', p: [-0.94, EY, 0], seg: 40 }),
        dois((s) => caixa(0.56, 0.035, 0.2, { p: [-0.6, EY + 0.115, s * 0.22], rot: [0, 0, 0] })), dois((s) => caixa(0.12, 0.2, 0.05, { p: [-0.86, EY + 0.06, s * 0.2] }))), M.branco),
      malha(junta(cil(0.2, 0.1, { eixo: 'x', p: [-0.94, EY, 0], seg: 32 }), cil(0.03, 0.03, { eixo: 'x', p: [-1.0, EY, 0], seg: 6 })), M.escuro, { ex: [-0.4, 0, 0] }), // roda da ventoinha e porca
    ], soma(MOT, [-1.45, 0, 0]));

    peca('radiador', [
      malha(junta(caixa(0.2, 0.16, 0.045, { p: [-0.66, 1.03, 0.36] }), [-0.07, -0.035, 0, 0.035, 0.07].map((d) => caixa(0.004, 0.15, 0.052, { raio: 0, p: [-0.66 + d, 1.03, 0.36] }))), M.alu),
      malha(junta(tubo([[-0.57, 1.0, 0.34], [-0.45, 0.98, 0.2], [-0.4, 0.94, 0.1]], 0.009, { lados: 6 }), tubo([[-0.75, 1.0, 0.34], [-0.7, 0.96, 0.18], [-0.62, 0.94, 0.1]], 0.009, { lados: 6 })), M.cobre),
    ], soma(MOT, [-0.2, 0.25, 1.0]));

    const subida = (x, s) => tubo([[x, EY - 0.085, s * 0.3], [x, 0.68, s * 0.3], [(x - 0.56) * 0.4 - 0.56, 0.6, s * 0.2], [-0.56, 0.56, s * 0.14]], 0.02, { lados: 8 });
    peca('escape', [
      malha(junta(cil(0.065, 0.46, { eixo: 'z', p: [-0.56, 0.55, 0] }), esfera(0.065, { p: [-0.56, 0.55, 0.23] }), esfera(0.065, { p: [-0.56, 0.55, -0.23] }),
        subida(-0.24, 1), subida(-0.52, 1), subida(-0.24, -1), subida(-0.52, -1), tubo([[-0.6, 0.53, 0.2], [-0.74, 0.49, 0.3], [-0.92, 0.47, 0.33]], 0.028, { lados: 10 })), M.aco),
      malha(cil(0.08, 0.2, { eixo: 'z', p: [-0.56, 0.55, -0.06] }), M.alu), // capa que aquece o ar do carburador
    ], soma(MOT, [-0.15, -0.6, 0]));

    peca('carb', [
      malha(junta(caixa(0.1, 0.09, 0.1, { p: [-0.3, 0.6, 0] }), cil(0.03, 0.05, { p: [-0.3, 0.655, 0] }), caixa(0.04, 0.04, 0.05, { p: [-0.3, 0.59, 0.07] })), M.alu),
      malha(entre([-0.3, 0.6, 0.095], [-0.33, 0.66, 0.11], 0.006), M.escuro), // braço da manete
    ], soma(MOT, [0.1, -0.45, 0]));
    peca('caixa-ar', [
      malha(caixa(0.17, 0.11, 0.2, { p: [-0.13, 0.57, 0] }), M.preto),
      malha(caixa(0.02, 0.08, 0.16, { p: [-0.225, 0.575, 0] }), M.amarelo),                                                    // elemento do filtro
      malha(tubo([[-0.1, 0.59, 0.1], [-0.07, 0.64, 0.3], [-0.0, 0.76, 0.46], [0.06, 0.82, 0.5]], 0.035, { lados: 10 }), M.preto), // duto de ar frio (tomada do lado direito)
      malha(tubo([[-0.5, 0.52, -0.06], [-0.36, 0.5, -0.12], [-0.2, 0.53, -0.09]], 0.026, { lados: 10 }), M.laranja),             // duto de ar quente
    ], soma(MOT, [0.55, -0.5, 0]));

    peca('bateria', [
      malha(caixa(0.15, 0.16, 0.2, { p: [0.0, 0.72, -0.37] }), M.escuro),
      malha(junta(cil(0.012, 0.02, { p: [-0.03, 0.81, -0.32] })), M.vermelho),
      malha(junta(cil(0.012, 0.02, { p: [-0.03, 0.81, -0.42] })), M.preto),
    ], [0.45, -0.75, -1.05]);
  }

  // ================= COMBUSTÍVEL =================
  {
    const tanque = (s, x0, zc, w, y, ht, hb) => new Corpo([{ x: x0, w: w * 0.5, ht: ht * 0.5, hb: hb * 0.5 }, { x: x0 + 0.05, w: w * 0.94, ht: ht * 0.92, hb: hb * 0.92 }, { x: -0.25, w, ht, hb }, { x: 0.02, w: w * 0.96, ht: ht * 0.95, hb: hb * 0.95 }, { x: 0.07, w: w * 0.6, ht: ht * 0.6, hb: hb * 0.6 }].map((q) => ({ ...q, y, z: s * zc, n: 3.4 })), { sub: 8 });
    peca('tanque-p', [
      malha(tanque(-1, -0.64, 0.37, 0.39, 1.34, 0.27, 0.22).casca({ seg: 36 }), M.pintura),
      malha(junta(cil(0.036, 0.03, { p: [-0.3, 1.62, -0.37] }), cil(0.012, 0.05, { p: [-0.2, 1.1, -0.37] })), M.vermelho), // tampa e sensor de pouco combustível
    ], [0, 0.35, -1.0]);
    peca('tanque-a', [
      malha(tanque(1, -0.44, 0.35, 0.35, 1.39, 0.22, 0.16).casca({ seg: 36 }), M.pintura),
      malha(cil(0.036, 0.03, { p: [-0.2, 1.62, 0.35] }), M.vermelho),
    ], [0, 0.35, 1.0]);
    peca('linha-comb', [
      malha(junta(tubo([[-0.22, 1.13, -0.36], [0.02, 1.0, -0.34], [0.1, 0.93, -0.33]], 0.008, { lados: 6 }), tubo([[0.1, 0.93, -0.33], [0.09, 0.75, -0.26], [0.075, 0.64, -0.2]], 0.008, { lados: 6 }),
        tubo([[0.075, 0.6, -0.2], [-0.05, 0.63, -0.14], [-0.3, 0.62, -0.06]], 0.008, { lados: 6 }), tubo([[-0.1, 1.24, 0.2], [-0.05, 1.12, 0], [-0.12, 1.14, -0.2]], 0.008, { lados: 6 })), M.azul),
      malha(junta(cil(0.03, 0.07, { p: [0.075, 0.61, -0.2] }), cil(0.008, 0.03, { p: [0.075, 0.565, -0.2] })), M.alu), // gascolator e dreno
      malha(junta(caixa(0.035, 0.035, 0.035, { p: [0.1, 0.93, -0.33] }), entre([0.1, 0.93, -0.33], [0.16, 0.96, -0.33], 0.008)), M.vermelho), // válvula de corte
    ], [0.15, -0.2, -1.25]);
  }

  // ================= CÉLULA =================
  const cab = new Corpo([
    { x: 1.65, w: 0.06, ht: 0.04, hb: 0.04, y: 0.92 }, { x: 1.59, w: 0.48, ht: 0.21, hb: 0.19, y: 0.95 }, { x: 1.43, w: 0.84, ht: 0.43, hb: 0.35, y: 0.99 },
    { x: 1.2, w: 1.04, ht: 0.61, hb: 0.45, y: 1.02 }, { x: 0.88, w: 1.12, ht: 0.71, hb: 0.51, y: 1.04 }, { x: 0.5, w: 1.12, ht: 0.71, hb: 0.53, y: 1.04 },
    { x: 0.22, w: 1.04, ht: 0.66, hb: 0.52, y: 1.03 }, { x: 0.12, w: 0.98, ht: 0.6, hb: 0.5, y: 1.02 },
  ].map((s) => ({ ...s, nt: 2.3, nb: 2.9 })));
  const XD0 = 0.28, XD1 = 1.18, AT = 40, AB = 100, XT = 0.74;
  {
    peca('cabine', [
      malha(junta(cab.casca({ a0: AB, a1: 360 - AB }), cab.tampa(0.12), caixa(1.05, 0.02, 0.78, { p: [0.75, 0.63, 0], raio: 0 })), M.pintura),
      malha(cab.casca({ a0: 168, a1: 192, x0: 0.14, x1: 1.6, fora: 0.002 }), M.pintura2),                                    // faixa
      malha(junta(cab.casca({ a0: -AT, a1: AT, x0: 0.12, x1: XT }), cab.casca({ a0: AT, a1: AB, x0: 0.12, x1: XD0 }), cab.casca({ a0: -AB, a1: -AT, x0: 0.12, x1: XD0 }),
        cab.moldura([[XT, -AT], [XT, AT]], 0.013), cab.moldura([[XD1, AT], [XD1, AB]], 0.013), cab.moldura([[XD1, -AT], [XD1, -AB]], 0.013)), M.pintura, { ex: [0, 2.2, 0] }), // teto e colunas
    ], CAB);

    peca('parabrisa', [
      malha(junta(cab.casca({ a0: -AB, a1: AB, x0: XD1, x1: 1.65 }), cab.casca({ a0: -AT, a1: AT, x0: XT, x1: XD1 })), M.vidro),
      malha(cab.moldura([[XT, 0], [1.2, 0], [1.5, 0], [1.63, 0]], 0.011), M.pintura),
      malha(cab.moldura([[1.34, 0], [1.44, 0]], 0.005, { fora: 0.014 }), M.vermelho), // fio de lã
    ], soma(CAB, [1.9, 0.6, 0]));

    const porta = (s) => grupo([
      malha(cab.casca({ a0: s > 0 ? AT : -86, a1: s > 0 ? 86 : -AT, x0: XD0, x1: XD1 }), M.vidro),
      malha(junta(cab.casca({ a0: s > 0 ? 86 : -AB, a1: s > 0 ? AB : -86, x0: XD0, x1: XD1 }), cab.moldura([[XD0, s * AT], [XD1, s * AT], [XD1, s * AB], [XD0, s * AB]], 0.012, { fechada: true })), M.pintura),
      malha(caixa(0.09, 0.02, 0.02, { p: cab.ponto(0.42, s * 92, 0.012).toArray() }), M.escuro),
    ], { ex: [0, 0, s * 1.05] });
    peca('portas', dois(porta), CAB);

    const T = 0.0125;
    const A = [0.12, 0.62, 0.4], B = [0.12, 1.42, 0.3], C = [-0.62, 0.58, 0.36], D = [-0.98, TY, 0.15], F = [-0.3, 1.4, 0.16], G = [-0.98, 1.29, 0.06];
    const lado = junta(entre(A, C, T), entre(B, F, T), entre(F, D, T), entre(C, D, T), entre(A, F, T), entre(C, F, T), entre(C, G, T), entre(A, B, T),
      entre(A, [-0.1, 0.78, 0.13], 0.01), entre(C, [-0.62, 0.78, 0.13], 0.01), [A, B, C, D, F, G].map((p) => esfera(T * 1.25, { p, seg: 8 })));
    const m = (p) => [p[0], p[1], -p[2]];
    peca('estrutura', [malha(junta(lado, espelhaZ(lado), entre(C, m(C), T), entre(F, m(F), T), entre(A, m(A), T), entre(B, m(B), T), entre(G, m(G), T)), M.aco)]);

    const capo = new Corpo([{ x: 0.13, w: 0.32, ht: 0.27 }, { x: -0.3, w: 0.32, ht: 0.27 }, { x: -0.7, w: 0.32, ht: 0.22 }, { x: -0.99, w: 0.335, ht: 0.167 }].map((s) => ({ ...s, y: TY - 0.04, hb: 0.01, nt: 2.6 })));
    peca('capo', [malha(capo.casca({ a0: -90, a1: 90, seg: 40 }), M.pintura)], [-0.55, 1.35, 0]);
  }

  // ================= TREM DE POUSO =================
  {
    const ZS = 0.965;
    peca('esquis', dois((s) => grupo([
      malha(tubo([[1.24, 0.22, s * ZS], [1.12, 0.09, s * ZS], [0.94, 0.036, s * ZS], [0.4, 0.034, s * ZS], [-1.16, 0.034, s * ZS]], 0.03, { lados: 12 }), M.pintura3),
      malha(junta(caixa(0.26, 0.012, 0.05, { raio: 0, p: [0.72, 0.004, s * ZS] }), caixa(0.26, 0.012, 0.05, { raio: 0, p: [-0.62, 0.004, s * ZS] })), M.aco), // sapatas de desgaste
    ])), [0, -2.7, 0]);
    const trav = (x) => junta(tubo([[x, 0.07, -ZS], [x, 0.2, -0.87], [x, 0.4, -0.58], [x, 0.5, -0.3], [x, 0.52, 0], [x, 0.5, 0.3], [x, 0.4, 0.58], [x, 0.2, 0.87], [x, 0.07, ZS]], 0.027, { lados: 12, seg: 64 }),
      cil(0.04, 0.07, { eixo: 'x', p: [x, 0.05, ZS] }), cil(0.04, 0.07, { eixo: 'x', p: [x, 0.05, -ZS] }));
    peca('travessas', [malha(junta(trav(0.72), trav(-0.62)), M.pintura3)], [0, -2.0, 0]);
  }

  // ================= COMANDOS E CABINE POR DENTRO =================
  {
    const assento = (s) => [
      malha(caixa(0.46, 0.17, 0.38, { p: [0.5, 0.725, s * 0.25], raio: 0.02 }), M.pintura3),          // caixa do bagageiro
      malha(junta(caixa(0.44, 0.06, 0.42, { p: [0.5, 0.84, s * 0.26] }), caixa(0.075, 0.58, 0.42, { p: [0.265, 1.13, s * 0.26], rot: [0, 0, 9] })), M.tecido),
      malha(junta(entre([0.2, 1.42, s * 0.42], [0.36, 0.86, s * 0.1], 0.008, { seg: 6 }), entre([0.36, 0.86, s * 0.1], [0.36, 0.86, s * 0.44], 0.008, { seg: 6 })), M.preto), // cinto
    ];
    peca('assentos', dois(assento), soma(CAB, [0, 1.05, 0]));

    const inst = [];
    for (const [y, z] of [[1.3, -0.11], [1.3, 0], [1.3, 0.11], [1.19, -0.11], [1.19, 0], [1.19, 0.11], [1.08, -0.055], [1.08, 0.055]]) inst.push(cil(0.044, 0.012, { eixo: 'x', p: [1.168, y, z], seg: 20 }));
    peca('painel', [
      malha(junta(caixa(0.07, 0.36, 0.36, { p: [1.2, 1.2, 0] }), caixa(0.2, 0.44, 0.2, { p: [1.24, 0.82, 0] }), caixa(0.05, 0.04, 0.3, { p: [1.2, 1.4, 0] })), M.preto),
      malha(junta(inst), M.branco),
      malha(junta([-0.1, -0.06, -0.02].map((z) => caixa(0.01, 0.018, 0.03, { raio: 0, p: [1.172, 1.4, z] }))), M.vermelho),
      malha(junta([0.02, 0.06, 0.1].map((z) => caixa(0.01, 0.018, 0.03, { raio: 0, p: [1.172, 1.4, z] }))), M.amarelo),
      malha(esfera(0.04, { p: [1.24, 1.47, 0] }), M.preto), // bússola
    ], soma(CAB, [0.95, 0.5, 0]));

    peca('ciclico', [
      malha(junta(entre([0.93, 0.61, 0], [0.86, 1.03, 0], 0.014), entre([0.86, 1.03, 0], [0.86, 1.05, 0.27], 0.011), entre([0.86, 1.03, 0], [0.86, 1.05, -0.27], 0.011), esfera(0.028, { p: [0.86, 1.03, 0] })), M.aco),
      malha(junta(dois((s) => entre([0.86, 1.05, s * 0.27], [0.835, 0.93, s * 0.27], 0.018))), M.preto),
      malha(cil(0.02, 0.03, { eixo: 'z', p: [0.9, 0.8, -0.035] }), M.vermelho), // botão da fricção
    ], soma(CAB, [0, 1.6, 0]));

    const col = (z) => [
      malha(junta(entre([0.3, 0.7, z], [0.62, 0.8, z], 0.013), esfera(0.02, { p: [0.3, 0.7, z] })), M.aco),
      malha(entre([0.62, 0.8, z], [0.75, 0.84, z], 0.021), M.preto),          // punho giratório da manete
      malha(caixa(0.035, 0.035, 0.035, { p: [0.775, 0.848, z] }), M.pintura3),   // chave do governador
    ];
    peca('coletivo', [col(0.0), col(-0.455)], soma(CAB, [0, 0.55, 0]));

    const pedal = (z) => junta(caixa(0.025, 0.1, 0.075, { p: [1.31, 0.82, z], rot: [0, 0, 12] }), entre([1.32, 0.77, z], [1.28, 0.69, z], 0.009));
    peca('pedais', [
      malha(junta(pedal(0.17), pedal(0.31), pedal(-0.17), pedal(-0.31), entre([1.28, 0.69, -0.33], [1.28, 0.69, 0.33], 0.01)), M.aco),
    ], soma(CAB, [1.25, -0.25, 0]));
  }

  // ================= LUZES =================
  {
    peca('farois', [
      malha(junta(cil(0.045, 0.02, { eixo: 'x', p: [1.607, 0.9, 0.0] }), cil(0.045, 0.02, { eixo: 'x', p: [1.585, 0.8, 0.0] })), M.luz),
      malha(junta(toro(0.047, 0.006, { eixo: 'x', p: [1.61, 0.9, 0] }), toro(0.047, 0.006, { eixo: 'x', p: [1.588, 0.8, 0] })), M.escuro),
    ], soma(CAB, [1.3, -0.35, 0]));
    peca('luzes', [
      malha(esfera(0.022, { p: cab.ponto(0.2, 98, 0.01).toArray() }), M.verde, { ex: soma(CAB, [0, 0, 0.6]) }),
      malha(esfera(0.022, { p: cab.ponto(0.2, -98, 0.01).toArray() }), M.vermelho, { ex: soma(CAB, [0, 0, -0.6]) }),
      malha(junta(cil(0.022, 0.03, { p: [-2.4, TY + 0.14, 0] }), esfera(0.022, { p: [-2.4, TY + 0.155, 0] })), M.vermelho, { ex: soma(CAU, [0, 0.45, 0]) }), // anticolisão
      malha(esfera(0.018, { p: [-4.215, 1.6, 0] }), M.branco, { ex: soma(CAU, [-0.45, 0.45, 0]) }),                                                        // posição de cauda
    ]);
  }

  return P;
}

// quanto o conjunto sobe ao explodir (para as peças de baixo não entrarem no chão)
export const SOBE_R22 = 2.9;
