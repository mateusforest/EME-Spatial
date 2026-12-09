import { rolldown } from 'rolldown';
import { fileURLToPath } from 'node:url';
const fonte = fileURLToPath(new URL('./camera.js', import.meta.url));
const saida = fileURLToPath(new URL('../../../public/visitar/residencial-atlantico/ao-vivo/camera.js', import.meta.url));
const compilacao = await rolldown({ input: fonte, platform: 'browser' });
await compilacao.write({ file: saida, format: 'es', minify: true });
await compilacao.close();
