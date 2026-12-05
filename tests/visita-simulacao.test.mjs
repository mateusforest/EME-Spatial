import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mesesAte, lerReais, reais, simularLancamento } from '../tools/visita-guiada/core/simulacao.mjs';

const base = JSON.parse(readFileSync(new URL('./fixtures/visita-minima.json', import.meta.url), 'utf8'));
const condicoes = base.mesa.condicoes;
const dados = (extra = {}) => ({
  preco: 1500000,
  forma: 'parcelado',
  entrada: 300000,
  parcelas: 24,
  reforcos: { quantidade: 4, valor: 25000 },
  hoje: '2026-12',
  entrega: '2028-12',
  condicoes,
  ...extra,
});

test('mesesAte: diferença em meses, mínimo 0', () => {
  assert.equal(mesesAte('2026-12', '2028-12'), 24);
  assert.equal(mesesAte('2029-01', '2028-12'), 0);
  assert.equal(mesesAte('2026-12', '2026-12'), 0);
});

test('parcelado: mensais, saldo e total', () => {
  const s = simularLancamento(dados());
  assert.equal(s.ok, true);
  assert.equal(s.mensais.quantidade, 24);
  assert.equal(s.mensais.valor, 2083.33);
  assert.equal(s.reforcos.quantidade, 4);
  assert.equal(s.saldoChaves, 1050000.08);
  assert.equal(s.total, 1500000);
  assert.equal(s.banco, null);
});

test('financiamento: SAC sobre o saldo das chaves', () => {
  const s = simularLancamento(dados({ forma: 'financiamento' }));
  assert.equal(s.ok, true);
  assert.equal(s.banco.primeira, 12879.9);
  assert.equal(s.banco.ultima, 2944.34);
  assert.equal(s.banco.prazo, 360);
  assert.equal(s.banco.taxaAnual, 12);
});

test('à vista aplica o desconto', () => {
  const s = simularLancamento(dados({ forma: 'avista' }));
  assert.equal(s.ok, true);
  assert.equal(s.total, 1425000);
  assert.equal(s.entrada, 1425000);
  assert.equal(s.mensais.quantidade, 0);
  assert.equal(s.saldoChaves, 0);
  assert.equal(s.banco, null);
});

test('entrada abaixo do mínimo', () => {
  const s = simularLancamento(dados({ entrada: 200000 }));
  assert.equal(s.ok, false);
  assert.match(s.erro, /20%/);
  assert.ok(s.erro.includes(reais(300000)));
});

test('reforços demais para o prazo', () => {
  const s = simularLancamento(dados({ reforcos: { quantidade: 5, valor: 25000 } }));
  assert.equal(s.ok, false);
  assert.match(s.erro, /Até 4 reforços/);
});

test('parcelas demais para o prazo', () => {
  const s = simularLancamento(dados({ parcelas: 25 }));
  assert.equal(s.ok, false);
  assert.match(s.erro, /Até 24 parcelas/);
});

test('entrega já passada: sem mensais, o saldo absorve o resto', () => {
  const s = simularLancamento(dados({ hoje: '2029-01', parcelas: 12, reforcos: { quantidade: 0, valor: 0 } }));
  assert.equal(s.ok, true);
  assert.equal(s.mensais.quantidade, 0);
  assert.equal(s.mensais.valor, 0);
  assert.equal(s.saldoChaves, 1200000);
});

test('entrada + reforços acima do preço é erro', () => {
  const s = simularLancamento(dados({ entrada: 1400000, reforcos: { quantidade: 4, valor: 50000 } }));
  assert.equal(s.ok, false);
});

test('entradas não numéricas viram erro, sem lançar', () => {
  assert.equal(simularLancamento(dados({ entrada: NaN })).ok, false);
  assert.equal(simularLancamento(dados({ parcelas: NaN })).ok, false);
  assert.equal(simularLancamento(dados({ parcelas: 0 })).ok, false);
  assert.equal(simularLancamento(dados({ forma: 'x' })).ok, false);
});

test('lerReais: formato brasileiro e texto inválido', () => {
  assert.equal(lerReais('300.000'), 300000);
  assert.equal(lerReais('R$ 300.000,50'), 300000.5);
  assert.equal(lerReais('300000'), 300000);
  assert.equal(lerReais('3,5'), 3.5);
  assert.ok(Number.isNaN(lerReais('')));
  assert.ok(Number.isNaN(lerReais('-5')));
  assert.ok(Number.isNaN(lerReais('abc')));
  assert.ok(Number.isNaN(lerReais('1,2,3')));
  assert.ok(Number.isNaN(lerReais(null)));
  assert.ok(Number.isNaN(lerReais('25000.5')));
  assert.ok(Number.isNaN(lerReais('1.5')));
  assert.ok(Number.isNaN(lerReais('300.000,555')));
  assert.equal(lerReais(300000.5), 300000.5);
  assert.ok(Number.isNaN(lerReais(-1)));
  assert.ok(Number.isNaN(lerReais(Infinity)));
});

test('datas inválidas viram erro', () => {
  for (const hoje of [null, 'x', '2026-13']) assert.equal(simularLancamento(dados({ hoje })).ok, false);
  assert.equal(simularLancamento(dados({ entrega: '2028-00' })).ok, false);
  assert.equal(simularLancamento(dados({ entrega: undefined })).ok, false);
});

test('as partes somam o preço, ao centavo', () => {
  const s = simularLancamento(dados());
  const soma = s.entrada + s.mensais.quantidade * s.mensais.valor + s.reforcos.quantidade * s.reforcos.valor + s.saldoChaves;
  assert.equal(Math.round(soma * 100), s.preco * 100);
});
