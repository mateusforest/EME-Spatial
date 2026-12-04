// Monta public/visitar/casa-bernardi-feliciano/index.html a partir das fontes em tools/bernardi-feliciano/src.
//   node tools/bernardi-feliciano/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOT, MIRROR_X, SALA, QUARTOS } from './src/plan.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => resolve(here, 'src', f);
const out = resolve(here, '../../public/visitar/casa-bernardi-feliciano/index.html');
const A = '/assets/bernardi-feliciano/oficial';

// 1. visualizador 3D (three.js incluído) em um IIFE
const bundle = await rolldown({ input: src('viewer.js'), platform: 'browser', logLevel: 'warn', transform: { define: { 'import.meta.url': JSON.stringify('https://www.emespatial.com/') } } });
const { output } = await bundle.generate({ format: 'iife', name: 'SpatialBF', minify: true });
await bundle.close();
const viewerJs = output[0].code;

// 2. implantação desenhada a partir das medidas da planta
function lotSvg(interactive) {
  const S = 20, ox = 74, oy = 312; // 20 px por metro; esquina em (ox, oy)
  const P = (x, y) => `${(ox + x * S).toFixed(1)} ${(oy - y * S).toFixed(1)}`;
  const house = side => {
    const X = x => (side > 0 ? x : MIRROR_X - x);
    const pts = [[SALA.x0, SALA.y0], [QUARTOS.x0, SALA.y0], [QUARTOS.x0, QUARTOS.y0], [QUARTOS.x1, QUARTOS.y0], [QUARTOS.x1, QUARTOS.y1], [QUARTOS.x0, QUARTOS.y1], [QUARTOS.x0, SALA.y1], [SALA.x0, SALA.y1]];
    return 'M' + pts.map(([x, y]) => P(X(x), y)).join('L') + 'Z';
  };
  const cls = interactive ? 'c-lot' : 'c-lot c-lot-static';
  const id = interactive ? 'c-lot-t' : 'c-lot-t2';
  // norte verdadeiro: o "para cima" do desenho aponta para 33,1°
  const nx = 352, ny = 58;
  return `<svg class="${cls}" viewBox="0 0 420 380" role="img" aria-labelledby="${id}">
<title id="${id}">Implantação das duas casas no lote 132, na esquina da Rua Taquari com a Rua Carlos Schuler, conforme a planta.</title>
<rect class="lot-street" x="0" y="${oy + 6}" width="420" height="62"/>
<rect class="lot-street" x="0" y="0" width="${ox - 6}" height="${oy + 68}"/>
<path class="lot-land" d="M${P(0, 0)}L${P(LOT.front, 0)}L${P(LOT.front, LOT.rightDepth)}L${P(0, LOT.leftDepth)}Z"/>
<path d="M${P(LOT.divide, 0)}L${P(LOT.divide, 14.1)}" stroke="#c9b6c6" stroke-width="1.2" stroke-dasharray="4 4" fill="none"/>
<path class="c-unit" data-unit="casa1" d="${house(1)}"/>
<path class="c-unit" data-unit="casa2" d="${house(-1)}"/>
<g fill="#f3ece4" text-anchor="middle" font-size="13" font-weight="600" pointer-events="none">
<text x="${ox + 4.6 * S}" y="${oy - 7.9 * S}">Casa 1</text>
<text x="${ox + 10.5 * S}" y="${oy - 7.9 * S}">Casa 2</text>
</g>
<g fill="#c9b6c6" text-anchor="middle" font-size="11" pointer-events="none">
<text x="${ox + 4.6 * S}" y="${oy - 7.1 * S}">35 m²</text>
<text x="${ox + 10.5 * S}" y="${oy - 7.1 * S}">35 m²</text>
<text x="${ox + 7.65 * S}" y="${oy + 42}" fill="#f3ece4" font-size="12.5">Rua Taquari · 15,30 m</text>
<text transform="translate(${ox - 30} ${oy - 7 * S}) rotate(-90)" fill="#f3ece4" font-size="12.5">Rua Carlos Schuler · 14,15 m</text>
<text x="${ox + 3.75 * S}" y="${oy - 0.9 * S}">7,50 m</text>
<text x="${ox + 11.4 * S}" y="${oy - 0.9 * S}">7,80 m</text>
</g>
<g transform="translate(${nx} ${ny}) rotate(-33.1)" pointer-events="none"><circle r="17" fill="rgba(0,0,0,.25)" stroke="#c9b6c6" stroke-width="1"/><path d="M0 -14 L5 3 L0 0 L-5 3Z" fill="#ffcf7a"/><text y="-19" text-anchor="middle" font-size="11" font-weight="700" fill="#ffcf7a">N</text></g>
</svg>`;
}

// 3. página
const head = readFileSync(src('head-original.html'), 'utf8')
  .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Duas casas de 35 m² na esquina · Bernardi e Feliciano">')
  .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Visita 3D com o sol real do endereço, imagens do projeto e condições. Rua Taquari com Rua Carlos Schuler, Bairro Municipal, Vacaria · RS.">')
  .replaceAll('https://www.emespatial.com/assets/bernardi-feliciano/compartilhar.jpg', `https://www.emespatial.com${A}/compartilhar.jpg`)
  .replace(/<meta property="og:image:alt" content="[^"]*">/, '<meta property="og:image:alt" content="Duas casas de 35 m² com telhado de barro, na esquina, com o logotipo da Bernardi e Feliciano">')
  .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="As duas casas de 35 m² no lote de esquina da Rua Taquari com a Rua Carlos Schuler, em Vacaria: visita 3D com a posição real do sol, plantas e condições com a Bernardi e Feliciano.">')
  .replace(/<title>[^<]*<\/title>/, '<title>Duas casas de 35 m² na esquina · Bairro Municipal | Bernardi e Feliciano</title>');
const css = readFileSync(src('style.css'), 'utf8') + '\n' + readFileSync(src('extra.css'), 'utf8');
const body = readFileSync(src('body.html'), 'utf8')
  .replaceAll('{{LOGO}}', `${A}/logo.png`)
  .replaceAll('{{A}}', A)
  .replace('{{LOTSVG}}', lotSvg(true))
  .replace('{{LOTSVG_STATIC}}', lotSvg(false));
const ui = readFileSync(src('ui.js'), 'utf8');
const html = `${head}<style>${css}</style></head>\n${body}\n<script>${viewerJs.replaceAll('</script', '<\\/script')}</script>\n<script>${ui}</script>\n</body></html>\n`;
writeFileSync(out, html);
console.log('ok', out, (html.length / 1024).toFixed(0) + ' KB', 'viewer', (viewerJs.length / 1024).toFixed(0) + ' KB');
