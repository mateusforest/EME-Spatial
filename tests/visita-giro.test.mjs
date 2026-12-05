import test from 'node:test';
import assert from 'node:assert/strict';
import {
  limitesGiro, posInicial, arrastar, reajustar, ancoraNaTela, escolherTransicao, ESPERA_MAX_MS,
} from '../tools/visita-guiada/core/giro.mjs';

const perto = (a, b) => Math.abs(a - b) < 0.01;
const cel = { imgW: 1920, imgH: 1080, telaW: 375, telaH: 812 };

test('limites no celular, largo', () => {
  const l = limitesGiro({ ...cel, modo: 'largo' });
  assert.ok(perto(l.escala, 0.7519));
  assert.ok(perto(l.maxX, 534.28));
  assert.ok(perto(l.maxY, 0));
});

test('limites no desktop, largo e zoom', () => {
  const d = { imgW: 1920, imgH: 1080, telaW: 1280, telaH: 720 };
  assert.equal(limitesGiro({ ...d, modo: 'largo' }).maxX, 0);
  const z = limitesGiro({ ...d, modo: 'zoom' });
  assert.ok(perto(z.escala, 0.8333));
  assert.ok(perto(z.maxX, 160));
  assert.ok(perto(z.maxY, 90));
  assert.equal(limitesGiro({ imgW: 3840, imgH: 1080, telaW: 1280, telaH: 720, modo: 'largo' }).maxX, 640);
});

test('arrastar limita nos dois eixos', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  assert.equal(arrastar({ x: 0, y: 0 }, -9999, 0, lim).x, -lim.maxX);
  assert.equal(arrastar({ x: 0, y: 0 }, 9999, 0, lim).x, lim.maxX);
  assert.equal(arrastar({ x: 0, y: 0 }, 0, 500, lim).y, lim.maxY);
});

test('reajustar traz a posição para dentro dos novos limites', () => {
  const lim = limitesGiro({ imgW: 1920, imgH: 1080, telaW: 1280, telaH: 720, modo: 'zoom' });
  assert.equal(reajustar({ x: 500, y: 0 }, lim).x, 160);
  assert.equal(reajustar({ x: -500, y: 999 }, lim).x, -160);
  assert.equal(reajustar({ x: -500, y: 999 }, lim).y, 90);
});

test('posInicial centraliza o foco, limitado', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  assert.equal(posInicial(0.5, lim, cel).x, 0);
  assert.equal(posInicial(0.5, lim, cel).y, 0);
  assert.equal(posInicial(0, lim, cel).x, lim.maxX);
  assert.equal(posInicial(1, lim, cel).x, -lim.maxX);
  const p = posInicial(0.6, lim, cel);
  assert.ok(perto(p.x, -0.1 * 1920 * lim.escala));
});

test('âncora no centro fica visível', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  const a = ancoraNaTela({ x: 0.5, y: 0.9, altura: 0.5 }, { x: 0, y: 0 }, lim, cel);
  assert.equal(a.left, cel.telaW / 2);
  assert.equal(a.visivel, true);
  assert.equal(a.lado, null);
  assert.ok(perto(a.altura, 0.5 * 1080 * lim.escala));
  assert.ok(perto(a.top, cel.telaH / 2 - 1080 * lim.escala / 2 + 0.9 * 1080 * lim.escala));
});

test('âncora fora da tela no celular depois de arrastar', () => {
  const lim = limitesGiro({ ...cel, modo: 'largo' });
  const pos = arrastar({ x: 0, y: 0 }, -9999, 0, lim);
  const e = ancoraNaTela({ x: 0.1, y: 0.9, altura: 0.5 }, pos, lim, cel);
  assert.equal(e.visivel, false);
  assert.equal(e.lado, 'esquerda');
  const pd = arrastar({ x: 0, y: 0 }, 9999, 0, lim);
  const d = ancoraNaTela({ x: 0.9, y: 0.9, altura: 0.5 }, pd, lim, cel);
  assert.equal(d.visivel, false);
  assert.equal(d.lado, 'direita');
});

test('escolherTransicao', () => {
  assert.equal(ESPERA_MAX_MS, 4000);
  assert.equal(escolherTransicao({ temPassagem: false }), 'esmaecer');
  assert.equal(escolherTransicao({ reduzirMovimento: true }), 'esmaecer');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 3999 }), 'esperar');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: false, esperouMs: 4000 }), 'esmaecer');
  assert.equal(escolherTransicao({ temPassagem: true, pronta: true }), 'passagem');
});
