import {calculateBudget, newBudget, validateBudget} from './commercial-budget.ts';
import type {Budget} from './commercial-budget.ts';
import {calculateOperation, newOperation, validateOperation} from './lot-operation.ts';
import type {Operation} from './lot-operation.ts';

import {featuredProjects} from './showcase.ts';

export type RealProject = {slug: string; name: string; client: string; kind: string; stage: string; cover: string; url: string; leadKey: string; units: string};
const commercialDetails: Record<string, {client: string; leadKey: string; units: string}> = {
  'casa-bernardi-feliciano': {client: 'Bernardi e Feliciano Imóveis', leadKey: 'bernardi-feliciano', units: '2'},
  'residencial-club-veneto': {client: 'Bernardi e Feliciano Imóveis', leadKey: 'club-veneto', units: '1'},
};
export const realProjects: RealProject[] = featuredProjects.map(project => {
  const details = commercialDetails[project.slug];
  return {...project, url: '/visitar/' + project.slug, stage: 'No ar', client: details?.client ?? '', leadKey: details?.leadKey ?? '', units: details?.units ?? ''};
});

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
    clicks: (project.leadKey && (rows || leads)) || pageClicks > 0 ? pageClicks + Number(lead?.cliques || 0) : null,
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
