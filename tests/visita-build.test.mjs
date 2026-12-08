import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { montarHtml, verificarMidia } from '../tools/visita-guiada/build.mjs';

const fixture = () => JSON.parse(fs.readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));
const partes = { js: 'window.x=1;', css: 'body{margin:0}', body: '<body><main id="visita">{{I:x}}</main></body>', icones: { x: '<svg></svg>' } };

test('montarHtml: noindex, roteiro embutido, canonical e og', () => {
  const html = montarHtml(fixture(), partes);
  assert.match(html, /<html lang="pt-BR">/);
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
  assert.ok(html.includes('id="roteiro"'));
  assert.ok(html.includes('<link rel="canonical" href="https://example.test/visitar/visita-minima/">'));
  assert.ok(html.includes('property="og:url" content="https://example.test/visitar/visita-minima/"'));
  assert.ok(html.includes('<title>Visita guiada · Residencial Teste</title>'));
  assert.ok(html.includes('<svg></svg>'));
});

test('montarHtml: indexar verdadeiro não leva noindex', () => {
  const r = fixture();
  r.publicacao.indexar = true;
  assert.ok(!montarHtml(r, partes).includes('noindex'));
});

test('montarHtml: </script> no texto e no js não fecha a tag', () => {
  const r = fixture();
  r.paradas.a.fala.texto = 'olá </script><script>alert(1)</script> fim';
  const html = montarHtml(r, { ...partes, js: 'var s="</script>";' });
  assert.equal(html.split('</script>').length - 1, 2);
  const m = html.match(/<script type="application\/json" id="roteiro">([\s\S]*?)<\/script>/);
  assert.equal(JSON.parse(m[1]).paradas.a.fala.texto, r.paradas.a.fala.texto);
});

test('montarHtml: ícone desconhecido falha', () => {
  assert.throws(() => montarHtml(fixture(), { ...partes, body: '<body>{{I:nao-existe}}</body>' }), /nao-existe/);
});

test('verificarMidia: lista só as faltantes, cada uma uma vez', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visita-'));
  const r = fixture();
  fs.mkdirSync(path.join(dir, 'assets/visita-minima/cenas'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'assets/visita-minima/cenas/a.webp'), 'x');
  const faltam = verificarMidia(r, dir);
  assert.ok(!faltam.includes('cenas/a.webp'));
  for (const p of ['cenas/b.webp', 'cenas/mesa.webp', 'corretora/sofia.webp', 'passagens/a-b.mp4', 'passagens/a-b-m.mp4', 'plantas/final-01.webp', 'corretores/ana.webp'])
    assert.ok(faltam.includes(p), p);
  assert.equal(new Set(faltam).size, faltam.length);
  fs.rmSync(dir, { recursive: true });
});

// Revisão final.

test('montarHtml: JS com lookbehind em regex falha (o Safari antes do 16.4 não lê a página)', () => {
  assert.throws(() => montarHtml(fixture(), { ...partes, js: 'var a=/(?<=x)y/;' }), /lookbehind/);
  assert.throws(() => montarHtml(fixture(), { ...partes, js: 'var a=/(?<!x)y/;' }), /lookbehind/);
  assert.doesNotThrow(() => montarHtml(fixture(), { ...partes, js: 'var a=/(?<ano>\d{4})/;' })); // grupo com nome é antigo
});

test('montarHtml: campos com "_" (notas internas) não vão para a página, em qualquer nível', () => {
  const r = fixture();
  r._notas = ['hipótese a confirmar com a construtora'];
  r.paradas.a._rascunho = 'nota da parada';
  r.mesa.condicoes._fonte = 'tabela provisória';
  const html = montarHtml(r, partes);
  assert.ok(!html.includes('hipótese a confirmar'));
  assert.ok(!html.includes('_rascunho') && !html.includes('_fonte') && !html.includes('_notas'));
  const m = html.match(/<script type="application\/json" id="roteiro">([\s\S]*?)<\/script>/);
  const embutido = JSON.parse(m[1]);
  assert.equal(embutido.paradas.a.titulo, 'Recepção');
  assert.equal(embutido.mesa.condicoes.obra_pct, 30);
  assert.equal(r._notas.length, 1); // o roteiro original não muda
});

test('montarHtml: og:image absoluta, da cena da primeira parada', () => {
  const html = montarHtml(fixture(), partes);
  assert.ok(html.includes('<meta property="og:image" content="https://example.test/assets/visita-minima/cenas/a.webp">'));
  assert.ok(html.includes('<meta property="og:image:width" content="1920"><meta property="og:image:height" content="1080">'));
  assert.ok(html.includes('<meta property="og:image:alt" content="Recepção do residencial">'));
  assert.equal(html.match(/property="og:title"/g).length, 1);
  assert.equal(html.match(/property="og:description"/g).length, 1);
});

test('verificarMidia: confere também o ouvindo_hevc da corretora', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visita-'));
  const r = fixture();
  r.corretora.ouvindo = 'corretora/ouvindo.webm';
  r.corretora.ouvindo_hevc = 'corretora/ouvindo.mov';
  const faltam = verificarMidia(r, dir);
  assert.ok(faltam.includes('corretora/ouvindo.webm'));
  assert.ok(faltam.includes('corretora/ouvindo.mov'));
  fs.rmSync(dir, { recursive: true });
});

test('verificarMidia: confere o filme da parada, deitado e em pé', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visita-'));
  const r = fixture();
  Object.assign(r.paradas.a.fala, { video_cena: 'filme/a.mp4', video_cena_celular: 'filme/a-m.mp4', audio: 'filme/a.m4a' });
  const faltam = verificarMidia(r, dir);
  for (const p of ['filme/a.mp4', 'filme/a-m.mp4', 'filme/a.m4a']) assert.ok(faltam.includes(p), p);
  fs.rmSync(dir, { recursive: true });
});
