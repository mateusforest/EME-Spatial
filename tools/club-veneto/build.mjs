// Monta public/visitar/residencial-club-veneto/index.html a partir das fontes em tools/club-veneto/src.
//   node tools/club-veneto/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, FOOT, UNITS, TIPOS, CORE, roomsOf, centroid, ESTOQUE } from './src/site.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => resolve(here, 'src', f);
const outDir = resolve(here, '../../public/visitar/residencial-club-veneto');
const A = '/assets/club-veneto';
const URL = 'https://www.emespatial.com/visitar/residencial-club-veneto';

// 1. visualizador 3D (three.js incluído) em um IIFE
const bundle = await rolldown({ input: src('viewer.js'), platform: 'browser', logLevel: 'warn' });
const { output } = await bundle.generate({ format: 'iife', name: 'SpatialCV', minify: true });
await bundle.close();
const viewerJs = output[0].code;

// 2. planta do pavimento tipo, desenhada a partir das paredes do PDF
const S = 20, P = 14; // 20 px por metro, margem
const f = v => (P + v * S).toFixed(1);
const pts = poly => poly.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
const roomName = (u, r) => {
  if (u.tipo === 'IV' && r.nome === 'Dormitório' && r.area === '10,17') return 'Suíte';
  if (u.tipo === 'IV' && r.nome === 'Banheiro' && r.area === '3,12') return 'Banho suíte';
  return r.nome;
};
function planSvg() {
  const W = (P * 2 + PLAN.width * S).toFixed(0), H = (P * 2 + PLAN.depth * S).toFixed(0);
  const walls = PLAN.walls.map(([x0, y0, x1, y1]) => `M${f(x0)} ${f(y0)}H${f(x1)}V${f(y1)}H${f(x0)}Z`).join('');
  const units = UNITS.map(u => {
    const [cx, cy] = centroid(u.poly), t = TIPOS[u.tipo];
    return `<g class="pu" data-final="${u.final}" tabindex="0" role="button" aria-label="Apartamento final ${u.final}, ${t.titulo}, ${t.area} m²" style="--c:${t.cor}"><polygon points="${pts(u.poly)}"/><text class="pu-n" x="${f(cx)}" y="${f(cy)}">${u.final}</text></g>`;
  }).join('');
  const labels = UNITS.flatMap(u => roomsOf(u).filter(r => /Sala|Dormit/.test(r.nome)).map(r => `<text x="${f(r.x)}" y="${f(r.y)}"><tspan>${roomName(u, r).replace("Sala e cozinha", "Sala")}</tspan><tspan x="${f(r.x)}" dy="11">${r.area} m²</tspan></text>`)).join('');
  return `<svg class="plan-svg" viewBox="0 0 ${W} ${H}" role="group" aria-labelledby="plan-t">
<title id="plan-t">Planta do pavimento tipo do Bloco A, com os sete apartamentos do andar. Escolha um apartamento.</title>
<polygon class="p-foot" points="${pts(FOOT)}"/>
<polygon class="p-core" points="${pts(CORE.hall)}"/><polygon class="p-core" points="${pts(CORE.nucleo)}"/>
${units}
<path class="p-walls" d="${walls}"/>
<g class="p-labels">${labels}<text class="p-core-t" x="${f(10.9)}" y="${f(9.6)}">Hall</text><text class="p-core-t" x="${f(18.1)}" y="${f(9.6)}">Escada e elevador</text></g>
</svg>`;
}

// dados que a interface usa (apartamentos com seus ambientes)
const DATA = {
  tipos: TIPOS, estoque: ESTOQUE,
  units: UNITS.map(u => ({ final: u.final, tipo: u.tipo, rooms: roomsOf(u).map(r => ({ nome: roomName(u, r), area: r.area })) })),
};

// 3. página
const css = readFileSync(src('style.css'), 'utf8');
const body = readFileSync(src('body.html'), 'utf8')
  .replaceAll('{{A}}', A)
  .replace('{{PLAN}}', planSvg());
const ui = readFileSync(src('ui.js'), 'utf8').replace('/*DATA*/null', JSON.stringify(DATA));
const title = 'Residencial Club Vêneto · 2 torres com clube de lazer';
const desc = 'Apartamentos de 1 e 2 dormitórios e suíte, de 32 a 56 m², em duas torres com piscina, quadra de areia, salão de festas e garagem coberta. Visita 3D, plantas e simulação.';
const head = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#23272c">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:url" content="${URL}">
<meta property="og:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="As duas torres do Residencial Club Vêneto no fim de tarde, com o salão de festas na esquina">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><link rel="canonical" href="${URL}">
<link rel="preload" href="${A}/outfit.ttf" as="font" type="font/ttf" crossorigin>
<link rel="preload" as="image" href="${A}/capa.webp" fetchpriority="high">`;
const html = `${head}<style>${css}</style></head>\n${body}\n<script>${viewerJs.replaceAll('</script', '<\\/script')}</script>\n<script>${ui}</script>\n</body></html>\n`;
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir,'tour-walk.js'),readFileSync(src('tour-walk.js')));
writeFileSync(resolve(outDir,'area-de-lazer.js'),readFileSync(src('leisure-tour.js')));
writeFileSync(resolve(outDir, 'apartamento-modelo.js'), readFileSync(src('model-tour.js')));
writeFileSync(resolve(outDir, 'index.html'), html);
console.log('ok', resolve(outDir, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'viewer', (viewerJs.length / 1024).toFixed(0) + ' KB');
