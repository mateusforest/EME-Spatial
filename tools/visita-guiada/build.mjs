// Monta public/visitar/<slug>/index.html a partir de um roteiro e das fontes em player/.
//   node tools/visita-guiada/build.mjs <lançamento>
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarRoteiro } from './core/roteiro.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');

// Ícones Lucide (copiados como SVG). `{{I:nome}}` no body.html vira o SVG.
export const ICONES_LUCIDE = {
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  'rotate-ccw': '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  'skip-forward': '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  'volume-2': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  'volume-x': '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
  'message-circle-question': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
  'message-circle': '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  map: '<path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z"/><path d="M15 5.764v15"/><path d="M9 3.236v15"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  'chevron-left': '<path d="m15 18-6-6 6-6"/>',
  'chevron-right': '<path d="m9 18 6-6-6-6"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/>',
};
export const icone = (k) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES_LUCIDE[k]}</svg>`;
export const ICONES = Object.fromEntries(Object.keys(ICONES_LUCIDE).map((k) => [k, icone(k)]));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Caminhos de mídia citados no roteiro (como escritos), sem repetição.
function caminhosDeMidia(r) {
  const c = new Set();
  const add = (p) => { if (typeof p === 'string' && p) c.add(p); };
  add(r.corretora?.retrato); add(r.corretora?.ouvindo); add(r.corretora?.ouvindo_hevc);
  for (const p of Object.values(r.paradas || {})) {
    add(p.cena?.img);
    for (const h of p.sol?.horarios || []) add(h.img);
    const f = p.fala || {};
    add(f.video); add(f.video_hevc); add(f.video_alfa); add(f.audio); add(f.video_cena); add(f.video_cena_celular);
    for (const s of p.saidas || []) { add(s.passagem); add(s.passagem_celular); }
  }
  for (const d of Object.values(r.duvidas || {})) {
    add(d.fala?.audio);
    const a = d.apoio;
    if (typeof a === 'string') add(a);
    else if (a && typeof a === 'object') for (const k of ['img', 'imagem', 'video', 'src', 'audio']) add(a[k]);
  }
  for (const t of Object.values(r.mesa?.tipos || {})) add(t.planta);
  for (const k of r.mesa?.corretores || []) add(k.foto);
  return [...c];
}

export function verificarMidia(r, publicDir) {
  const base = resolve(publicDir, '.' + r.midia);
  return caminhosDeMidia(r).filter((p) => !existsSync(resolve(base, p)));
}

// Regex com lookbehind ((?<= ou (?<!) é erro de sintaxe no Safari antes do 16.4 (iPhones presos no iOS 15):
// o script inteiro deixaria de rodar, e a visita ficaria parada na tela de início.
export function conferirJs(js) {
  if (/\(\?<[=!]/.test(js)) throw new Error('O JS do player tem um regex com lookbehind ("(?<=" ou "(?<!"), que o Safari antes do 16.4 não lê: troque por um regex sem lookbehind.');
  return js;
}

// Campos com "_" na frente (notas internas, como `_notas`) ficam fora da página, em qualquer nível.
const semNotas = (k, v) => (k.startsWith('_') ? undefined : v);

// og:image da cena da primeira parada da visita, com endereço absoluto (a prévia do link no WhatsApp).
function ogImagem(r) {
  const cena = (r.paradas[r.modulos?.[0]?.inicio] ?? Object.values(r.paradas)[0])?.cena;
  if (!cena?.img) return '';
  const src = new URL(`${r.midia}/${cena.img}`, r.publicacao.url).href;
  const medidas = cena.w && cena.h ? `<meta property="og:image:width" content="${esc(cena.w)}"><meta property="og:image:height" content="${esc(cena.h)}">` : '';
  const alt = cena.alt ? `<meta property="og:image:alt" content="${esc(cena.alt)}">` : '';
  return `\n<meta property="og:image" content="${esc(src)}">${medidas}${alt}`;
}

export function montarHtml(r, { js, css, body, icones }) {
  conferirJs(js);
  const corpo = body.replace(/\{\{I:([\w-]+)\}\}/g, (_, k) => {
    if (!(k in icones)) throw new Error(`Ícone desconhecido: ${k}`);
    return icones[k];
  });
  const titulo = esc(`Visita guiada · ${r.empreendimento.nome}`);
  const desc = esc(`Visita guiada ao ${r.empreendimento.nome}, de ${r.empreendimento.construtora}.`);
  const url = esc(r.publicacao.url);
  const robots = r.publicacao.indexar ? '' : '<meta name="robots" content="noindex, nofollow">\n';
  const json = JSON.stringify(r, semNotas).replace(/</g, '\\u003c');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${robots}<title>${titulo}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${titulo}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:url" content="${url}">${ogImagem(r)}
<link rel="canonical" href="${url}">
<style>${css}</style></head>
${corpo}
<script type="application/json" id="roteiro">${json}</script>
<script>${js.replaceAll('</script', '<\\/script')}</script>
</body></html>
`;
}

async function cli(lancamento) {
  if (!lancamento) { console.error('uso: node tools/visita-guiada/build.mjs <lançamento>'); process.exit(1); }
  const r = JSON.parse(readFileSync(resolve(here, 'roteiros', lancamento, 'roteiro.json'), 'utf8'));
  const erros = validarRoteiro(r);
  if (erros.length) { console.error(erros.join('\n')); process.exit(1); }
  const faltam = verificarMidia(r, resolve(root, 'public'));
  if (faltam.length) { console.error(faltam.map((p) => `mídia ausente: ${r.midia}/${p}`).join('\n')); process.exit(1); }
  const bundle = await rolldown({ input: resolve(here, 'player/main.js'), platform: 'browser', logLevel: 'warn' });
  const { output } = await bundle.generate({ format: 'iife', minify: true });
  await bundle.close();
  const html = montarHtml(r, {
    js: output[0].code,
    css: readFileSync(resolve(here, 'player/style.css'), 'utf8'),
    body: readFileSync(resolve(here, 'player/body.html'), 'utf8'),
    icones: ICONES,
  });
  const dir = resolve(root, 'public/visitar', r.slug);
  mkdirSync(dir, { recursive: true });
  const arq = resolve(dir, 'index.html');
  writeFileSync(arq, html);
  console.log('ok', arq, (html.length / 1024).toFixed(0) + ' KB');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await cli(process.argv[2]);
