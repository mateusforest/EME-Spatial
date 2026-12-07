// Gera public/visitar/residencial-atlantico/planta-3d/index.html (JS embutido).
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, '../../..');
const b = await rolldown({ input: resolve(aqui, 'planta3d.js'), cwd: raiz });
const { output } = await b.generate({ format: 'iife', minify: true });
const html = readFileSync(resolve(aqui, 'pagina.html'), 'utf8').replace('{{JS}}', () => output[0].code.replace(/<\/script/gi, '<\/script'));
const dest = resolve(raiz, 'public/visitar/residencial-atlantico/planta-3d');
mkdirSync(dest, { recursive: true });
writeFileSync(resolve(dest, 'index.html'), html);
console.log('ok', resolve(dest, 'index.html'), Math.round(html.length / 1024), 'KB');
