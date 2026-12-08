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

// Filme da parada: a legenda segue as marcas medidas na gravação.
import { trechoNasMarcas, marcasValidas } from '../tools/visita-guiada/core/legenda.mjs';

test('trechoNasMarcas: vazia antes da primeira fala, depois o último trecho que já começou', () => {
  const m = [2.4, 4.1, 5.3, 20];
  assert.equal(trechoNasMarcas(m, 0), -1);
  assert.equal(trechoNasMarcas(m, 2.1), -1);
  assert.equal(trechoNasMarcas(m, 2.25), 0); // entra 0,2 s antes da palavra
  assert.equal(trechoNasMarcas(m, 4.0), 1);
  assert.equal(trechoNasMarcas(m, 12), 2); // pausa longa: o trecho fica
  assert.equal(trechoNasMarcas(m, 99), 3);
  assert.equal(trechoNasMarcas([], 3), -1);
});

test('marcasValidas: uma por trecho, em ordem, sem negativo', () => {
  const t = ['a', 'b', 'c'];
  assert.equal(marcasValidas([0, 1, 2], t), true);
  assert.equal(marcasValidas([0, 1, 1], t), true);
  assert.equal(marcasValidas([0, 1], t), false);
  assert.equal(marcasValidas([0, 2, 1], t), false);
  assert.equal(marcasValidas([-1, 0, 1], t), false);
  assert.equal(marcasValidas([0, '1', 2], t), false);
  assert.equal(marcasValidas(null, t), false);
  assert.equal(marcasValidas([], []), false);
});
