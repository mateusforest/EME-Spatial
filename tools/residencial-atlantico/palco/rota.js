// Rota do palco: o cenário vai no hash (#predio, #planta, #vista); o final e o andar, na query (?final=02&andar=13).
// Cenário desconhecido, ou que ainda não existe, abre o primeiro disponível. Andar fora de 1–11 ou 13 é ignorado
// (null: cada cenário usa o andar dele). ?embed=1 marca o palco aberto por cima da página e é preservado.
// No apartamento, ?ambiente=cozinha diz em que ponto o visitante está (o cenário confere se o ponto existe).
export const ANDARES = [...Array(11)].map((_, i) => i + 1).concat(13);

export function lerRota(hash, search, disponiveis) {
  const id = String(hash || '').replace(/^#/, '');
  const cena = disponiveis.includes(id) ? id : disponiveis[0];
  const q = new URLSearchParams(search || '');
  const final = q.get('final') === '02' ? '02' : '01';
  const n = Number(q.get('andar'));
  const andar = ANDARES.includes(n) ? n : null;
  const rota = { cena, final, andar, embed: q.get('embed') === '1' };
  if (cena === 'apartamento') { const a = q.get('ambiente'); rota.ambiente = /^[a-z0-9]{1,20}$/.test(a || '') ? a : null; }
  return rota;
}

export function escreverRota({ cena, final, andar = null, embed = false, ambiente = null }) {
  const q = new URLSearchParams();
  if (embed) q.set('embed', '1');
  if (final === '02') q.set('final', '02');
  if (andar != null) q.set('andar', String(andar));
  if (cena === 'apartamento' && ambiente) q.set('ambiente', ambiente);
  const s = q.toString();
  return { hash: '#' + cena, search: s ? '?' + s : '' };
}
