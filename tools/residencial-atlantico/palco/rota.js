// Rota do palco: o cenário vai no hash (#predio, #planta) e o final na query (?final=02).
// Cenário desconhecido, ou que ainda não existe, abre o primeiro disponível.
export function lerRota(hash, search, disponiveis) {
  const id = String(hash || '').replace(/^#/, '');
  const cena = disponiveis.includes(id) ? id : disponiveis[0];
  const final = new URLSearchParams(search || '').get('final') === '02' ? '02' : '01';
  return { cena, final };
}

export function escreverRota({ cena, final }) {
  return { hash: '#' + cena, search: final === '02' ? '?final=02' : '' };
}
