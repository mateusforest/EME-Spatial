import { cents, dealTerms, draftTerms, termsDraft, termsErrors } from './deal.ts';
import type { TermsDraft } from './deal.ts';
import { validDate } from './lot-operation.ts';

// Orçamento e proposta são o mesmo registro: o preço vale para os dois e para o contrato. A versão 1
// (commercial-budget.ts) é o estudo detalhado antigo, que continua legível.
export type QuoteItem = { id: string; name: string; detail: string; icon: string; included: boolean };
export type QuoteCost = { id: string; name: string; amount: string; monthly: boolean };
export type Condition = { id: string; title: string; text: string };
// Aparência e textos da folha. logo e cover: material enviado (mat-…), arquivo do site (/…) ou vazio.
export type Sheet = {
  short: string;
  logo: string;
  logoLight: boolean;
  cover: string;
  color: string;
  title: string;
  tag: string;
  unitLabel: string;
  deliverTitle: string;
  priceTitle: string;
  conditionsTitle: string;
  payment: string;
  nextTitle: string;
  nextText: string;
  contact: string;
};
export type Quote = {
  version: 2;
  name: string;
  client: string;
  project: string;
  date: string;
  intro: string;
  items: QuoteItem[];
  terms: TermsDraft;
  costs: QuoteCost[];
  costMonths: string;
  tax: string;
  conditions: Condition[];
  sheet: Sheet;
};
// {cliente} e {projeto} são trocados pelos nomes na hora de montar a folha.
export const fill = (text: string, q: Pick<Quote, 'name' | 'client' | 'sheet'>) =>
  text
    .replaceAll('{cliente}', q.sheet.short.trim() || q.client.trim() || 'cliente')
    .replaceAll('{projeto}', q.name.trim() || 'projeto');
export const catalog: QuoteItem[] = [
  { id: 'visita', icon: 'visita', name: 'Visita 3D livre', detail: 'Por um único link, o visitante vê a fachada e explora as áreas de lazer e o apartamento decorado.', included: true },
  { id: 'sofia', icon: 'sofia', name: 'Sofia, guia virtual', detail: 'A Sofia conduz a visita e responde a perguntas sobre plantas e acabamentos com base nas informações aprovadas pela {cliente}.', included: true },
  { id: 'imagens', icon: 'imagens', name: 'Imagens realistas', detail: 'Seis imagens em alta resolução da fachada e dos ambientes internos para anúncios e redes sociais.', included: true },
  { id: 'videos', icon: 'videos', name: 'Vídeos de lançamento', detail: 'Dois vídeos verticais de até 30 segundos cada para apresentar o {projeto} nas redes sociais.', included: true },
  { id: 'painel', icon: 'painel', name: 'Painel de unidades', detail: 'A equipe comercial consulta a disponibilidade das unidades e registra reservas e vendas.', included: true },
];
const lots: Record<string, string> = {
  visita: 'Por um único link, o visitante percorre as ruas, os lotes e as áreas de lazer.',
  sofia: 'A Sofia conduz a visita e responde a perguntas sobre os lotes e o empreendimento com base nas informações aprovadas pela {cliente}.',
  imagens: 'Seis imagens em alta resolução do loteamento e das áreas de lazer para anúncios e redes sociais.',
};
// Troca só os textos que ninguém editou: loteamento não tem fachada nem apartamento decorado.
export const itemsFor = (items: QuoteItem[], land: boolean) =>
  items.map((i) => {
    const base = catalog.find((c) => c.id === i.id)?.detail;
    return lots[i.id] && (i.detail === base || i.detail === lots[i.id]) ? { ...i, detail: land ? lots[i.id] : base! } : i;
  });
