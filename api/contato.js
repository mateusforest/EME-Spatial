// Clique de WhatsApp numa página ligada ao portal da construtora: devolve o número da vez
// entre os contatos ativos que a construtora cadastrou (função spatial_proximo_contato).
// POST /api/contato {slug}. Resposta {whatsapp} ou {whatsapp: null}; em qualquer falha a página usa o número fixo dela.
export const config = {runtime: 'edge'};

const json = (body, status = 200) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json', 'cache-control': 'no-store'}});

export default async function handler(request) {
  if (request.method !== 'POST') return json({error: 'metodo'}, 405);
  const url = process.env.VITE_SPATIAL_SUPABASE_URL, key = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.VERCEL_ENV !== 'production' || !url || !key) return json({error: 'indisponivel'}, 503);
  let body;
  try { body = await request.json(); } catch { return json({error: 'pedido'}, 400); }
  const slug = body?.slug;
  if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60) return json({error: 'pedido'}, 400);
  try {
    // O clique também entra na contagem diária da página (visitas e cliques do portal).
    const clique = fetch(url + '/rest/v1/rpc/spatial_delivery_hit', {method: 'POST', headers: {apikey: key, 'content-type': 'application/json'}, body: JSON.stringify({p_slug: slug, p_kind: 'click'}), signal: AbortSignal.timeout(1200)}).catch(() => {});
    const r = await fetch(url + '/rest/v1/rpc/spatial_proximo_contato', {
      method: 'POST', headers: {apikey: key, 'content-type': 'application/json'},
      body: JSON.stringify({p_slug: slug}), signal: AbortSignal.timeout(1200),
    });
    const numero = await r.json();
    await clique;
    if (!r.ok) return json({error: 'banco'}, 502);
    return json({whatsapp: typeof numero === 'string' && /^55\d{10,11}$/.test(numero) ? numero : null});
  } catch { return json({error: 'banco'}, 502); }
}
