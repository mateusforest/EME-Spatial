// Geometria do giro e da âncora da corretora. Sem DOM, sem Node.
export const ESPERA_MAX_MS = 4000;

// Arredonda ruído de ponto flutuante (159.9999999999999 -> 160).
const limpo = (v) => Math.round(v * 1e6) / 1e6;
const limitar = (v, max) => Math.max(-max, Math.min(max, v));

export function limitesGiro({ imgW, imgH, telaW, telaH, modo }) {
  const escala = Math.max(telaW / imgW, telaH / imgH) * (modo === 'zoom' ? 1.25 : 1);
  return {
    escala,
    maxX: Math.max(0, limpo((imgW * escala - telaW) / 2)),
    maxY: Math.max(0, limpo((imgH * escala - telaH) / 2)),
  };
}

export function posInicial(foco, lim, dims) {
  const x = (0.5 - foco) * dims.imgW * lim.escala;
  return { x: limitar(x, lim.maxX), y: 0 };
}

export function reajustar(pos, lim) {
  return { x: limitar(pos.x, lim.maxX), y: limitar(pos.y, lim.maxY) };
}

export function arrastar(pos, dx, dy, lim) {
  return reajustar({ x: pos.x + dx, y: pos.y + dy }, lim);
}

export function ancoraNaTela(ancora, pos, lim, dims) {
  const { imgW, imgH, telaW, telaH } = dims;
  const w = imgW * lim.escala;
  const h = imgH * lim.escala;
  const esq = telaW / 2 - w / 2 + pos.x;
  const topo = telaH / 2 - h / 2 + pos.y;
  const left = esq + ancora.x * w;
  const top = topo + ancora.y * h;
  const lado = left < 0 ? 'esquerda' : left > telaW ? 'direita' : null;
  return { left, top, altura: ancora.altura * h, visivel: lado === null, lado };
}

export function escolherTransicao({ temPassagem, pronta, esperouMs, reduzirMovimento }) {
  if (!temPassagem) return 'esmaecer';
  if (reduzirMovimento) return 'esmaecer';
  if (pronta) return 'passagem';
  if (esperouMs >= ESPERA_MAX_MS) return 'esmaecer';
  return 'esperar';
}
