// Residencial Atlântico: a landing /2 é a original com a abertura trocada pelo filme de 15 s (toca uma vez e para no
// último quadro), e o botão do filme da original abre um menu com os dois filmes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { montar, ORIGEM, DESTINO } from '../tools/residencial-atlantico/landing-2/montar.mjs';

const PUB = fileURLToPath(new URL('../public', import.meta.url));
const ler = (f) => readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const original = ler(ORIGEM);
const dois = ler(DESTINO);
// o trecho que começa em "de" e vai até a primeira ocorrência de "ate" depois dele (sem "ate": até o fim)
const entre = (texto, de, ate) => { const a = texto.indexOf(de); assert.notEqual(a, -1, de); return texto.slice(a, ate ? texto.indexOf(ate, a) : undefined); };
const tamanho36 = (endereco) => statSync(join(PUB, endereco)).size.toString(36);
// todo endereço de arquivo ou de página que o HTML cita (um srcset pode trazer vários, cada um com a sua largura)
const enderecos = (html) => [...html.matchAll(/(href|src|srcset|poster|data-zoom)="([^"]+)"/g)]
  .flatMap((m) => m[1] === 'srcset' ? m[2].split(',').map((p) => p.trim().split(/\s+/)[0]) : [m[2]]);
const objeto = (html, nome) => JSON.parse(new RegExp(`const ${nome} = (\\{.*?\\});`).exec(html)[1]);

test('/2: o arquivo publicado é o que a montagem gera a partir da original de hoje', () => {
  assert.equal(dois, montar(), 'rode: node tools/residencial-atlantico/landing-2/montar.mjs');
});

test('/2: fora da busca, com o endereço canônico da original', () => {
  assert.match(dois, /<meta name="robots" content="noindex">/);
  assert.match(dois, /<link rel="canonical" href="https:\/\/www\.emespatial\.com\/visitar\/residencial-atlantico">/);
});

