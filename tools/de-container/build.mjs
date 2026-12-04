// Monta public/visitar/de-container/index.html a partir das fontes em tools/de-container/src.
//   node tools/de-container/build.mjs
import { rolldown } from 'rolldown';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = f => resolve(here, 'src', f);
const outDir = resolve(here, '../../public/visitar/de-container');
const A = '/assets/de-container';
const URL = 'https://www.emespatial.com/visitar/de-container';
const WA_BASE = 'https://wa.me/5547996994348?text=';
const WA = WA_BASE + encodeURIComponent('Olá! Vi o site da De Container e gostaria de conversar sobre um projeto.');
const MAPA = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('Av. Valério Gomes, 765, Tijucas - SC');

// 1. 3D (three.js incluído) em um IIFE
const bundle = await rolldown({ input: src('viewer.js'), platform: 'browser', logLevel: 'warn' });
const { output } = await bundle.generate({ format: 'iife', name: 'SpatialDC', minify: true });
await bundle.close();
const viewerJs = output[0].code;

// 2. opções do "monte o seu"
const sizes = { 20: { L: 6.058, W: 2.438 }, 40: { L: 12.192, W: 2.438 } };
const cores = [
  { nome: 'Branco gelo', hex: '#e6e4df' }, { nome: 'Grafite', hex: '#2b2d30' }, { nome: 'Vermelho', hex: '#9e2a22' },
  { nome: 'Verde', hex: '#3e5a45' }, { nome: 'Azul petróleo', hex: '#2f5868' }, { nome: 'Amarelo', hex: '#c7922f' },
];
const usos = {
  casa: { frase: 'Casa ou chalé', msg: 'uma casa ou chalé' },
  escritorio: { frase: 'Escritório', msg: 'um escritório' },
  loja: { frase: 'Loja ou lanchonete', msg: 'uma loja ou lanchonete' },
};
// cartões de uso: cada um abre uma combinação no 3D (as imagens saem do próprio 3D)
const presets = {
  casa: { titulo: 'Casa e chalé', texto: 'Porta de vidro de correr, janelas e a ponta toda envidraçada, com deck coberto na frente.', alt: 'Container branco de 20 pés como chalé, com porta de vidro, janela, ponta envidraçada e deck com pergolado', cfg: { tam: 20, uso: 'casa', cor: '#e6e4df', deck: true, terraco: false }, light: 'dia' },
  escritorio: { titulo: 'Escritório e sala comercial', texto: 'Porta de vidro e janelas em fita para entrar luz, com placa da sala e ar-condicionado.', alt: 'Container azul de 40 pés como escritório, com porta de vidro e duas janelas em fita', cfg: { tam: 40, uso: 'escritorio', cor: '#2f5868', deck: false, terraco: false }, light: 'dia' },
  loja: { titulo: 'Loja, lanchonete e food park', texto: 'Balcão com toldo da própria chapa, letreiro e mesas altas no deck.', alt: 'Container vermelho de 20 pés como lanchonete, com balcão aberto, toldo, letreiro e mesas altas no deck', cfg: { tam: 20, uso: 'loja', cor: '#9e2a22', deck: true, terraco: false }, light: 'tarde' },
  terraco: { titulo: 'Terraço e área de lazer', texto: 'Terraço no teto com guarda-corpo de chapa perfurada e escada metálica.', alt: 'Container grafite de 20 pés visto do alto, com terraço no teto, guarda-corpo de chapa perfurada, escada metálica e deck com pergolado', cfg: { tam: 20, uso: 'casa', cor: '#2b2d30', deck: true, terraco: true }, light: 'dia' },
};
const PADRAO = '#e6e4df';
const spec = c => [`${c.tam === 20 ? 'Vinte' : 'Quarenta'} pés`, cores.find(x => x.hex === c.cor).nome.toLowerCase(), c.deck && 'deck coberto', c.terraco && 'terraço no teto'].filter(Boolean).join(', ');
const dims = { escritorio: [1600, 800] }; // os outros são 1200 × 800
const cards = ['casa', 'loja', 'escritorio', 'terraco'].map(k => { const p = presets[k], [w, h] = dims[k] || [1200, 800]; return `<article class="uso uso-${k}"><img src="${A}/uso-${k}.webp" width="${w}" height="${h}" alt="${p.alt}" loading="lazy"><div class="uso-txt"><h3>${p.titulo}</h3><p>${spec(p.cfg)}. ${p.texto}</p><button type="button" class="elo" data-preset="${k}">Abrir no 3D</button></div></article>`; }).join('\n');
const colors = cores.map(c => `<label class="tip" data-tip="${c.nome}"><input type="radio" name="cor" value="${c.hex}" aria-label="${c.nome}"${c.hex === PADRAO ? ' checked' : ''}><span style="--c:${c.hex}"></span></label>`).join('\n');

// 3. página
const css = readFileSync(src('style.css'), 'utf8');
const body = readFileSync(src('body.html'), 'utf8')
  .replaceAll('{{A}}', A).replaceAll('{{WA}}', WA).replaceAll('{{MAPA}}', MAPA)
  .replace('{{USOS}}', cards).replace('{{COLORS}}', colors);
const ui = readFileSync(src('ui.js'), 'utf8').replace('/*DATA*/null', JSON.stringify({ sizes, cores, usos, presets: Object.fromEntries(Object.entries(presets).map(([k, p]) => [k, { cfg: p.cfg, light: p.light }])), wa: WA_BASE }));
const title = 'De Container: casas, escritórios e lojas de container em Tijucas (SC)';
const desc = 'Casas, escritórios e lojas feitos de containers marítimos, com estrutura metálica e projeto assinado por engenheiro. Monte o seu em 3D e peça o orçamento pelo WhatsApp.';
const ld = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: 'De Container', description: desc, url: URL, telephone: '+55-47-99699-4348', image: `https://www.emespatial.com${A}/compartilhar.jpg`,
  address: { '@type': 'PostalAddress', streetAddress: 'Av. Valério Gomes, 765', addressLocality: 'Tijucas', addressRegion: 'SC', postalCode: '88200-000', addressCountry: 'BR' },
  sameAs: ['https://www.instagram.com/de_container/'] };
const head = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#fbfaf8">
<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}"><meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:url" content="${URL}">
<meta property="og:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Maquete em 3D de um container branco transformado em casa, com deck e pergolado">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://www.emespatial.com${A}/compartilhar.jpg"><link rel="canonical" href="${URL}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="6" fill="#1b1c1e"/><path d="M9 15V9h22v6M9 25v6h22v-6" fill="none" stroke="#fff" stroke-width="4"/></svg>')}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Jost:wght@300..600&display=swap" rel="stylesheet">
<link rel="preload" as="image" href="${A}/capa.webp" media="(min-width:701px)" fetchpriority="high"><link rel="preload" as="image" href="${A}/capa-m.webp" media="(max-width:700px)" fetchpriority="high">
<script type="application/ld+json">${JSON.stringify(ld)}</script>`;
// as imagens mudam sem mudar de nome: o número fura o cache
const V = 3;
const html = (`${head}<style>${css}</style></head>\n${body}\n<script>${viewerJs.replaceAll('</script', '<\\/script')}</script>\n<script>${ui}</script>\n</body></html>\n`).replace(/(\/assets\/de-container\/[\w-]+\.(?:webp|jpg))/g, `$1?v=${V}`);
mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'index.html'), html);
console.log('ok', resolve(outDir, 'index.html'), (html.length / 1024).toFixed(0) + ' KB', 'viewer', (viewerJs.length / 1024).toFixed(0) + ' KB');
