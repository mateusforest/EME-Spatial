import test from 'node:test';
import assert from 'node:assert/strict';
import { dealTerms, draftTerms, installments, termsDraft, termsErrors } from '../shared/deal.ts';
import { finance, summarize, validateDeal } from '../shared/management.ts';
import { newQuote, quoteResult, validateQuote, fill, itemsFor, paymentText } from '../shared/quote.ts';
import { portfolio, summarizeMoney } from '../shared/portal-projects.ts';
import { operationFromBudget } from '../shared/commercial-links.ts';
const today = '2026-12-15';
const primum = { ...termsDraft(), units: '120', fee: '800', entry: '10' };
const contract = (patch = {}) => ({
  id: 'c', type: 'contratos', direction: 'Entrada', name: 'Primum', client: 'Benetton', date: '', status: 'Fechado',
  ...draftTerms(primum), ...patch,
});
test('proposta do Primum: 120 × 800, entrada de 10% e saldo por unidade', () => {
  const x = dealTerms(draftTerms(primum));
  assert.deepEqual([x.total, x.entry, x.balance, x.balancePerUnit], [96000, 9600, 86400, 720]);
  assert.equal(draftTerms(primum).value, 96000);
});
test('valor total fixo calcula o valor por unidade', () => {
  const x = dealTerms(draftTerms({ ...termsDraft(), pricing: 'fixed', units: '70', value: '77000' }));
  assert.deepEqual([x.total, x.perUnit], [77000, 1100]);
});
test('mensalidade abate o total, ou fica à parte quando marcado', () => {
  const d = { ...primum, monthly: '500', months: '12' };
  assert.equal(dealTerms(draftTerms(d)).balance, 80400);
  const extra = dealTerms(draftTerms({ ...d, extra: true }));
  assert.deepEqual([extra.balance, extra.monthlyTotal], [86400, 6000]);
  assert.ok(termsErrors({ ...d, monthly: '9000' }).monthly);
  assert.ok(termsErrors({ ...d, months: '' }).months);
  assert.deepEqual(termsErrors(d), {});
});
test('contratos antigos mantêm o valor quando a conta não fecha e calculam quando só há valor por venda', () => {
  assert.equal(dealTerms({ units: 120, fee: 827.01, value: 80000 }).total, 80000);
  assert.equal(dealTerms({ units: 2, fee: 550, value: 0 }).total, 1100);
  assert.equal(dealTerms({ value: 60000, deposit: 5000 }).balance, 55000);
});
test('entrada e mensalidades têm datas válidas no fim do mês', () => {
  const rows = installments(draftTerms({ ...primum, monthly: '500', months: '3', start: '2027-01-31' }));
  assert.deepEqual(rows.map((r) => r.date), ['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
});
test('contrato fechado alimenta previsão, saldo e recebido sem contar duas vezes', () => {
  const deal = contract({ monthly: 500, months: 2, extra: false, start: '2026-12-20' });
  validateDeal(deal);
  let p = summarize('c', '', [deal], undefined, today), f = finance([deal], [p], today);
  assert.deepEqual([f.total, f.income, f.toCollect, f.remaining], [96000, 0, 10600, 96000]);
  assert.deepEqual(f.forecast.slice(0, 4).map((m) => m.incoming), [9600, 500, 500, 0]);
  const pay = { id: 'x', type: 'financeiro', project: 'c', installment: 'entrada', name: 'Entrada', client: 'B', date: today, value: 9600, direction: 'Entrada', status: 'Realizado' };
  p = summarize('c', '', [deal, pay], undefined, today); f = finance([deal, pay], [p], today);
  assert.deepEqual([f.income, f.toCollect, f.remaining, f.forecast[0].incoming], [9600, 1000, 86400, 0]);
  const planned = { ...pay, status: 'Previsto', date: '2027-01-10' };
  p = summarize('c', '', [deal, planned], undefined, today); f = finance([deal, planned], [p], today);
  assert.deepEqual(f.forecast.slice(0, 2).map((m) => m.incoming), [0, 10100]);
});
test('mensalidade à parte não abate o saldo do contrato', () => {
  const deal = contract({ monthly: 500, months: 2, extra: true, start: '2026-11-01' });
  const pay = { id: 'x', type: 'financeiro', project: 'c', installment: 'mes-1', name: 'M', client: 'B', date: today, value: 500, direction: 'Entrada', status: 'Realizado' };
  const p = summarize('c', '', [deal, pay], undefined, today);
  assert.equal(finance([deal, pay], [p], today).remaining, 96000);
});
test('proposta entra em negociação e não gera cobrança', () => {
  const deal = contract({ status: 'Proposta', start: today });
  const p = summarize('c', '', [deal], undefined, today), f = finance([deal], [p], today);
  assert.deepEqual([f.low, f.toCollect, f.forecast[0].incoming], [96000, 0, 0]);
});
test('orçamento usa a mesma conta e desconta custos e impostos', () => {
  const q = newQuote({ name: 'Primum', client: 'Benetton', terms: primum, tax: '6', costs: [{ id: 'a', name: 'Produção', amount: '20000', monthly: false }, { id: 'b', name: 'Nuvem', amount: '100', monthly: true }] });
  validateQuote(q);
  const r = quoteResult(q);
  assert.deepEqual([r.terms.total, r.tax, r.production, r.profit], [96000, 5760, 21200, 69040]);
  assert.equal(summarizeMoney(q, null, today).quoted, 96000);
  assert.equal(operationFromBudget(q, 'q', 1).fee, '720');
});
test('projetos: cada contrato aparece uma vez e páginas ligadas não se repetem', () => {
  const list = portfolio([contract({ id: 'uuid', page: 'primum-residencial' })]);
  assert.equal(list.filter((i) => i.site?.slug === 'primum-residencial').length, 1);
  assert.equal(list[0].id, 'uuid');
  assert.ok(list.some((i) => i.id === 'absoluto' && !i.deal));
});
test('proposta troca os nomes, escreve o pagamento e recusa imagem de fora', () => {
  const q = newQuote({ name: 'Primum', client: 'Benetton Empreendimentos', terms: primum });
  assert.match(fill(q.intro, q), /conhecer o Primum .* da Benetton Empreendimentos\.$/);
  q.sheet.short = 'Benetton';
  assert.match(fill(q.intro, q), /da Benetton\.$/);
  assert.match(paymentText(q), /^A entrada já integra o valor total\. Propomos quitar/);
  validateQuote({ ...q, sheet: { ...q.sheet, logo: '/assets/capas/benetton.svg' } });
  for (const logo of ['https://x.com/a.png', '//x.com/a.png', 'javascript:1'])
    assert.throws(() => validateQuote({ ...q, sheet: { ...q.sheet, logo } }));
  assert.throws(() => validateQuote({ ...q, sheet: { ...q.sheet, color: 'red;x' } }));
  const land = itemsFor(q.items, true);
  assert.ok(!/apartamento|fachada/.test(land.map((i) => i.detail).join()));
  assert.deepEqual(itemsFor(land, false), q.items);
});
