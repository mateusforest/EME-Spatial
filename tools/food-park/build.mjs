// Monta public/visitar/food-park-vacaria/index.html a partir das fontes em tools/food-park/src.
//   node tools/food-park/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOT, LOT_AREA, CONTAINERS, dims, footprint, area, DECK, DECK_AREA, PERGOLA, TABLES, STAIR, KIDS, BIKES, TOTEM, ENTRY, SEATS, ROOF_TABLES } from './src/site.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => resolve(here, 'src', f);
const outDir = resolve(here, '../../public/visitar/food-park-vacaria');
const A = '/assets/food-park';
const URL = 'https://www.emespatial.com/visitar/food-park-vacaria';
const WA = 'https://wa.me/5547996994348?text=' + encodeURIComponent('Olá! Vi a proposta do food park de Vacaria e gostaria de conversar.');
const br = (v, d = 2) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });

// 1. visualizador 3D (three.js incluído) em um IIFE
const bundle = await rolldown({ input: src('viewer.js'), platform: 'browser', logLevel: 'warn' });
const { output } = await bundle.generate({ format: 'iife', name: 'SpatialFP', minify: true });
await bundle.close();
const viewerJs = output[0].code;

// 2. fichas dos containers
const LADO = { 1: 'Esquerda de quem entra, ao fundo', 2: 'Esquerda de quem entra, na frente', 3: 'Direita de quem entra, ao fundo', 4: 'Direita de quem entra, na frente' };
const containers = CONTAINERS.map(c => {
  const { L, W } = dims(c), casa = c.papel === 'casa';
  const base = { id: c.id, nome: c.nome, cor: c.cor, pes: c.pes, uso: c.uso, L: +L.toFixed(2), W: +W.toFixed(2), area: area(c) };
  if (casa) return { ...base, sugestao: true,
    titulo: 'Container dos idealizadores',
    resumo: 'Bar, sanitários e depósito embaixo e terraço com mesas no teto. Fica com os donos do projeto.',
    texto: 'O container de 40 pés fecha o fundo da praça e fica com os donos do projeto. No estudo, ele tem um bar com balcão de 5,40 m, sanitários e depósito, e um terraço no teto com mesas altas e guarda-corpo de chapa perfurada.',
    linhas: [['Medidas externas', `${br(L)} × ${br(W)} m`], ['Área do container', `${br(area(c), 1)} m²`], ['Terraço no teto', `${br(area(c), 1)} m², ${ROOF_TABLES.reduce((n, t) => n + t.seats, 0)} lugares`], ['Acesso ao terraço', 'Escada metálica na lateral'], ['Posição', 'Fundo da praça, de frente para a entrada']] };
  return { ...base,
    titulo: 'Espaço para locação',
    resumo: 'Cozinha com balcão virado para o deck, pronta para um negócio de alimentação da cidade.',
    texto: 'Container de 20 pés com o balcão virado para o deck, toldo da própria chapa, bancada externa e letreiro. Pronto para receber um negócio de alimentação da cidade: lanches, pizza, pastel, café, doces ou sorvete.',
    linhas: [['Medidas externas', `${br(L)} × ${br(W)} m`], ['Área', `${br(area(c), 1)} m²`], ['Altura interna', '2,39 m'], ['Abertura do balcão', '3,60 m'], ['Posição', LADO[c.id]]] };
});

