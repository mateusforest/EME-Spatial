// Conta única do contrato e do orçamento. Todas as telas leem o resultado daqui:
// total → entrada → mensalidades que fazem parte do total → saldo → saldo por unidade.
export type Terms = {
  units?: number;
  fee?: number; // valor por unidade, quando o preço parte da unidade
  value?: number; // valor total
  high?: number; // teto, só enquanto se negocia um valor total em faixa
  deposit?: number; // entrada já recebida e anotada no próprio contrato
  pricing?: 'unit' | 'fixed';
  entry?: number; // entrada combinada: percentual ou reais, conforme entryMode
  entryMode?: 'pct' | 'value';
  monthly?: number;
  months?: number;
  extra?: boolean; // mensalidade cobrada além do total
  start?: string; // data do primeiro pagamento
};
export const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

// Contratos antigos não dizem de onde vem o preço. Só viram "por unidade" quando a conta fecha.
export function pricingOf(t: Terms): 'unit' | 'fixed' {
  if (t.pricing) return t.pricing;
  if (!t.fee) return 'fixed';
  return !t.value || (t.units && Math.abs(cents(t.units * t.fee) - t.value) < 0.01) ? 'unit' : 'fixed';
}
export function dealTerms(t: Terms) {
  const mode = pricingOf(t),
    units = t.units || 0,
    monthly = t.monthly || 0,
    months = monthly ? t.months || 0 : 0;
  const total = mode === 'unit' ? cents(units * (t.fee || 0)) : cents(t.value || 0);
  const entry = t.entry
    ? t.entryMode === 'pct'
      ? cents((total * t.entry) / 100)
      : cents(t.entry)
    : cents(t.deposit || 0);
  const monthlyTotal = cents(monthly * months);
  const included = monthlyTotal > 0 && !t.extra;
  const raw = cents(total - entry - (included ? monthlyTotal : 0));
  const balance = Math.max(0, raw);
  return {
    mode,
    units,
    total,
    perUnit: mode === 'unit' ? t.fee || 0 : units ? cents(total / units) : 0,
    entry,
    entryPct: total ? cents((entry / total) * 100) : 0,
    monthly,
    months,
    monthlyTotal,
    included,
    balance,
    balancePerUnit: units ? cents(balance / units) : 0,
    over: raw < 0,
    high: mode === 'fixed' && t.high && t.high > total ? t.high : 0,
  };
}
export type DealTerms = ReturnType<typeof dealTerms>;

export function addMonths(date: string, n: number) {
  const [y, m, d] = date.split('-').map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}
export type Installment = { id: string; label: string; date: string; value: number };
// Entrada na data inicial; mensalidades a partir do mês seguinte (ou já na data, se não houver entrada).
export function installments(t: Terms): Installment[] {
  const x = dealTerms(t),
    start = t.start || '';
  const rows: Installment[] = x.entry > 0 ? [{ id: 'entrada', label: 'Entrada', date: start, value: x.entry }] : [];
  const offset = rows.length;
  for (let i = 0; i < x.months; i++)
    rows.push({
      id: 'mes-' + (i + 1),
      label: 'Mensalidade ' + (i + 1) + ' de ' + x.months,
      date: start && addMonths(start, i + offset),
      value: x.monthly,
    });
  return rows;
}

// Campos do formulário: texto, porque vazio e zero são respostas diferentes.
export type TermsDraft = {
  units: string;
  pricing: 'unit' | 'fixed';
  fee: string;
  value: string;
  high: string;
  entryMode: 'pct' | 'value';
  entry: string;
  monthly: string;
  months: string;
  extra: boolean;
  start: string;
};
const str = (n?: number) => (n ? String(n) : '');
export function termsDraft(t: Terms = {}): TermsDraft {
  const unit = t.fee ? 'unit' : t.pricing || (t.value ? 'fixed' : 'unit');
  return {
    units: str(t.units),
    pricing: unit,
    fee: str(t.fee),
    value: str(t.value),
    high: str(t.high),
    entryMode: t.entryMode || (t.entry || t.deposit ? 'value' : 'pct'),
    entry: str(t.entry || t.deposit),
    monthly: str(t.monthly),
    months: str(t.months),
    extra: !!t.extra || !!(t.monthly && !t.months),
    start: t.start || '',
  };
}
export function draftTerms(d: TermsDraft): Terms {
  const n = (s: string) => (Number.isFinite(Number(s)) ? Number(s) : 0);
  const unit = d.pricing === 'unit';
  const t: Terms = {
    units: n(d.units),
    pricing: d.pricing,
    fee: unit ? n(d.fee) : 0,
    value: unit ? 0 : n(d.value),
    high: unit ? 0 : n(d.high),
    entryMode: d.entryMode,
    entry: n(d.entry),
    monthly: n(d.monthly),
    months: n(d.monthly) ? n(d.months) : 0,
    extra: n(d.monthly) ? d.extra : false,
    start: d.start,
  };
  return { ...t, value: dealTerms(t).total };
}
export function termsErrors(d: TermsDraft): Record<string, string> {
  const e: Record<string, string> = {};
  const bad = (s: string, max: number) => s !== '' && !(Number(s) >= 0 && Number(s) <= max);
  if (bad(d.units, 10000) || !Number.isInteger(Number(d.units)))
    e.units = 'Informe um número inteiro de unidades, até 10.000.';
  for (const k of ['fee', 'value', 'high', 'monthly'] as const)
    if (bad(d[k], 1e9)) e[k] = 'Informe um valor em reais, como 800,00.';
  if (d.pricing === 'unit' && Number(d.fee) > 0 && !Number(d.units) && !e.units)
    e.units = 'Informe quantas unidades para calcular o total.';
  if (d.pricing === 'fixed' && Number(d.high) > 0 && Number(d.high) < Number(d.value))
    e.high = 'O teto precisa ser maior que o valor total.';
  if (bad(d.entry, d.entryMode === 'pct' ? 100 : 1e9))
    e.entry = d.entryMode === 'pct' ? 'Informe um percentual de 0 a 100.' : 'Informe um valor em reais.';
  if (Number(d.monthly) > 0 && !(Number.isInteger(Number(d.months)) && Number(d.months) >= 1 && Number(d.months) <= 120))
    e.months = 'Informe por quantos meses, de 1 a 120.';
  if (!Object.keys(e).length && dealTerms(draftTerms(d)).over)
    e[Number(d.monthly) > 0 ? 'monthly' : 'entry'] =
      'Entrada e mensalidades passam do valor total. Reduza uma delas ou cobre a mensalidade à parte.';
  return e;
}
