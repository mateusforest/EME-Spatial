import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mesesAte, lerReais, reais, simularLancamento, mesAtual, resolverHoje, rotuloMes, limitesLancamento, lerValorReforco, simularNaMesa } from '../tools/visita-guiada/core/simulacao.mjs';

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
  assert.match(s.erro, /até 4 reforços/);
});

test('parcelas demais para o prazo', () => {
  const s = simularLancamento(dados({ parcelas: 25 }));
  assert.equal(s.ok, false);
  assert.match(s.erro, /até 24 parcelas/);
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

// Tarefa 9: o que a mesa precisa do núcleo.

test('mesAtual e resolverHoje: null vale o mês atual; AAAA-MM fixo vale como está', () => {
  const dia = new Date(2026, 11, 5);
  assert.equal(mesAtual(dia), '2026-12');
  assert.equal(mesAtual(new Date(2027, 0, 31)), '2027-01');
  assert.equal(resolverHoje(null, dia), '2026-12');
  assert.equal(resolverHoje(undefined, dia), '2026-12');
  assert.equal(resolverHoje('2027-03', dia), '2027-03');
  assert.equal(resolverHoje('2027-13', dia), '2026-12');
});

test('rotuloMes: AAAA-MM vira mês abreviado e ano', () => {
  assert.equal(rotuloMes('2028-12'), 'dez/2028');
  assert.equal(rotuloMes('2029-03'), 'mar/2029');
  assert.equal(rotuloMes('2028-00'), '');
  assert.equal(rotuloMes(null), '');
});

test('limitesLancamento: mínimo da entrada e máximos de parcelas e reforços', () => {
  assert.deepEqual(limitesLancamento({ preco: 1500000, hoje: '2026-12', entrega: '2028-12', condicoes }),
    { entradaMin: 300000, meses: 24, maxParcelas: 24, parcelasPeloPrazo: true, maxReforcos: 4 });
  const longe = limitesLancamento({ preco: 1500000, hoje: '2020-01', entrega: '2028-12', condicoes });
  assert.equal(longe.maxParcelas, 60);
  assert.equal(longe.parcelasPeloPrazo, false);
  const passou = limitesLancamento({ preco: 1500000, hoje: '2029-01', entrega: '2028-12', condicoes });
  assert.equal(passou.maxParcelas, 0);
  assert.equal(passou.maxReforcos, 0);
});

test('mensal de R$ 0,00 vira zero parcelas, e as partes ainda somam o preço', () => {
  const s = simularLancamento(dados({ entrada: 450000, reforcos: { quantidade: 0, valor: 0 } }));
  assert.equal(s.ok, true);
  assert.deepEqual(s.mensais, { quantidade: 0, valor: 0 });
  assert.equal(s.saldoChaves, 1050000);
});

test('reforço de valor 0 vira zero reforços', () => {
  const s = simularLancamento(dados({ reforcos: { quantidade: 4, valor: 0 } }));
  assert.equal(s.ok, true);
  assert.deepEqual(s.reforcos, { quantidade: 0, valor: 0 });
  const sem = simularLancamento(dados({ reforcos: { quantidade: 0, valor: 25000 } }));
  assert.deepEqual(sem.reforcos, { quantidade: 0, valor: 0 });
});

test('limite de 1 parcela: singular', () => {
  const s = simularLancamento(dados({ hoje: '2028-11', parcelas: 2 }));
  assert.equal(s.ok, false);
  assert.equal(s.erro, 'Use 1 parcela mensal antes da entrega.');
});

test('limite vindo de mensais_max não fala em "antes da entrega"', () => {
  const s = simularLancamento(dados({ hoje: '2020-01', parcelas: 61 }));
  assert.equal(s.ok, false);
  assert.equal(s.erro, 'Escolha até 60 parcelas mensais.');
});

test('sem prazo para reforços: não diz "Até 0 reforços"', () => {
  const s = simularLancamento(dados({ hoje: '2028-08', parcelas: 4, reforcos: { quantidade: 1, valor: 25000 } }));
  assert.equal(s.ok, false);
  assert.doesNotMatch(s.erro, /até 0/i);
  assert.match(s.erro, /não cabem reforços/);
});

test('o erro diz de que campo é', () => {
  assert.equal(simularLancamento(dados({ entrada: NaN })).campo, 'entrada');
  assert.equal(simularLancamento(dados({ entrada: 200000 })).campo, 'entrada');
  assert.equal(simularLancamento(dados({ entrada: 1600000 })).campo, 'entrada');
  assert.equal(simularLancamento(dados({ parcelas: 25 })).campo, 'parcelas');
  assert.equal(simularLancamento(dados({ parcelas: NaN })).campo, 'parcelas');
  assert.equal(simularLancamento(dados({ reforcos: { quantidade: 5, valor: 25000 } })).campo, 'reforcos');
  assert.equal(simularLancamento(dados({ reforcos: { quantidade: 4, valor: NaN } })).campo, 'valorReforco');
  assert.equal(simularLancamento(dados({ entrada: 1400000, reforcos: { quantidade: 4, valor: 50000 } })).campo, 'valorReforco');
  assert.equal(simularLancamento(dados({ hoje: 'x' })).campo, null);
});

test('entrada ilegível: a mensagem diz como digitar', () => {
  const s = simularLancamento(dados({ entrada: lerReais('abc') }));
  assert.equal(s.ok, false);
  assert.match(s.erro, /300\.000/);
});

// Correção da revisão da Tarefa 9: na mesa, quantidade de reforços sem valor não some calada.

test('lerValorReforco: vazio sem quantidade vale 0; com quantidade, vazio é NaN', () => {
  assert.equal(lerValorReforco('', 0), 0);
  assert.equal(lerValorReforco('  ', 0), 0);
  assert.ok(Number.isNaN(lerValorReforco('', 4)));
  assert.equal(lerValorReforco('0', 4), 0);
  assert.equal(lerValorReforco('25.000', 4), 25000);
  assert.ok(Number.isNaN(lerValorReforco('abc', 0)));
});

test('simularNaMesa: 4 reforços com valor vazio ou 0 pedem o valor', () => {
  for (const texto of ['', '0', '0,00']) {
    const s = simularNaMesa(dados({ reforcos: { quantidade: 4, valor: lerValorReforco(texto, 4) } }));
    assert.equal(s.ok, false, `valor "${texto}"`);
    assert.equal(s.campo, 'valorReforco');
    assert.equal(s.erro, 'Digite o valor de cada reforço em reais, como 25.000.');
  }
});

test('simularNaMesa: sem reforços e valor vazio não é erro; com valor, os reforços entram', () => {
  const sem = simularNaMesa(dados({ reforcos: { quantidade: 0, valor: lerValorReforco('', 0) } }));
  assert.equal(sem.ok, true);
  assert.deepEqual(sem.reforcos, { quantidade: 0, valor: 0 });
  const com = simularNaMesa(dados({ reforcos: { quantidade: 4, valor: lerValorReforco('25.000', 4) } }));
  assert.equal(com.ok, true);
  assert.deepEqual(com.reforcos, { quantidade: 4, valor: 25000 });
  assert.equal(com.saldoChaves, 1050000.08);
});

test('simularNaMesa: o erro de antes (entrada) continua tendo prioridade', () => {
  const s = simularNaMesa(dados({ entrada: 200000, reforcos: { quantidade: 4, valor: 0 } }));
  assert.equal(s.campo, 'entrada');
});

test('erros de campo começam pelo que fazer (verbo primeiro, sem culpar o cliente)', () => {
  const casos = [
    dados({ entrada: NaN }),
    dados({ entrada: 200000 }),
    dados({ entrada: 1600000 }),
    dados({ parcelas: 0 }),
    dados({ parcelas: 25 }),
    dados({ hoje: '2028-11', parcelas: 2 }),
    dados({ reforcos: { quantidade: -1, valor: 25000 } }),
    dados({ reforcos: { quantidade: 5, valor: 25000 } }),
    dados({ hoje: '2028-08', parcelas: 4, reforcos: { quantidade: 1, valor: 25000 } }),
    dados({ reforcos: { quantidade: 4, valor: NaN } }),
    dados({ entrada: 1400000, reforcos: { quantidade: 4, valor: 50000 } }),
    dados({ forma: 'outra' }),
  ];
  for (const d of casos) {
    const s = simularNaMesa(d);
    assert.equal(s.ok, false, JSON.stringify(d));
    assert.match(s.erro, /^(Digite|Escolha|Use|Deixe|Reduza) /, s.erro);
    assert.doesNotMatch(s.erro, /\bvocê (digitou|errou|informou)\b/i, s.erro);
  }
  const s = simularLancamento(dados({ entrada: 200000 }));
  assert.equal(s.erro, `Digite pelo menos ${reais(300000)}: a entrada mínima é 20% do preço.`);
});

// Revisão final: roteiro sem desconto à vista e mensais que somem sem explicação.

test('à vista sem desconto no roteiro: mostra só o preço', () => {
  const sem = { ...condicoes };
  delete sem.desconto_avista_pct;
  const s = simularLancamento(dados({ forma: 'avista', condicoes: sem }));
  assert.equal(s.ok, true);
  assert.equal(s.total, 1500000);
  assert.equal(s.entrada, 1500000);
});

test('obraJaPaga: pediu parcelas, mas a entrada e os reforços já cobrem a obra', () => {
  assert.equal(simularLancamento(dados({ entrada: 450000, reforcos: { quantidade: 0, valor: 0 } })).obraJaPaga, true);
  assert.equal(simularLancamento(dados()).obraJaPaga, false);
  // entrega já chegou: não há parcelas a pedir, então não é "a obra já está paga"
  assert.equal(simularLancamento(dados({ hoje: '2029-01', parcelas: 12, reforcos: { quantidade: 0, valor: 0 } })).obraJaPaga, false);
  assert.equal(simularLancamento(dados({ forma: 'avista' })).obraJaPaga, false);
});
