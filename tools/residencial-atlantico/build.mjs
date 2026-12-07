// Monta public/visitar/residencial-atlantico/index.html a partir das fontes em tools/residencial-atlantico/src.
//   node tools/residencial-atlantico/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => resolve(here, 'src', f);
const root = resolve(here, '../..');
const outDir = resolve(root, 'public/visitar/residencial-atlantico');
const A = '/assets/residencial-atlantico';
const URL = 'https://www.emespatial.com/visitar/residencial-atlantico';
const WA = 'https://wa.me/554891590915?text=' + encodeURIComponent('Olá! Vi a apresentação do Residencial Atlântico e gostaria de agendar uma apresentação.');

// 1. visualizador 3D (three.js incluído) em um IIFE
const bundle = await rolldown({ input: src('viewer.js'), platform: 'browser', logLevel: 'warn' });
const { output } = await bundle.generate({ format: 'iife', name: 'SpatialAtl', minify: true });
await bundle.close();
const viewerJs = output[0].code;

// 2. ícones (Lucide, copiados como SVG)
const P = {
  msg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
  layers: '<path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/>',
  menu: '<line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="18" y2="18"/>',
  cube: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  max: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  back: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
  sunrise: '<path d="M12 2v8"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m8 6 4-4 4 4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  sunset: '<path d="M12 10V2"/><path d="m4.93 10.93 1.41 1.41"/><path d="M2 18h2"/><path d="M20 18h2"/><path d="m19.07 10.93-1.41 1.41"/><path d="M22 22H2"/><path d="m16 6-4 4-4-4"/><path d="M16 18a4 4 0 0 0-8 0"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
  down: '<path d="m6 9 6 6 6-6"/>', up: '<path d="m18 15-6-6-6 6"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
  pin: '<path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  vol: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
  volx: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>',
};
const icon = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;

// 3. galeria única: ambientes do apartamento e lazer
const GALLERY = [
  ['piscina', 'Piscina', 'Com vista para o mar e área gourmet.', 'Piscina com deck de madeira, guarda-sol e o mar ao fundo no fim da tarde'],
  ['living', 'Living integrado', 'Sala de estar e jantar com janelas de piso a teto para o mar.', 'Living integrado ao entardecer, com casal olhando o mar pela janela'],
  ['sacada', 'Sacada com churrasqueira', 'Churrasqueira a carvão e mesa de frente para o mar.', 'Sacada com churrasqueira, mesa redonda e o mar ao pôr do sol'],
  ['cozinha', 'Cozinha', 'Integrada ao living, com bancada e cooktop voltados para a vista.', 'Cozinha integrada com bancada, cooktop e o living ao fundo'],
  ['jantar', 'Jantar', 'Mesa ampla entre a cozinha e o living.', 'Sala de jantar integrada à cozinha e ao living'],
  ['hall', 'Hall de entrada', 'Entregue mobiliado, com pé-direito alto.', 'Hall de entrada com sofás, luminárias e porta em madeira'],
  ['lobby', 'Lobby', 'Espera com vista para a praia.', 'Lobby com luminária em anéis, plantas e vista para o mar'],
  ['academia', 'Academia', 'Equipada, com janelas para o mar.', 'Academia equipada com esteiras, bicicletas e janelas para o mar'],
  ['acesso', 'Acesso', 'Fachada em vidro e letreiro iluminado na chegada.', 'Acesso do prédio com o letreiro Atlântico e o deck da piscina ao pôr do sol'],
];
const gallery = GALLERY.map(([f, t, d, alt]) => `<li><figure><button type="button" class="zoomable" data-zoom="${A}/${f}.webp" data-caption="${t}. ${d}" aria-label="Ampliar: ${t}"><img src="${A}/${f}-mini.webp" alt="${alt}" loading="lazy" width="720" height="540"><span class="zoom-i">${icon('max')}</span></button><figcaption><b>${t}</b>${d}</figcaption></figure></li>`).join('\n    ');

