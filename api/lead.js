// Clique de WhatsApp de uma entrega: soma 1 no contador do banco do Spatial e devolve de qual corretor é a vez.
// As páginas em /visitar chamam POST /api/lead {p_chave, p_total}; assim elas não carregam endereço nem chave de banco.
// Só conta em produção. Em qualquer falha responde com erro e a página usa o rodízio de reserva do próprio aparelho.
export const config = {runtime: 'edge'};

const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});

export default async function handler(request) {
  if (request.method !== 'POST') return json({error: 'metodo'}, 405);
  const url = process.env.VITE_SPATIAL_SUPABASE_URL, key = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.VERCEL_ENV !== 'production' || !url || !key) return json({error: 'indisponivel'}, 503);
  let body;
  try { body = await request.json(); } catch { return json({error: 'pedido'}, 400); }
  const chave = body?.p_chave, total = body?.p_total;
  if (typeof chave !== 'string' || !/^[a-z0-9-]{1,40}$/.test(chave) || !Number.isInteger(total) || total < 1 || total > 10) return json({error: 'pedido'}, 400);
  try {
    const r = await fetch(url + '/rest/v1/rpc/spatial_proximo_lead', {
      method: 'POST', headers: {apikey: key, 'content-type': 'application/json'},
      body: JSON.stringify({p_chave: chave, p_total: total}), signal: AbortSignal.timeout(1200),
    });
    const vez = await r.json();
    return r.ok && Number.isInteger(vez) ? json(vez) : json({error: 'banco'}, 502);
  } catch { return json({error: 'banco'}, 502); }
}
