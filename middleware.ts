// Conta os acessos das entregas reais (/visitar/<slug>) sem mexer nas páginas.
// Roda na Vercel antes de a página ser servida, soma 1 no banco do Spatial em segundo plano
// e sempre deixa a página seguir, mesmo se a contagem falhar. Só conta em produção.
// A lista abaixo deve ser a mesma de shared/portal-projects.ts (há um teste que confere).
import {next} from '@vercel/functions';

export const config = {matcher: '/visitar/:slug'};
const SLUGS = new Set(['casa-bernardi-feliciano', 'residencial-club-veneto']);
// Robôs e prévias de link (WhatsApp, Facebook etc.) não são visitas de pessoas.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|monitor|curl|wget|python|scrapy|vercel/i;

export default function middleware(request: Request, context: {waitUntil: (promise: Promise<unknown>) => void}) {
  try {
    const url = process.env.VITE_SPATIAL_SUPABASE_URL, key = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
    const slug = new URL(request.url).pathname.split('/')[2] || '', h = request.headers;
    if (process.env.VERCEL_ENV === 'production' && url && key && request.method === 'GET' && SLUGS.has(slug)
      && (h.get('accept') || '').includes('text/html') && !BOT.test(h.get('user-agent') || 'bot')
      && !/prefetch|prerender|preview/i.test((h.get('purpose') || '') + (h.get('sec-purpose') || ''))) {
      context.waitUntil(fetch(url + '/rest/v1/rpc/spatial_delivery_hit', {
        method: 'POST', headers: {apikey: key, 'content-type': 'application/json'},
        body: JSON.stringify({p_slug: slug, p_kind: 'visit'}), signal: AbortSignal.timeout(3000),
      }).catch(() => {}));
    }
  } catch { /* a contagem nunca pode derrubar a página */ }
  return next();
}
