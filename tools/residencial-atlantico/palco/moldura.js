// Espaços da moldura do palco (cabeca, direita, acoes, aviso, rotulos). Cada cenário põe os seus elementos
// pelo pôr() e, ao sair, limpar() remove só o que ele pôs — nunca o que outro cenário já colocou.
export function moldura(ui) {
  const meus = [];
  return {
    pôr(espaco, html) {
      const el = document.createElement(espaco === 'aviso' ? 'span' : 'div');
      el.style.display = 'contents';
      el.innerHTML = html;
      ui[espaco].appendChild(el); meus.push(el);
      return el;
    },
    limpar() { for (const el of meus) el.remove(); meus.length = 0; },
  };
}