test('/2: o filme da abertura toca uma vez e não recomeça sozinho', () => {
  const video = /<video id="hero-video"[^>]*>/.exec(dois)[0];
  assert.match(video, / muted /);
  assert.match(video, / playsinline /);
  assert.doesNotMatch(video, /\bloop\b/, 'o vídeo da abertura não pode ter loop');
  assert.doesNotMatch(dois, /\.loop\s*=\s*true/);
  // quem decide se o vídeo toca sai cedo depois do fim; o fim marca o estado e o botão passa a oferecer de novo
  assert.match(dois, /function acertar\(\) \{\s*if \(acabou\) return;/);
  assert.match(dois, /hv\.addEventListener\('ended', \(\) => \{ acabou = true; quer = false;/);
  assert.match(dois, /Ver o filme de novo/);
});

test('/2: vídeos e quadros parados existem; o endereço do vídeo leva o tamanho do arquivo', () => {
  const f = objeto(dois, 'FILME15');
  for (const k of ['d', 'm']) {
    const [arquivo, v] = f[k].split('?v=');
    assert.equal(v, tamanho36(arquivo), `${arquivo}: o ?v= não bate com o arquivo`);
  }
  for (const k of ['parado', 'paradoM']) assert.ok(existsSync(join(PUB, f[k])), f[k]);
  // tela em pé usa os arquivos -m; quem pediu menos movimento vê a imagem parada
  assert.match(f.m, /abertura-15s-m\.mp4/);
  assert.match(dois, /<source media="\(prefers-reduced-motion: reduce\) and \(max-aspect-ratio: 1\/1\)" srcset="\/assets\/residencial-atlantico\/abertura-15s-parado-m\.webp">/);
  assert.match(dois, /<source media="\(max-aspect-ratio: 1\/1\)" srcset="\/assets\/residencial-atlantico\/abertura-15s-m\.webp">/);
  assert.match(dois, /const economia = .*saveData/);
  assert.match(dois, /hv\.addEventListener\('error',/);
});

test('/2: todo endereço é absoluto e todo arquivo citado existe (a página fica um nível abaixo)', () => {
  for (const e of enderecos(dois)) {
    assert.match(e, /^(\/|#|https:\/\/)/, `endereço relativo na /2: ${e}`);
    if (e.startsWith('/assets/')) assert.ok(existsSync(join(PUB, e.split('?')[0])), `não existe: ${e}`);
    if (e.startsWith('/visitar/')) assert.ok(existsSync(join(PUB, e.split(/[?#]/)[0], 'index.html')), `rota sem página: ${e}`);
  }
  for (const rota of ['/visitar/residencial-atlantico/360/#aerea', '/visitar/residencial-atlantico/360/#living', '/visitar/visita-residencial-atlantico/'])
    assert.ok(dois.includes(`href="${rota}"`), `falta o link ${rota}`);
});

test('/2: fora a abertura, a página é a original', () => {
  // do topo do corpo até a abertura, e da primeira seção depois dela até o script
  assert.equal(entre(dois, '<body>', '<!-- abertura'), entre(original, '<body>', '<!-- abertura'));
  assert.equal(entre(dois, '<!-- números -->', '<script>'), entre(original, '<!-- números -->', '<script>'));
  // o script: tudo antes e tudo depois do trecho da abertura
  assert.equal(entre(dois, '<script>', '  // abertura'), entre(original, '<script>', '  // abertura'));
  assert.equal(entre(dois, '  // janela de vídeo:'), entre(original, '  // janela de vídeo:'));
  // o estilo da original inteiro, com o da abertura nova no fim
  const estilo = (h) => entre(h, '<style>', '</style>');
  assert.ok(estilo(dois).startsWith(estilo(original)));
  // título, frase e botão do 3D da abertura são os da original
  for (const re of [/<h1 id="hero-t"[^>]*>[^<]*<\/h1>/, /<p class="hero-line">[^<]*<\/p>/])
    assert.equal(re.exec(dois)[0], re.exec(original)[0]);
  // seções da original, todas presentes (entre elas o 3D ao vivo)
  const secoes = (h) => [...h.matchAll(/<section class="[^"]*" id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(secoes(dois), secoes(original));
  assert.ok(secoes(dois).includes('ao-vivo'));
  // nada da troca de vistas sobrou
  for (const resto of ['id="views"', 'id="fusao"', 'const HERO =']) assert.ok(!dois.includes(resto), resto);
});

test('/2: o botão do filme toca o filme completo direto (o curto já é a abertura)', () => {
  assert.ok(!dois.includes('id="film-menu"'));
  assert.match(dois, /id="film-open"[^>]*>.*Assistir ao filme completo/);
  assert.match(dois, /if \(!filmMenu \|\| !FILM\.curto\) filmBtn\.addEventListener\('click', verCompleto\);/);
});

test('original: o botão do filme abre um menu com os dois filmes', () => {
  const botao = /<button[^>]*id="film-open"[^>]*>/.exec(original)[0];
  assert.match(botao, /aria-haspopup="menu"/);
  assert.match(botao, /aria-expanded="false"/);
  assert.match(botao, /aria-controls="film-menu"/);
  const menu = entre(original, '<div class="film-menu" id="film-menu" role="menu"', '</div>');
  const itens = [...menu.matchAll(/<button type="button" role="menuitem" data-filme="(\w+)">.*?<span>([^<]+)<\/span><small>([^<]+)<\/small><\/button>/g)].map((m) => m.slice(1));
  assert.deepEqual(itens, [['completo', 'Ver o filme completo', '1 min'], ['curto', 'Ver o filme curto', '15 s']]);
  // os arquivos dos dois filmes existem e o endereço leva o tamanho
  const f = objeto(original, 'FILM');
  for (const k of ['full', 'uhd', 'curto', 'curtoVertical']) {
    const [arquivo, v] = f[k].split('?v=');
    assert.equal(v, tamanho36(arquivo), `${k}: o ?v= não bate com o arquivo`);
  }
  // teclado e foco: Esc fecha, o foco volta ao botão ao fechar o menu e ao fechar o filme
  assert.match(original, /if \(e\.key === 'Escape'\) \{ e\.preventDefault\(\); e\.stopPropagation\(\); fecharMenu\(true\); \}/);
  assert.equal(original.match(/volta: filmBtn/g).length, 2);
});

test('original: a abertura continua sendo a troca de vistas (sem o filme atrás do texto)', () => {
  for (const tem of ['id="views"', 'id="fusao"', 'const HERO =']) assert.ok(original.includes(tem), tem);
  for (const naoTem of ['id="hero-video"', 'hero-filme', 'name="robots"']) assert.ok(!original.includes(naoTem), naoTem);
});
