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
