// Monta /visitar/residencial-atlantico/2/ a partir da landing publicada (public/visitar/residencial-atlantico/index.html):
// a mesma página, com a abertura trocada pelo filme de 15 s, que toca uma vez e para no último quadro.
// Tudo o mais (seções, estilos, janelas, links) vem da original sem mudança; rode de novo sempre que a original mudar.
//   node tools/residencial-atlantico/landing-2/montar.mjs
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = resolve(AQUI, '../../..');
const PUB = join(RAIZ, 'public');
const A = '/assets/residencial-atlantico';
export const ORIGEM = join(PUB, 'visitar/residencial-atlantico/index.html');
export const DESTINO = join(PUB, 'visitar/residencial-atlantico/2/index.html');

const ler = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
// o endereço do vídeo leva o tamanho do arquivo: arquivo novo, endereço novo (o navegador não usa a cópia antiga)
const ver = (f) => `${A}/${f}?v=${statSync(join(PUB, A, f)).size.toString(36)}`;

// troca o trecho entre dois marcadores (o segundo fica); cada marcador tem de existir uma única vez
function trocarEntre(texto, de, ate, novo) {
  for (const m of [de, ate]) if (texto.split(m).length !== 2) throw new Error(`marcador ausente ou repetido na landing original: ${m}`);
  const a = texto.indexOf(de), b = texto.indexOf(ate);
  if (b < a) throw new Error(`marcadores fora de ordem: ${de} / ${ate}`);
  return texto.slice(0, a) + novo + texto.slice(b);
}
function trocarUm(texto, velho, novo) {
  if (texto.split(velho).length !== 2) throw new Error(`trecho ausente ou repetido na landing original: ${velho.slice(0, 60)}`);
  return texto.replace(velho, () => novo);
}
const achar = (texto, re, nome) => { const m = re.exec(texto); if (!m) throw new Error(`não achei na landing original: ${nome}`); return m[0]; };

export function montar() {
  let html = ler(ORIGEM);

  // a abertura: o título, a frase e o botão do 3D são os da original; o resto é o filme
  const heroDaOriginal = html.slice(html.indexOf('<!-- abertura:'), html.indexOf('<!-- números -->'));
  const hero = ler(join(AQUI, 'hero.html'))
    .replace('{{TITULO}}', () => achar(heroDaOriginal, /<h1 id="hero-t"[^>]*>[^<]*<\/h1>/, 'o título da abertura'))
    .replace('{{LINHA}}', () => achar(heroDaOriginal, /<p class="hero-line">[^<]*<\/p>/, 'a frase da abertura'))
    .replace('{{BOTAO_3D}}', () => achar(heroDaOriginal, /<a class="btn" href="\/visitar\/residencial-atlantico\/3d\/#predio"[^>]*>.*?<\/a>/, 'o botão do 3D'));
  html = trocarEntre(html, '<!-- abertura:', '<!-- números -->', hero);

  // o script da abertura (a troca de vistas sai, entra o filme)
  const filme = { d: ver('abertura-15s.mp4'), m: ver('abertura-15s-m.mp4'), parado: `${A}/abertura-15s-parado.webp`, paradoM: `${A}/abertura-15s-parado-m.webp` };
  html = trocarEntre(html, '  // abertura: a vista é', '  // janela de vídeo:',
    ler(join(AQUI, 'hero.js')).replace('/*FILME15*/null', () => JSON.stringify(filme)));

  // o estilo da abertura com o filme, depois do da página
  html = trocarUm(html, '</style></head>', ler(join(AQUI, 'hero.css')) + '</style></head>');

  // cabeça: a página não entra na busca (o endereço canônico continua sendo o da original) e a imagem que o navegador
  // adianta é o primeiro quadro do filme (para quem pediu menos movimento a imagem é outra: essa pessoa não adianta nada)
  html = trocarUm(html, '<link rel="canonical"', '<meta name="robots" content="noindex"><link rel="canonical"');
  const adianta = /(?:<link rel="preload" as="image" href="\/assets\/residencial-atlantico\/vistas\/[^>]*>)+/;
  achar(html, adianta, 'as imagens que a original adianta');
  html = html.replace(adianta, () =>
    `<link rel="preload" as="image" href="${A}/abertura-15s-m.webp" media="(max-aspect-ratio: 1/1) and (prefers-reduced-motion: no-preference)" fetchpriority="high">` +
    `<link rel="preload" as="image" href="${A}/abertura-15s.webp" media="(min-aspect-ratio: 1001/1000) and (prefers-reduced-motion: no-preference)" fetchpriority="high">`);

  // nada da troca de vistas pode ter sobrado no corpo nem no script
  for (const resto of ['id="views"', 'id="fusao"', 'const HERO =', '/*FILME15*/', '{{'])
    if (html.includes(resto)) throw new Error(`sobrou na página 2: ${resto}`);
  return html;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const html = montar();
  mkdirSync(dirname(DESTINO), { recursive: true });
  writeFileSync(DESTINO, html);
  console.log(`escrevi ${DESTINO} (${Buffer.byteLength(html)} bytes)`);
}
