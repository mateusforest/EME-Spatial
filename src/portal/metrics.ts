import {supabase} from './cloud';
import type {LeadRow, MetricRow} from '../../shared/portal-projects';

// null = fonte indisponível (tabela ainda não criada ou sem conexão); o portal mostra isso em vez de zero.
export async function loadMetrics(): Promise<{rows: MetricRow[] | null; leads: LeadRow[] | null}> {
  const db = supabase;
  if (!db) return {rows: null, leads: null};
  const [rows, leads] = await Promise.all([
    db.from('spatial_delivery_metrics').select('slug,day,visits,clicks').order('day', {ascending: false}).limit(5000),
    db.from('spatial_lead_rotacao').select('chave,cliques,atualizado').limit(200),
  ]).catch(() => [null, null]);
  return {rows: rows && !rows.error ? rows.data as MetricRow[] : null, leads: leads && !leads.error ? leads.data as LeadRow[] : null};
}
