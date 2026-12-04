// Recebe os quadros das tomadas 3D (PNG) enviados por capture.html e grava em disco.
//   node tools/residencial-atlantico/capture-server.mjs <pasta-de-saida>
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const out = resolve(process.argv[2] || 'frames');
createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*'); res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.end();
  const u = new URL(req.url, 'http://x'), shot = (u.searchParams.get('shot') || 'x').replace(/[^a-z0-9-]/g, ''), i = Number(u.searchParams.get('i')) | 0;
  const chunks = []; req.on('data', c => chunks.push(c)); req.on('end', () => {
    const dir = resolve(out, shot); mkdirSync(dir, { recursive: true });
    writeFileSync(resolve(dir, String(i).padStart(5, '0') + '.png'), Buffer.concat(chunks));
    res.end('ok');
  });
}).listen(4199, '127.0.0.1', () => console.log('quadros em', out));
