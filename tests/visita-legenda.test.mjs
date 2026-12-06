import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dividirLegenda, trechoNoTempo } from '../tools/visita-guiada/core/legenda.mjs';

const RECEPCAO = 'Que bom ter você aqui! Eu sou a Sofia. Este é o Residencial Atlântico, na Avenida Beira-Mar de Balneário Rincão. Entre o prédio e a areia, só a avenida. São 24 apartamentos, dois por andar. A frente dá para o mar, a leste: o sol nasce na água, bem na frente da sua sacada. Vem, vou te mostrar o hall.';

test('dividirLegenda: uma frase por trecho, sem perder nem trocar texto', () => {
  const t = dividirLegenda(RECEPCAO);
  assert.equal(t[0], 'Que bom ter você aqui!');
  assert.equal(t[1], 'Eu sou a Sofia.');
  assert.equal(t.at(-1), 'Vem, vou te mostrar o hall.');
  assert.equal(t.join(' '), RECEPCAO);
});

test('dividirLegenda: frase longa quebra nas pausas e nenhum trecho passa do limite', () => {
  const t = dividirLegenda(RECEPCAO, 60);
  for (const x of t) assert.ok(x.length <= 60, x);
  assert.ok(t.includes('bem na frente da sua sacada.'));
});

test('dividirLegenda: pedaço sem pausa maior que o limite fica inteiro, e texto vazio dá lista vazia', () => {
  const longo = 'a'.repeat(120);
  assert.deepEqual(dividirLegenda(longo, 84), [longo]);
  assert.deepEqual(dividirLegenda('', 84), []);
  assert.deepEqual(dividirLegenda(null, 84), []);
});

test('trechoNoTempo: começa no primeiro, termina no último e avança com o tempo', () => {
  const t = dividirLegenda(RECEPCAO);
  assert.equal(trechoNoTempo(t, 0, 21), 0);
  assert.equal(trechoNoTempo(t, 21, 21), t.length - 1);
  assert.equal(trechoNoTempo(t, 99, 21), t.length - 1);
  let antes = 0;
  for (let s = 0; s <= 21; s += 0.5) {
    const i = trechoNoTempo(t, s, 21);
    assert.ok(i >= antes);
    antes = i;
  }
});

test('trechoNoTempo: sem duração conhecida fica no primeiro; sem trechos, -1', () => {
  assert.equal(trechoNoTempo(['a', 'b'], 3, NaN), 0);
  assert.equal(trechoNoTempo([], 3, 10), -1);
});
