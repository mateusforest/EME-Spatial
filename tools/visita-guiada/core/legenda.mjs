// Legenda que acompanha a voz: a fala em trechos curtos (uma frase, ou parte dela), um por vez.
// Sem DOM, sem Node.

// Sem lookbehind (o Safari antes do 16.4 não lê): cada pedaço vai até a pontuação seguida de espaço, ou até o fim.
const FRASES = /.+?(?:[.!?…]+(?=\s|$)|$)/gu;
const PAUSAS = /.+?(?:[,;:—](?=\s)|$)/gu;
const partes = (texto, re) => (texto.match(re) ?? []).map((x) => x.trim()).filter(Boolean);

// Divide o texto em trechos de até `max` caracteres: primeiro nas frases; frase longa, nas pausas
// (vírgula, ponto e vírgula, dois-pontos), juntando pedaços vizinhos enquanto couberem.
export function dividirLegenda(texto, max = 84) {
  const trechos = [];
  for (const frase of partes(String(texto ?? '').trim(), FRASES)) {
    if (frase.length <= max) { trechos.push(frase); continue; }
    let atual = '';
    for (const pedaco of partes(frase, PAUSAS)) {
      if (atual && atual.length + 1 + pedaco.length > max) { trechos.push(atual); atual = pedaco; }
      else atual = atual ? `${atual} ${pedaco}` : pedaco;
    }
    if (atual) trechos.push(atual);
  }
  return trechos;
}

// Qual trecho está sendo dito no instante `t` (s) de uma fala de `duracao` (s): o tempo se reparte pelo
// número de caracteres de cada trecho, mais um pouco por trecho (a respiração entre frases).
export function trechoNoTempo(trechos, t, duracao) {
  if (!trechos.length) return -1;
  if (!(duracao > 0) || !(t > 0)) return 0;
  const RESPIRO = 8;
  const pesos = trechos.map((x) => x.length + RESPIRO);
  const total = pesos.reduce((a, b) => a + b, 0);
  let alvo = (Math.min(t, duracao) / duracao) * total;
  for (let i = 0; i < pesos.length; i++) {
    alvo -= pesos[i];
    if (alvo < 0) return i;
  }
  return trechos.length - 1;
}
