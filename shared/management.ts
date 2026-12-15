import { validDate, validateOperation, calculateOperation } from './lot-operation.ts';
import type { Operation } from './lot-operation.ts';
import { cents, dealTerms, installments } from './deal.ts';
import type { Terms } from './deal.ts';

export type Entry = {
  id: string;
  type: string;
  name: string;
  client: string;
  value: number;
  date: string;
  status: string;
  direction: string;
  project?: string;
  monthly?: number;
  deposit?: number;
  units?: number;
  fee?: number;
  high?: number;
  note?: string;
  inventory?: Record<string, string>;
  page?: string; // página em /visitar ligada ao projeto
  cover?: string; // capa enviada: identificador do material
  budget?: string; // orçamento que deu origem aos valores
  installment?: string; // lançamento que quita a entrada ou uma mensalidade do contrato
} & Pick<Terms, 'pricing' | 'entry' | 'entryMode' | 'months' | 'extra' | 'start'>;
export const closedStages = ['Fechado', 'Concluído'];
export const isClosed = (status: string) => closedStages.includes(status);
export const stages = ['Prospecção', 'Proposta', 'Fechado', 'Concluído', 'Perdido', 'Rascunho'];
export const states = ['Disponível', 'Reservada', 'Vendida'];
export const round = (n: number) => Math.round(n * 100) / 100;
export const sum = (xs: number[]) => round(xs.reduce((n, x) => n + x, 0));
export const key = (e: Entry) => e.project || e.id;
export const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toUpperCase();
export function validateDeal(e: Entry) {
  if (
    typeof e.id !== 'string' ||
    !/^[-\w]{1,100}$/.test(e.id) ||
    typeof key(e) !== 'string' ||
    e.direction !== 'Entrada' ||
    e.type !== 'contratos' ||
    !e.name?.trim() ||
    !e.client?.trim() ||
    !stages.includes(e.status) ||
    !validDate(e.date) ||
    !/^[-\w]{1,100}$/.test(key(e)) ||
    ![e.value, e.deposit ?? 0, e.monthly ?? 0, e.high ?? 0, e.fee ?? 0, e.entry ?? 0].every(
      (v) => Number.isFinite(v) && v >= 0 && v <= 1e12,
    ) ||
    !Number.isSafeInteger(e.units ?? 0) ||
    (e.units ?? 0) < 0 ||
    (e.units ?? 0) > 10000 ||
    typeof (e.note ?? '') !== 'string' ||
    (e.note || '').length > 1500 ||
    !Number.isSafeInteger(e.months ?? 0) ||
    (e.months ?? 0) < 0 ||
    (e.months ?? 0) > 120 ||
    !validDate(e.start ?? '') ||
    (e.entryMode === 'pct' && (e.entry ?? 0) > 100) ||
    ![undefined, 'unit', 'fixed'].includes(e.pricing) ||
    !/^[-\w]{0,100}$/.test(e.page ?? '') ||
    !/^(mat-[a-f0-9-]{36})?$/.test(e.cover ?? '') ||
    Object.entries(e.inventory || {}).some(([u, s]) => !u.trim() || u.length > 80 || !states.includes(s))
  )
    throw Error('Confira o contrato, as unidades e os valores.');
  if (e.deposit && (!['Fechado', 'Concluído'].includes(e.status) || (e.value && e.deposit > dealTerms(e).total)))
    throw Error('Confira a entrada recebida e o valor fechado.');
  if (e.high && (e.high < e.value || ['Fechado', 'Concluído'].includes(e.status)))
    throw Error('Defina o valor final e limpe o teto da proposta para fechar.');
  if (e.pricing && dealTerms(e).over)
    throw Error('Entrada e mensalidades passam do valor total do contrato.');
}
export function summarize(
  id: string,
  name: string,
  entries: Entry[],
  operation: Operation | undefined,
  today: string,
) {
  const deal = entries.find((e) => e.type === 'contratos' && key(e) === id);
  const op = operation && validateOperation(operation);
  const data =
    op &&
    calculateOperation(
      {
        ...op,
        receipts: op.receipts.map((r) => (r.paidDate > today ? { ...r, received: '0', paidDate: '' } : r)),
      },
      today,
    );
  const receipts = op?.receipts || [];
  const stock = new Map(Object.entries(deal?.inventory || {}).map(([n, s]) => [norm(n), s]));
  receipts.forEach((r) => stock.set(norm(r.lot), 'Vendida'));
  const count = (state: string) => [...stock.values()].filter((s) => s === state).length;
  const sold = count('Vendida'),
    reserved = count('Reservada'),
    available = count('Disponível');
  const units = deal?.units || Number(op?.units) || 0;
  const status = deal?.status || 'Sem contrato';
  const actual = entries.filter(
    (e) => e.type === 'financeiro' && e.project === id && e.status === 'Realizado' && e.date <= today,
  );
  const received = sum([
    deal?.deposit || 0,
    data?.received || 0,
    ...actual.filter((e) => e.direction === 'Entrada').map((e) => e.value),
  ]);
  const costs = sum(actual.filter((e) => e.direction === 'Saída').map((e) => e.value));
  const terms = dealTerms(deal || {});
  const amount = deal ? terms.total : data?.potential || 0;
  // Parcelas do contrato e o que cada uma já recebeu: pelo próprio contrato ou por lançamento.
  const linked = entries.filter(
    (e) =>
      e.type === 'financeiro' &&
      e.project === id &&
      !!e.installment &&
      e.direction === 'Entrada' &&
      !['Cancelado', 'Rascunho'].includes(e.status),
  );
  const schedule = (deal ? installments(deal) : []).map((x) => {
    const rows = linked.filter((e) => e.installment === x.id);
    const paid = sum([
      x.id === 'entrada' ? deal?.deposit || 0 : 0,
      ...rows.filter((e) => e.status === 'Realizado' && e.date <= today).map((e) => e.value),
    ]);
    const booked = sum([x.id === 'entrada' ? deal?.deposit || 0 : 0, ...rows.map((e) => e.value)]);
    return {
      ...x,
      paid,
      open: Math.max(0, cents(x.value - paid)),
      unplanned: Math.max(0, cents(x.value - booked)),
    };
  });
  const closed = isClosed(status);
  // Mensalidade à parte não abate o total do contrato.
  const settled = cents(
    received -
      (deal?.extra ? sum(schedule.filter((x) => x.id !== 'entrada').map((x) => x.paid)) : 0),
  );
  const toCollect = closed ? sum(schedule.map((x) => x.open)) : 0;
  const due = data?.due || 0,
    overdue = data?.overdue || 0;
  const open = receipts.filter((r) => Number(r.fee) > Number(r.received)).length;
  const issues: string[] = [],
    risks: string[] = [];
  if (!deal) risks.push('Vincular contrato');
  if (status === 'Fechado' && !amount && !deal?.monthly) risks.push('Confirmar valor total');
  if (overdue) risks.push('Repasse vencido');
  if (closed && schedule.some((x) => x.open && x.date && x.date < today)) risks.push('Parcela vencida');
  if (closed && schedule.some((x) => x.open && !x.date)) risks.push('Definir data dos pagamentos');
  if (deal?.fee && deal.units && terms.mode === 'fixed' && !deal.pricing)
    risks.push('Conferir valor por unidade');
  if (amount && settled > amount && !(deal?.monthly && !deal.months)) risks.push('Recebido acima do total');
  if (deal?.date && deal.date < today && !['Concluído', 'Perdido'].includes(status))
    risks.push(closed ? 'Prazo ultrapassado' : 'Retorno atrasado');
  if (!units) issues.push('Confirmar quantidade');
  else if (units !== stock.size)
    issues.push(
      stock.size > units ? 'Estoque acima do total' : 'Atualizar ' + (units - stock.size) + ' unidades',
    );
  if (sold > receipts.length) issues.push(sold - receipts.length + ' venda(s) sem repasse registrado');
  if (op && deal?.units && Number(op.units) !== deal.units) issues.push('Conferir quantidade nas etapas');
  if (
    data &&
    amount &&
    data.potential &&
    ![amount, terms.balance].some((v) => Math.abs(round(data.potential!) - v) <= units * 0.01)
  )
    issues.push('Conferir preço por unidade');
  if (costs > received) issues.push('Caixa negativo');
  return {
    id,
    name: deal?.name || name,
    deal,
    op,
    stock,
    units,
    sold,
    reserved,
    available,
    status,
    received,
    costs,
    amount,
    terms,
    schedule,
    settled,
    closed,
    toCollect,
    due,
    overdue,
    receipts,
    open,
    issues,
    risks,
    spent: data?.spent || 0,
    earned: data?.earned || 0,
  };
}
export type Project = ReturnType<typeof summarize>;
export function finance(entries: Entry[], projects: Project[], today: string) {
  const movements = entries.filter((e) => e.type === 'financeiro');
  const actual = movements.filter((e) => e.status === 'Realizado' && e.date <= today);
  const planned = movements.filter(
    (e) => e.status === 'Previsto' || (e.status === 'Realizado' && e.date > today),
  );
  const receipts = projects.flatMap((p) => p.receipts);
  const income = sum([
    ...projects.map((p) => p.deal?.deposit || 0),
    ...actual.filter((e) => e.direction === 'Entrada').map((e) => e.value),
    ...receipts.filter((r) => r.paidDate <= today).map((r) => Number(r.received)),
  ]);
  const expenses = sum(actual.filter((e) => e.direction === 'Saída').map((e) => e.value));
  const active = projects.filter((p) => p.status === 'Fechado');
  const mrr = sum(active.map((p) => p.deal?.monthly || 0));
  const pipeline = projects.filter((p) => ['Prospecção', 'Proposta'].includes(p.status));
  const booked = projects.filter((p) => p.closed);
  let balance = round(income - expenses);
  const forecast = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(today + 'T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + i, 1);
    const month = date.toISOString().slice(0, 7);
    const fits = (d: string) => !!d && (d.startsWith(month) || (!i && d < today));
    const rows = planned.filter((e) => fits(e.date));
    const incoming = sum([
      ...rows.filter((e) => e.direction === 'Entrada').map((e) => e.value),
      ...receipts.map(
        (r) =>
          (fits(r.dueDate) ? Number(r.fee) - Number(r.received) : 0) +
          (r.paidDate > today && fits(r.paidDate) ? Number(r.received) : 0),
      ),
      ...booked.flatMap((p) => p.schedule.filter((x) => fits(x.date)).map((x) => x.unplanned)),
    ]);
    const outgoing = sum(rows.filter((e) => e.direction === 'Saída').map((e) => e.value));
    balance = round(balance + incoming - outgoing);
    return { month, incoming, outgoing, balance };
  });
  return {
    forecast,
    income,
    expenses,
    mrr,
    arr: round(12 * mrr),
    booked,
    pipeline,
    remaining: sum(booked
        .filter((p) => !(p.deal?.monthly && !p.deal.months))
        .map((p) => Math.max(0, p.amount - p.settled))),
    total: sum(booked.map((p) => p.amount)),
    due: sum(projects.map((p) => p.due)),
    overdue: sum(projects.map((p) => p.overdue)),
    toCollect: sum(booked.map((p) => p.toCollect)),
    low: sum(pipeline.map((p) => p.amount)),
    high: sum(pipeline.map((p) => p.terms.high || p.amount)),
  };
}
