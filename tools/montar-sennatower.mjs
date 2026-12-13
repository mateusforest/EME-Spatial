// O MP4 é guardado em partes no repositório. O Vite publica um único arquivo,
// permitindo ao navegador buscar qualquer trecho da visita por HTTP Range.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const source = new URL('../assets-source/sennatower/', import.meta.url);
const destination = new URL('../public/sennatower/v7/', import.meta.url);
const sha256 = '19c412499ef75bbee56d08f9da9b0dee2711830a759cf633f97512191508b211';
const parts = [];
for (let i = 0; i < 17; i++) {
  const name = 'filme-v7.' + String(i).padStart(2, '0') + '.part';
  parts.push(await readFile(new URL(name, source)));
}
const movie = Buffer.concat(parts);
if (createHash('sha256').update(movie).digest('hex') !== sha256) {
  throw new Error('O vídeo da visita ao Senna Tower está incompleto ou foi alterado.');
}
await mkdir(destination, { recursive: true });
await writeFile(new URL('filme.mp4', destination), movie);
