import test from 'node:test';
import assert from 'node:assert/strict';
import { finance, summarize, validateDeal } from '../shared/management.ts';
import { newOperation } from '../shared/lot-operation.ts';
const now = '2026-12-13';
const deal = {
  type: 'contratos',
  direction: 'Entrada',
  id: 'p',
  name: 'Projeto',
  client: 'Cliente',
  date: '',
  value: 3000,
  units: 3,
  status: 'Fechado',
  monthly: 99.9,
  inventory: { A: 'Reservada', B: 'Disponível' },
};
const op = {
  ...newOperation(),
  units: '3',
  fee: '1000',
  receipts: [
    {
      id: '1',
      lot: 'a',
      entryDate: '2026-11-01',
      dueDate: '2026-11-10',
      paidDate: '2026-12-02',
      fee: '1000',
      received: '350.10',
    },
  ],
};
const movement = {
  type: 'financeiro',
  project: 'p',
  date: now,
  value: 20,
  direction: 'Saída',
  status: 'Realizado',
};
test('repasse parcial substitui reserva e só o saldo vencido entra no fluxo', () => {
  const entries = [
    deal,
    movement,
    { ...movement, status: 'Rascunho' },
    { ...movement, date: '2027-01-01', status: 'Previsto' },
  ];
  const p = summarize('p', '', entries, op, now),
    f = finance(entries, [p], now);
  assert.deepEqual([p.available, p.reserved, p.sold, p.overdue, p.open], [1, 0, 1, 649.9, 1]);
  assert.deepEqual([f.total, f.income, f.expenses, f.arr], [3000, 350.1, 20, 1198.8]);
  assert.deepEqual(
    f.forecast.map((x) => x.balance),
    [980, 960, 960, 960, 960, 960],
  );
});
test('propostas não geram caixa nem mensalidade', () => {
  const proposal = { ...deal, status: 'Proposta', high: 3900 };
  const p = summarize('p', '', [proposal], undefined, now);
  const f = finance([proposal], [p], now);
  assert.deepEqual([f.low, f.high, f.income, f.total, f.mrr], [3000, 3900, 0, 0, 0]);
  assert.throws(() => validateDeal({ ...deal, high: 3900 }));
  assert.throws(() => validateDeal({ ...deal, units: -1 }));
});
test('estoque desconhecido não representa disponibilidade', () => {
  const p = summarize('p', '', [{ ...deal, inventory: undefined }], undefined, now);
  assert.equal(p.available, 0);
  assert.ok(p.issues.length);
});
test('entrada abate o saldo sem gerar venda, repasse ou mensalidade', () => {
  const row = { ...deal, monthly: 0, deposit: 500 };
  validateDeal(row);
  const p = summarize('p', '', [row], undefined, now);
  const f = finance([row], [p], now);
  assert.deepEqual(
    [f.income, p.received, f.remaining, p.sold, f.due, f.mrr, f.forecast[5].balance],
    [500, 500, 2500, 0, 0, 0, 500],
  );
  assert.throws(() => validateDeal({ ...row, status: 'Proposta' }));
});