// 3. planta do estudo, desenhada a partir da mesma implantação do 3D (rua embaixo)
const S = 16, X0 = -19, Z0 = -31, Z1 = 9.5;
const px = x => ((x - X0) * S).toFixed(1), pz = z => ((z - Z0) * S).toFixed(1), len = v => (v * S).toFixed(1);
const rect = (x0, x1, z0, z1, cls, extra = '') => `<rect class="${cls}" x="${px(x0)}" y="${pz(z0)}" width="${len(x1 - x0)}" height="${len(z1 - z0)}"${extra}/>`;
const text = (x, z, t, cls = 'p-text') => `<text class="${cls}" x="${px(x)}" y="${pz(z)}">${t}</text>`;
function planSvg() {
  const W = len(38), H = len(Z1 - Z0);
  const tables = TABLES.map(t => rect(t.x - t.L / 2, t.x + t.L / 2, t.z - t.W / 2, t.z + t.W / 2, 'p-table') + rect(t.x - t.L / 2 + 0.1, t.x + t.L / 2 - 0.1, t.z - t.W / 2 - 0.46, t.z - t.W / 2 - 0.14, 'p-bench') + rect(t.x - t.L / 2 + 0.1, t.x + t.L / 2 - 0.1, t.z + t.W / 2 + 0.14, t.z + t.W / 2 + 0.46, 'p-bench')).join('');
  const boxes = containers.map(c => {
    const C = CONTAINERS.find(k => k.id === c.id), [x0, x1, z0, z1] = footprint(C);
    return `<g class="pc" data-id="${c.id}" tabindex="0" role="button" aria-label="${c.nome}, ${c.pes} pés, ${c.uso.toLowerCase()}" style="--c:${c.cor};--t:${c.id === 2 ? '#1c1d1f' : '#fff'}">${rect(x0, x1, z0, z1, '', ' rx="2"')}<text x="${px((x0 + x1) / 2)}" y="${pz((z0 + z1) / 2)}">${c.id}</text></g>`;
  }).join('');
  return `<svg class="plan-svg" viewBox="0 0 ${W} ${H}" role="group" aria-labelledby="plan-t">
<title id="plan-t">Planta do estudo do food park, com os cinco containers em volta do deck. Escolha um container.</title>
${rect(-19, 19, 2.9, Z1, 'p-street')}${rect(-19, 19, 0, 2.9, 'p-walk')}
${rect(LOT.x0, LOT.x1, LOT.z0, LOT.z1, 'p-lot')}
${rect(KIDS[0], KIDS[1], KIDS[2], KIDS[3], 'p-grass')}${rect(13.3, 17.9, -5.2, -1, 'p-grass')}
${rect(DECK[0], DECK[1], DECK[2], DECK[3], 'p-deck')}
${tables}
${rect(PERGOLA[0], PERGOLA[1], PERGOLA[2], PERGOLA[3], 'p-perg')}
${rect(STAIR[0], STAIR[1], STAIR[2], STAIR[3], 'p-misc')}
${rect(BIKES[0], BIKES[1], BIKES[2], BIKES[3], 'p-misc', ' opacity=".5"')}
${rect(TOTEM.x - 0.75, TOTEM.x + 0.75, TOTEM.z - 0.15, TOTEM.z + 0.15, 'p-misc')}
<rect class="p-walk" x="${px(ENTRY[0])}" y="${pz(-0.3)}" width="${len(ENTRY[1] - ENTRY[0])}" height="${len(0.5)}"/>
${boxes}
${text(0, -21.7, 'Deck com mesas sob o pergolado')}${text((KIDS[0] + KIDS[1]) / 2, -0.4, 'Espaço kids')}${text(12.9, -0.4, 'Bicicletas')}
${text((STAIR[0] + STAIR[1]) / 2, -27.3, 'Escada')}${text(0, 1.9, 'Entrada')}${text(0, 7, 'Rua', 'p-street-t')}
</svg>`;
}
const nums = containers.map(c => `<button type="button" data-num="${c.id}" aria-pressed="false" aria-label="${c.nome}" style="--c:${c.cor}">${c.id}</button>`).join('');

// 4. página
const css = readFileSync(src('style.css'), 'utf8');
const body = readFileSync(src('body.html'), 'utf8')
  .replaceAll('{{A}}', A).replaceAll('{{WA}}', WA)
  .replaceAll('{{SEATS}}', String(SEATS)).replaceAll('{{LOT_AREA}}', LOT_AREA.toLocaleString('pt-BR'))
  .replaceAll('{{LOT_W}}', String(LOT.x1 - LOT.x0)).replaceAll('{{LOT_D}}', String(LOT.z1 - LOT.z0)).replaceAll('{{DECK_AREA}}', String(DECK_AREA))
  .replace('{{NUMS}}', nums).replace('{{PLAN}}', planSvg());
const ui = readFileSync(src('ui.js'), 'utf8').replace('/*DATA*/null', JSON.stringify({ containers }));
const title = 'Food park de Vacaria · proposta da De Container';
const desc = `Praça de alimentação com cinco containers marítimos: quatro para negócios da cidade e um dos idealizadores, com deck, pergolado, terraço e ${SEATS} lugares. Visita 3D e planta do estudo.`;
const head = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#1c1d1f">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:url" content="${URL}">
<meta property="og:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="O food park ao anoitecer, com os containers coloridos em volta do deck e o varal de luzes aceso">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><link rel="canonical" href="${URL}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="${A}/capa.webp" fetchpriority="high">`;
const html = `${head}<style>${css}</style></head>\n${body}\n<script>${viewerJs.replaceAll('</script', '<\\/script')}</script>\n<script>${ui}</script>\n</body></html>\n`;
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'index.html'), html);
console.log('ok', resolve(outDir, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'viewer', (viewerJs.length / 1024).toFixed(0) + ' KB', 'lugares', SEATS);
