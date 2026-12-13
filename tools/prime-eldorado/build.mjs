// Monta a visita 3D do Prime Eldorado em public/visitar/prime-eldorado/3d (node tools/prime-eldorado/build.mjs)
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
await build({
  configFile: false,
  root: path.join(aqui, '3d'),
  base: './',
  logLevel: 'warn',
  build: { outDir: path.resolve(aqui, '../../public/visitar/prime-eldorado/3d'), emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
console.log('ok: public/visitar/prime-eldorado/3d');
