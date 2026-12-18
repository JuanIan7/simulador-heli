// Aba "Tutoriais" do Hangar da Turma: vídeos que mostram como usar o Hangar e vídeos de estudo.
// Os vídeos ficam no Google Drive da turma (pasta "Tutoriais em vídeo", dentro da pasta de materiais); aqui vai só o link,
// para o site continuar leve. Vídeo novo: subir na pasta do Drive e acrescentar uma linha em TUTORIAIS (o mais novo aparece primeiro).
export const TUTORIAIS_PASTA = '1MiDfnPVzufwQsT3R8PUkgxX0mLFs9UMs';
export const TUTORIAIS = [
  { id: 'prevoo-r22-p1-2026-12-18', data: '2026-12-18', dur: '2 min 48 s', drive: '1Mer3EZemds6pvMeP-sUedTNoqqJ3HZ9t',
    titulo: 'Pré-voo externo do R22, parte 1: janela de inspeção',
    desc: 'Vídeo de estudo com a primeira parte do pré-voo externo do R22, na ordem do cartão da EACAR: cada item aparece destacado em laranja no lugar certo da aeronave, com narração e legenda. Conferido no POH e no manual de manutenção da Robinson.',
    topicos: ['Master switch, luzes de óleo e alternador', 'Teste das luzes de aviso: MR TEMP, MR CHIP, TR CHIP e LOW FUEL (segurar cerca de 3 s)', 'Liquidômetro, strobe e luzes de navegação', 'Tanque auxiliar, transmissão principal e freio do rotor', 'Flexplate, yoke flanges, Telatemp, roda livre e tomada estática', 'Terminais, treliças, braçadeiras, controle do rotor de cauda e janela fechada'] },
  { id: 'caderno-2026-12-08', data: '2026-12-08', dur: '3 min 2 s', drive: '14d8XFOCJ9LfZRbsOfgkOwqqSBg7VFEbh',
    titulo: 'Meus materiais, o caderno e o PDF com o caderno ao lado',
    desc: 'O caderno digital só seu, em Estudo › Meus materiais: escrever, desenhar, figuras prontas, folha e régua, enviar em PDF ou Word. E como estudar um PDF com o caderno do lado, copiando trechos do PDF para a nota.',
    topicos: ['Meus materiais: notas, cadernos e arquivos, só você vê', 'A folha do caderno: Texto, Ditar, Desenho, Figuras e Página', 'Enviar a nota ou o caderno em PDF ou Word', 'Estudar com caderno: PDF de um lado, caderno do outro', 'Selecionar texto no PDF e colar no caderno'] },
  { id: 'apresentacao-2026-11-20', data: '2026-11-20', dur: '3 min 56 s', drive: '1Zw5lKKYGydzBVInLPJLeQ1mFD4z4ezUz',
    titulo: 'Como funciona o Hangar e o que tem de novo',
    desc: 'Um passeio pelo Hangar inteiro, com legenda: como navegar, Tempo, Conversões, a calculadora científica, Checklists, Treino, Estudo, Materiais, o botão Dúvidas, com o atendente de inteligência artificial, e esta aba de Tutoriais.',
    topicos: ['Navegação pelos cinco assuntos', 'Tempo para o voo, Conversões e calculadora científica', 'Checklists, Treino, Estudo e Materiais', 'Dúvidas: resposta da IA e resposta pessoal do Juan'] },
];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dataBR = (iso) => iso.split('-').reverse().join('/');

export function telaTutoriais() {
  const l = [...TUTORIAIS].sort((a, b) => b.data.localeCompare(a.data));
  return `<h2>Tutoriais</h2>
  <p class="intro">Vídeos curtos que mostram como usar o Hangar, e vídeos de estudo. Eles ficam numa pasta do Google Drive da turma, e aqui vai só o link. Toque em Assistir para abrir o vídeo.</p>
  ${l.map((t) => `<div class="caixa tut">
    <div class="cab"><h3>${esc(t.titulo)}</h3><span class="sub">${dataBR(t.data)} · ${esc(t.dur)}</span></div>
    <p>${esc(t.desc)}</p>
    ${t.topicos?.length ? `<ul class="tut-top">${t.topicos.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    <div class="linha-acao"><a class="btn pri" href="https://drive.google.com/file/d/${t.drive}/view" target="_blank" rel="noopener">▶ Assistir no Google Drive</a></div></div>`).join('')}
  <div class="caixa"><h3>Todos os vídeos</h3><p class="sub">A pasta tem todos os tutoriais, para assistir ou baixar.</p>
    <div class="links"><a class="pdf" href="https://drive.google.com/drive/folders/${TUTORIAIS_PASTA}" target="_blank" rel="noopener">📁 Abrir a pasta dos tutoriais no Google Drive</a></div></div>`;
}