// 3b. vistas da abertura: as cinco primeiras ligadas por passagens (tools/residencial-atlantico/vistas/montar-vistas.sh)
const VA = `${A}/vistas`;
const VIEWS = [
  ['nuvens', 'Acima das nuvens', 'O alto da torre', 'No alto, as duas coberturas duplex com piscina privativa.', 'Ilustração: o alto da torre acima das nuvens, com o sol no horizonte'],
  ['fachada', 'Fachada', 'Frente-mar', 'De frente para o mar, na Avenida Beira-Mar de Balneário Rincão.', 'A torre ao pôr do sol vista da avenida, entre coqueiros'],
  ['piscina', 'Piscina', 'Vista para o mar', 'Piscina com vista para o mar e área gourmet.', 'Deck da piscina com o mar ao fundo no fim da tarde'],
  ['sacada', 'Sacada', 'Com churrasqueira', 'Churrasqueira a carvão e mesa de frente para o mar.', 'Sacada com churrasqueira, mesa redonda e o mar ao pôr do sol'],
  ['estar', 'Living à noite', 'Piso a teto', 'Janelas de piso a teto e o mar no horizonte.', 'Living à noite, com poltrona diante das janelas e o mar ao fundo'],
  ['living', 'Living', 'Integrado', 'Estar e jantar integrados, abertos para o mar.', 'Living integrado ao entardecer, com casal olhando o mar pela janela'],
  ['cozinha', 'Cozinha', 'Voltada para a vista', 'Bancada e cooktop integrados ao living.', 'Cozinha integrada com bancada, cooktop e o living ao fundo'],
  ['lobby', 'Lobby', 'Entregue mobiliado', 'Espera mobiliada, com vista para a praia.', 'Lobby com luminária em anéis, plantas e vista para o mar'],
  ['academia', 'Academia', 'Equipada', 'Academia equipada, com janelas para o mar.', 'Academia equipada com esteiras, bicicletas e janelas para o mar'],
].map(([id, nome, curto, texto, alt], i) => ({ id, nome, curto, texto, alt, img: `${VA}/${id}.webp` }));
const START = 'fachada';
const viewsHtml = VIEWS.map(v => `<li><button type="button" data-v="${v.id}"${v.id === START ? ' aria-current="true"' : ''}><img src="${VA}/${v.id}-p.webp" alt="" width="104" height="58" loading="lazy"><span>${v.nome}<small>${v.curto}</small></span></button></li>`).join('\n      ');
const sv = VIEWS.find(v => v.id === START);
const HERO = { VA, start: START, views: VIEWS.map(({ id, nome, texto, alt, img }) => ({ id, nome, texto, alt, img })), pass: ['nuvens-fachada', 'fachada-piscina', 'piscina-sacada', 'sacada-estar', 'estar-living', 'living-cozinha', 'cozinha-lobby', 'lobby-academia'] };

// 4. andares para a vista da sacada
const FLOORS = [...Array(11)].map((_, i) => `<option value="${i + 1}"${i === 7 ? ' selected' : ''}>${i + 1}º andar</option>`).join('') + '<option value="13">Cobertura duplex</option>';

// 5. filme (quando existir)
const has = f => existsSync(resolve(root, 'public' + A + '/' + f));
// a versão no endereço (tamanho do arquivo) faz o navegador buscar o filme novo quando ele é trocado
const ver = f => `${A}/${f}?v=${statSync(resolve(root, 'public' + A + '/' + f)).size.toString(36)}`;
const FILM = has('filme.mp4') ? {
  full: ver('filme.mp4'), loop: `${A}/abertura.mp4`,
  uhd: has('filme-4k.mp4') ? ver('filme-4k.mp4') : null,          // 4K em AV1, só para quem toca liso (ui.js decide)
  vertical: has('filme-vertical.mp4') ? ver('filme-vertical.mp4') : null,
  loopVertical: has('abertura-vertical.mp4') ? `${A}/abertura-vertical.mp4` : null,
} : null;

const css = readFileSync(src('style.css'), 'utf8');
const body = readFileSync(src('body.html'), 'utf8')
  .replaceAll('{{A}}', A).replaceAll('{{WA}}', WA.replaceAll('&', '&amp;'))
  .replace('{{GALLERY}}', gallery).replace('{{FLOORS}}', FLOORS).replace('{{VIEWS}}', viewsHtml)
  .replaceAll('{{V:img}}', sv.img).replaceAll('{{V:alt}}', sv.alt).replaceAll('{{V:nome}}', sv.nome).replaceAll('{{V:texto}}', sv.texto)
  .replaceAll('{{V:num}}', String(VIEWS.indexOf(sv) + 1).padStart(2, '0') + ' / ' + String(VIEWS.length).padStart(2, '0'))
  .replace(/\{\{I:(\w+)\}\}/g, (_, k) => icon(k));
const ui = readFileSync(src('ui.js'), 'utf8').replace('/*FILM*/null', JSON.stringify(FILM)).replace('/*HERO*/null', JSON.stringify(HERO))
  .replace("'/*VOL*/'", JSON.stringify(icon('vol'))).replace("'/*VOLX*/'", JSON.stringify(icon('volx')));
const title = 'Residencial Atlântico · Beira-mar de Balneário Rincão';
const desc = '24 apartamentos frente-mar, dois por andar, a partir de 156,52 m² com 3 suítes, e duas coberturas duplex com piscina privativa. Visita 3D com a vista de cada andar.';
const head = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#0b161d">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:url" content="${URL}">
<meta property="og:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="A torre do Residencial Atlântico ao pôr do sol, entre coqueiros">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><link rel="canonical" href="${URL}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;1,300;1,400&family=Hanken+Grotesk:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="${VA}/nuvens.webp" fetchpriority="high">`;
const html = `${head}<style>${css}</style></head>\n${body}\n<script>${viewerJs.replaceAll('</script', '<\\/script')}</script>\n<script>${ui}</script>\n</body></html>\n`;
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'index.html'), html);
console.log('ok', resolve(outDir, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'viewer', (viewerJs.length / 1024).toFixed(0) + ' KB', 'filme', !!FILM);