export const defaultConditions: Condition[] = [
  { id: 'materiais', title: 'Materiais do cliente', text: 'A {cliente} fornece plantas, memorial descritivo, identidade visual e relação atualizada das unidades disponíveis.' },
  { id: 'cronograma', title: 'Cronograma', text: 'A Spatial e a {cliente} definem o cronograma após a análise dos materiais e antes da assinatura do contrato.' },
  { id: 'ajustes', title: 'Ajustes e suporte', text: 'As partes definem em contrato as rodadas de ajustes e o período de hospedagem e suporte.' },
  { id: 'escopo', title: 'Fora do escopo', text: 'Qualquer serviço adicional depende de orçamento e aprovação prévia da {cliente}.' },
];
export const defaultSheet: Sheet = {
  short: '',
  logo: '',
  logoLight: false,
  cover: '',
  color: '#06382c',
  title: 'Proposta comercial',
  tag: 'Empreendimento',
  unitLabel: 'unidades disponíveis',
  deliverTitle: 'O que vamos entregar',
  priceTitle: 'Investimento',
  conditionsTitle: 'Condições do projeto',
  payment: '',
  nextTitle: 'Como avançar',
  nextText: 'Com a aprovação do escopo e dos valores, agendamos uma reunião para revisar os materiais do {projeto} e formalizar o cronograma e as condições de pagamento.',
  contact: 'WhatsApp (54) 99990-2688',
};
export function newQuote(patch: Partial<Quote> = {}): Quote {
  return {
    version: 2,
    name: '',
    client: '',
    project: '',
    date: '',
    intro: 'O comprador pode conhecer o {projeto} em 3D pelo celular ou computador, no próprio ritmo ou com a Sofia. Ao fim da visita, pode falar diretamente com a equipe comercial da {cliente}.',
    items: structuredClone(catalog),
    terms: termsDraft(),
    costs: [
      { id: 'producao', name: 'Produção 3D', amount: '', monthly: false },
      { id: 'midia', name: 'Imagens e vídeos', amount: '', monthly: false },
      { id: 'hospedagem', name: 'Hospedagem e suporte', amount: '', monthly: true },
    ],
    costMonths: '12',
    tax: '',
    conditions: structuredClone(defaultConditions),
    sheet: { ...defaultSheet },
    ...patch,
  };
}
// Texto do pagamento quando ninguém escreveu outro: acompanha a entrada, a mensalidade e o saldo.
export function paymentText(q: Quote) {
  const t = quoteResult(q).terms;
  const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  return [
    t.entry ? 'A entrada já integra o valor total.' : '',
    t.monthly && t.months
      ? `${t.months} mensalidades de ${brl(t.monthly)}, ${t.included ? 'descontadas do valor total' : 'cobradas além do valor total'}.`
      : '',
    t.balance && t.units
      ? 'Propomos quitar o saldo com um repasse por unidade vendida, com vencimentos definidos em contrato.'
      : t.balance
        ? 'Os vencimentos do saldo são definidos em contrato.'
        : '',
  ]
    .filter(Boolean)
    .join(' ');
}
export const isQuote = (x: unknown): x is Quote => (x as Quote)?.version === 2;
export function validateQuote(x: unknown): Quote {
  const q = x as Quote;
  const text = (s: unknown, max: number) => typeof s === 'string' && s.length <= max;
  const number = (s: unknown, max: number) =>
    text(s, 30) && (s === '' || (Number(s) >= 0 && Number(s) <= max));
  const unique = (rows: { id: string }[]) => new Set(rows.map((r) => r.id)).size === rows.length;
  if (
    q?.version !== 2 ||
    !text(q.name, 160) ||
    !text(q.client, 160) ||
    !/^[-\w]{0,100}$/.test(q.project) ||
    !validDate(q.date) ||
    !text(q.intro, 1500)
  )
    throw Error('Confira os dados do projeto no orçamento.');
  const s = q.sheet;
  const asset = (v: unknown) => text(v, 240) && /^(|mat-[a-f0-9-]{36}|\/(?!\/)[\w./-]+)$/.test(v as string);
  if (
    !s ||
    !asset(s.logo) ||
    !asset(s.cover) ||
    typeof s.logoLight !== 'boolean' ||
    !/^#[0-9a-f]{6}$/i.test(s.color) ||
    !text(s.payment, 1500) ||
    !text(s.nextText, 1500) ||
    !(['short', 'title', 'tag', 'unitLabel', 'deliverTitle', 'priceTitle', 'conditionsTitle', 'nextTitle', 'contact'] as const).every((k) => text(s[k], 160))
  )
    throw Error('Confira os textos e as imagens da proposta.');
  if (
    !Array.isArray(q.conditions) ||
    q.conditions.length > 20 ||
    !unique(q.conditions) ||
    q.conditions.some((c) => !text(c.id, 100) || !text(c.title, 160) || !text(c.text, 1500))
  )
    throw Error('Confira as condições da proposta.');
  if (
    !Array.isArray(q.items) ||
    q.items.length > 40 ||
    !unique(q.items) ||
    q.items.some(
      (i) =>
        !text(i.id, 100) || !text(i.name, 160) || !text(i.detail, 600) || !text(i.icon, 40) || typeof i.included !== 'boolean',
    )
  )
    throw Error('Confira os itens da entrega.');
  if (
    !Array.isArray(q.costs) ||
    q.costs.length > 40 ||
    !unique(q.costs) ||
    q.costs.some((c) => !text(c.id, 100) || !text(c.name, 160) || !number(c.amount, 1e9) || typeof c.monthly !== 'boolean') ||
    !number(q.tax, 100) ||
    !number(q.costMonths, 120)
  )
    throw Error('Confira os custos do orçamento.');
  const t = q.terms;
  if (
    !t ||
    !['unit', 'fixed'].includes(t.pricing) ||
    !['pct', 'value'].includes(t.entryMode) ||
    typeof t.extra !== 'boolean' ||
    !validDate(t.start) ||
    !(['units', 'fee', 'value', 'high', 'entry', 'monthly', 'months'] as const).every((k) => text(t[k], 30))
  )
    throw Error('Confira o preço do orçamento.');
  const problem = Object.values(termsErrors(t))[0];
  if (problem) throw Error(problem);
  return q;
}
export function quoteResult(q: Quote) {
  const terms = dealTerms(draftTerms(q.terms));
  const months = Number(q.costMonths) || 0;
  const revenue = cents(terms.total + (terms.included ? 0 : terms.monthlyTotal));
  const tax = cents((revenue * Number(q.tax || 0)) / 100);
  const production = cents(
    q.costs.reduce((n, c) => n + Number(c.amount || 0) * (c.monthly ? months : 1), 0),
  );
  const informed = q.costs.some((c) => c.amount !== '');
  const profit = cents(revenue - tax - production);
  return { terms, revenue, tax, production, informed, profit, margin: revenue ? profit / revenue : null };
}
// Resumo de um orçamento antigo para continuar no formato novo. O original não é alterado.
export function quoteFromStudy(
  b: {
    name: string;
    units: string;
    scope: string;
    include3d: boolean;
    media: Record<string, { quantity: string }>;
    costs: { id: string; name: string; amount: string; monthly: boolean }[];
    commercial: { mode: string; price: string; lotValue: string; tax: string };
  },
  project = '',
  client = '',
): Quote {
  const c = b.commercial;
  const fee =
    c.mode === 'lot' ? c.price : c.mode === 'percent' ? String(cents((Number(c.price) * Number(c.lotValue)) / 100) || '') : '';
  const count = (id: string) => b.media[id]?.quantity || '';
  const base = newQuote();
  return newQuote({
    name: b.name.slice(0, 160),
    client,
    project,
    items: base.items.map((i) => {
      const films = Number(count('films')) + Number(count('shorts'));
      if (i.id === 'visita') return { ...i, included: b.include3d };
      if (i.id === 'imagens')
        return { ...i, included: Number(count('images')) > 0, detail: i.detail.replace('Seis imagens', 'Imagens (' + count('images') + ')') };
      if (i.id === 'videos')
        return { ...i, included: films > 0, detail: i.detail.replace('Dois vídeos verticais', 'Vídeos (' + films + ')') };
      return { ...i, included: i.id !== 'sofia' };
    }),
    terms: {
      ...termsDraft(),
      units: b.units,
      pricing: c.mode === 'fixed' ? 'fixed' : 'unit',
      fee,
      value: c.mode === 'fixed' ? c.price : '',
    },
    costs: b.costs.slice(0, 40).map((x) => ({ id: x.id, name: x.name.slice(0, 160), amount: x.amount, monthly: x.monthly })),
    tax: c.tax,
  });
}
