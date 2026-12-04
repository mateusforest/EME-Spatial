// Projetos reais do portal: cada um é uma entrega publicada em /visitar/<slug>.
// O orçamento e o acompanhamento de repasses de um projeto são os documentos salvos com o mesmo identificador (slug).
// Ao incluir um projeto aqui, inclua o slug também em middleware.ts (contagem de acessos).
import {calculateBudget, newBudget, validateBudget} from './commercial-budget.ts';
import type {Budget} from './commercial-budget.ts';
import {calculateOperation, newOperation, validateOperation} from './lot-operation.ts';
import type {Operation} from './lot-operation.ts';

export type RealProject = {slug: string; name: string; client: string; kind: string; stage: string; cover: string; url: string; leadKey: string; units: string};
export const realProjects: RealProject[] = [
  {slug: 'casa-bernardi-feliciano', name: 'Casa Bernardi & Feliciano', client: 'Bernardi e Feliciano Imóveis', kind: 'Duas casas de 35 m² · Vacaria', stage: 'No ar', cover: '/assets/bernardi-feliciano/oficial/compartilhar.jpg', url: '/visitar/casa-bernardi-feliciano', leadKey: 'bernardi-feliciano', units: '2'},
  {slug: 'residencial-club-veneto', name: 'Residencial Club Vêneto', client: 'Bernardi e Feliciano Imóveis', kind: 'Duas torres com clube de lazer', stage: 'Em criação', cover: '/assets/club-veneto/compartilhar.jpg', url: '/visitar/residencial-club-veneto', leadKey: 'club-veneto', units: '1'},
];

export type MetricRow = {slug: string; day: string; visits: number; clicks: number};
export type LeadRow = {chave: string; cliques: number; atualizado: string};

function daysBefore(today: string, days: number) {
  const date = new Date(today + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}
// rows === null: contagem de acessos indisponível. leads === null: contador de cliques indisponível.
export function summarizeMetrics(project: RealProject, rows: MetricRow[] | null, leads: LeadRow[] | null, today: string) {
  const mine = rows?.filter(r => r.slug === project.slug) || [];
  const week = daysBefore(today, 6);
  const sum = (list: MetricRow[]) => list.reduce((n, r) => n + Number(r.visits), 0);
  const lead = leads?.find(l => l.chave === project.leadKey);
  const pageClicks = mine.reduce((n, r) => n + Number(r.clicks), 0);
  return {
    visits: rows ? sum(mine) : null,
    visitsToday: sum(mine.filter(r => r.day === today)),
    visitsWeek: sum(mine.filter(r => r.day >= week && r.day <= today)),
    since: mine.length ? mine.map(r => r.day).sort()[0] : null,
    clicks: rows || leads ? pageClicks + Number(lead?.cliques || 0) : null,
    lastClick: lead?.atualizado || null,
  };
}
// budget/operation: conteúdo salvo do documento, ou null/undefined quando ainda não existe.
export function summarizeMoney(budget: unknown, operation: unknown, today: string) {
  let quoted: number | null = null, agreed: number | null = null, received: number | null = null, due: number | null = null;
  if (budget) try { const total = calculateBudget(validateBudget(budget)).maxRevenue; quoted = total > 0 ? total : null; } catch { quoted = null; }
  if (operation) try {
    const result = calculateOperation(validateOperation(operation), today);
    agreed = result.potential; received = result.received; due = result.due;
  } catch { received = null; }
  return {quoted, agreed, received, due, hasBudget: Boolean(budget), hasOperation: Boolean(operation)};
}
export function projectBudgetSeed(project: RealProject): Budget {
  const base = newBudget();
  return validateBudget({...base, name: project.name, units: project.units, scope: '', commercial: {...base.commercial, price: '', sold: project.units}});
}
export function projectOperationSeed(project: RealProject): Operation {
  return validateOperation({...newOperation(), name: project.name, units: project.units});
}
