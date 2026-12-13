// Resumo de uma visita a uma página ligada ao portal da construtora (seções, imagens, cliques, tempo).
// A página manda {slug, itens} por sendBeacon; aqui só repassamos para spatial_pagina_registrar,
// que confere e soma no dia. Sem dados pessoais. Só grava em produção.
export const config = {runtime: 'edge'};

const resposta = status => new Response(null, {status, headers: {'cache-control': 'no-store'}});

export default async function handler(request) {
  if (request.method !== 'POST') return resposta(405);
  const url = process.env.VITE_SPATIAL_SUPABASE_URL, key = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (process.env.VERCEL_ENV !== 'production' || !url || !key) return resposta(204);
  const texto = await request.text();
  if (texto.length > 40000) return resposta(413);
  let body;
  try { body = JSON.parse(texto); } catch { return resposta(400); }
  const slug = body?.slug, itens = body?.itens;
  if (typeof slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 60 || !Array.isArray(itens) || itens.length > 80) return resposta(400);
  if (/bot|crawl|spider|headless|lighthouse/i.test(request.headers.get('user-agent') || 'bot')) return resposta(204);
  try {
    const r = await fetch(url + '/rest/v1/rpc/spatial_pagina_registrar', {
      method: 'POST', headers: {apikey: key, 'content-type': 'application/json'},
      body: JSON.stringify({p_slug: slug, p_itens: itens}), signal: AbortSignal.timeout(3000),
    });
    return resposta(r.ok ? 204 : 502);
  } catch { return resposta(502); }
}
