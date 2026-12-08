// Marcas da legenda do filme da visita: o segundo (contado do começo do trecho da parada) em que cada trecho da
// legenda começa a ser dito. Cruza o texto de cada fala do roteiro com as palavras cronometradas do filme
// (filme-palavras.json: [palavra, início, fim], do transcritor) e imprime o `"marcas"` de cada parada.
//   node tools/visita-guiada/roteiros/residencial-atlantico/marcas-filme.mjs
import { readFileSync } from 'node:fs';
import { dividirLegenda } from '../../core/legenda.mjs';

const ler = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const { qps, paradas } = ler('./filme.json');
const roteiro = ler('./roteiro.json');
const palavras = ler('./filme-palavras.json');
const limpa = (p) => p.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const VISTA = 4; // o texto da legenda pode juntar ou trocar uma palavra do transcritor: procura só um pouco à frente

for (const [id, [a, b]] of Object.entries(paradas)) {
  const ditas = palavras.filter(([, s]) => s >= a / qps && s < b / qps);
  const marcas = [];
  let i = 0;
  for (const trecho of dividirLegenda(roteiro.paradas[id].fala.texto)) {
    const escritas = trecho.split(/\s+/).map(limpa).filter(Boolean);
    escritas.forEach((p, k) => {
      const j = ditas.slice(i, i + VISTA).findIndex(([dita]) => limpa(dita) === p);
      if (j >= 0) i += j;
      if (k === 0) marcas.push(Math.round((ditas[Math.min(i, ditas.length - 1)][1] - a / qps) * 100) / 100);
      if (j >= 0) i += 1;
    });
  }
  console.log(`${id}: "marcas": [${marcas.join(', ')}],${i < ditas.length ? `   (sobraram ${ditas.length - i} palavras ditas)` : ''}`);
}
