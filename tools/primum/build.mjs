// Monta a visita 3D do Primum em public/visitar/primum-residencial/3d (node tools/primum/build.mjs).
// O filme de abertura sai de tools/primum/gerar-filme.py + HyperFrames (pastas filme e filme-vertical).
import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
await build({
  configFile: false,
  root: path.join(aqui, '3d'),
  base: './',
  logLevel: 'warn',
  build: { outDir: path.resolve(aqui, '../../public/visitar/primum-residencial/3d'), emptyOutDir: true, chunkSizeWarningLimit: 900 },
});
console.log('ok: public/visitar/primum-residencial/3d');
