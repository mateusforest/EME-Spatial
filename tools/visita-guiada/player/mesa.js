// Mesa de fechamento. A Tarefa 9 completa este arquivo; por enquanto ela só avisa que está em construção.
// abrirMesa(r, visita, ui) é chamada quando a fala da parada da mesa termina (visita.atual === r.mesa.parada).
// ui (opcional), dado pelo main.js:
//   secao                     elemento #mesa, dentro do painel (a legenda fica visível acima dele)
//   falar(fala, aoTerminar)   mostra uma fala ({ texto, audio? } ou só o texto) na legenda
//   irPara(paradaId, { falar }) leva a outra parada por esmaecimento; com falar: false, já mostra a escolha
export function abrirMesa(r, visita, ui = {}) {
  const secao = ui.secao ?? document.getElementById('mesa');
  const titulo = document.createElement('h2');
  titulo.textContent = 'Mesa em construção';
  const texto = document.createElement('p');
  texto.textContent = 'A simulação de pagamento entra aqui na próxima etapa.';
  secao.replaceChildren(titulo, texto);
  secao.hidden = false;
}
