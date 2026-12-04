// Aeronaves da Vista explodida. Para acrescentar uma: criar <id>.js (texto das peças) e <id>.modelo.js (desenho) nesta
// pasta, seguindo o R22, e incluir uma linha aqui. O desenho só é baixado quando a aeronave é escolhida.
export const AERONAVES = [
  { id: 'r22', curto: 'R22', nome: 'Robinson R22 Beta II', sub: 'Instrução · pistão', carregar: () => import('./r22.js') },
  { id: 'aw169', curto: 'AW169', nome: 'Leonardo AW169', sub: 'CBMERJ · biturbina', carregar: () => import('./aw169.js') },
];
