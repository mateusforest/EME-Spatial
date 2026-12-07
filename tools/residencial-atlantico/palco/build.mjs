// Gera public/visitar/residencial-atlantico/3d/: index.html + o JS em pedaços (palco, um por cenário e o
// three.js compartilhado), para cada cenário baixar só o que é dele.
//   node tools/residencial-atlantico/palco/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '../../..');
const dest = resolve(raiz, 'public/visitar/residencial-atlantico/3d');
const destJs = resolve(dest, 'js');
rmSync(destJs, { recursive: true, force: true });
mkdirSync(destJs, { recursive: true });

const b = await rolldown({ input: resolve(aqui, 'palco.js'), cwd: raiz, platform: 'browser', logLevel: 'warn' });
const { output } = await b.write({ dir: destJs, format: 'es', minify: true, entryFileNames: 'palco-[hash].js', chunkFileNames: '[name]-[hash].js', codeSplitting: { groups: [{ name: 'motor3d', test: /node_modules|residencial-atlantico[\\/](src|planta3d)[\\/]/ }] } });
await b.close();

const entrada = output.find((o) => o.type === 'chunk' && o.isEntry);
writeFileSync(resolve(dest, 'index.html'), readFileSync(resolve(aqui, 'pagina.html'), 'utf8').replace('{{JS}}', 'js/' + entrada.fileName));
for (const o of output) console.log(o.fileName.padEnd(28), Math.round((o.code || o.source).length / 1024) + ' KB');
console.log('ok', resolve(dest, 'index.html'));
