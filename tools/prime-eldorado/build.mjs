// Monta a visita 3D e a visita 360° do Prime Eldorado em public/visitar/prime-eldorado/{3d,360}
// (node tools/prime-eldorado/build.mjs [3d|360]). Os panoramas do 360° ficam em 360/public/img (copiados como estão).
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const quais = process.argv.slice(2).length ? process.argv.slice(2) : ['3d', '360'];
for (const q of quais) {
  await build({
    configFile: false,
    root: path.join(aqui, q),
    base: './',
    logLevel: 'warn',
    build: { outDir: path.resolve(aqui, '../../public/visitar/prime-eldorado', q), emptyOutDir: true, chunkSizeWarningLimit: 900 },
  });
  console.log('ok: public/visitar/prime-eldorado/' + q);
}
