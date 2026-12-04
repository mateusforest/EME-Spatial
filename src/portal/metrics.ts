import {supabase} from './cloud';
import type {LeadRow, MetricRow} from '../../shared/portal-projects';

// Contador de cliques de WhatsApp que as páginas das entregas já usam (banco do EME Select).
// Endereço e chave pública são os mesmos que já estão nas páginas publicadas.
const LEADS_URL = 'https://vjoajqrwqdeujqaognac.supabase.co/rest/v1/rpc/spatial_lead_cliques';
const LEADS_KEY = 'sb_publishable_YAKkQdkU6Ek7aAq-XwHBpg_4J7qxc63';

// null = fonte indisponível (ainda não ligada ou sem conexão); o portal mostra isso em vez de zero.
export async function loadMetrics(): Promise<{rows: MetricRow[] | null; leads: LeadRow[] | null}> {
  const [rows, leads] = await Promise.all([
    (async () => {
      if (!supabase) return null;
      const {data, error} = await supabase.from('spatial_delivery_metrics').select('slug,day,visits,clicks').order('day', {ascending: false}).limit(5000);
      return error ? null : data as MetricRow[];
    })().catch(() => null),
    fetch(LEADS_URL, {method: 'POST', headers: {apikey: LEADS_KEY, 'content-type': 'application/json'}, body: '{}', signal: AbortSignal.timeout(6000)})
      .then(async r => { const data = await r.json(); return r.ok && Array.isArray(data) ? data as LeadRow[] : null; }).catch(() => null),
  ]);
  return {rows, leads};
}
