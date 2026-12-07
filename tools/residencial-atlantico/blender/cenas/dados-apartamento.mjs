// Grava apartamento-dados.json (laje, pontos e medidas do Final 01 no referencial local) para os scripts do Blender.
//   node tools/residencial-atlantico/blender/cenas/dados-apartamento.mjs
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EIXO_X, FRENTE_Z, PE_DIREITO, OLHOS, lajeLocal, PONTOS } from '../../palco/apartamento/pontos.js';
import { floorY } from '../../src/tower.js';

const saida = fileURLToPath(new URL('./apartamento-dados.json', import.meta.url));
const dados = { eixoX: EIXO_X, frenteZ: FRENTE_Z, peDireito: PE_DIREITO, olhos: OLHOS, alturaAndar: floorY(10), laje: lajeLocal(), pontos: PONTOS };
writeFileSync(saida, JSON.stringify(dados, null, 1));
console.log('ok', saida, dados.laje.length, 'pontos de laje', dados.pontos.length, 'ambientes');
