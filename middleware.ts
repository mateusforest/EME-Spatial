// Conta os acessos das entregas reais (/visitar/<slug>) sem mexer nas páginas.
// Roda na Vercel antes de a página ser servida, soma 1 no banco do Spatial em segundo plano
// e sempre deixa a página seguir, mesmo se a contagem falhar. Só conta em produção.
// A lista abaixo deve ser a mesma de shared/portal-projects.ts (há um teste que confere).
import {next} from '@vercel/functions';

export const config = {matcher: ['/visitar/:slug','/visita-terreno/:path*','/visita-modelos/:path*','/sessao-visita','/acesso-por-email']};
const SLUGS = new Set(['casa-bernardi-feliciano', 'residencial-club-veneto']);
// Robôs e prévias de link (WhatsApp, Facebook etc.) não são visitas de pessoas.
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|monitor|curl|wget|python|scrapy|vercel/i;

export default function middleware(request: Request, context: {waitUntil: (promise: Promise<unknown>) => void}) {
  const path = new URL(request.url).pathname;
  if (path === '/acesso-por-email') return sendPersonalLink(request);
  if (path === '/sessao-visita' || !path.startsWith('/visitar/')) return visitAccess(request);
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

const cookieName = '__Host-spatial-visit';
const privateHeaders = {'Cache-Control':'private, no-store', 'Vercel-CDN-Cache-Control':'no-store', Vary:'Cookie'};
async function visitAccess(request: Request) {
  const url = new URL(request.url);
  const exchange = url.pathname === '/sessao-visita';
  const reply = (status: number, extra = {}) => new Response(null, {status, headers:{...privateHeaders,...extra}});
  const cookie = (token: string, age: number) => cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age='+age;
  if (exchange && request.headers.get('origin') !== url.origin) return reply(403);
  if (exchange && request.method === 'DELETE') return reply(204, {'Set-Cookie':cookie('',0)});
  if (exchange && request.method !== 'POST') return reply(405);
  const token = exchange ? request.headers.get('authorization')?.match(/^Bearer ([\w.-]+)$/)?.[1]
    : request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  let valid = false;
  if (token) {
    const endpoint = process.env.VITE_SPATIAL_SUPABASE_URL, key = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
    if (!endpoint || !key) return reply(503);
    try {
      const response = await fetch(endpoint+'/auth/v1/user', {headers:{apikey:key,Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(7000)});
      if (response.status>=500 || response.status===429) return reply(503);
      if (response.ok) {
        const user = await response.json();
        valid = Boolean(user.id && user.email && !user.is_anonymous);
      }
    } catch {return reply(503);}
  }
  if (!valid) {
    const document = /^\/visita-terreno(?:\/(?:index\.html)?)?$/.test(url.pathname);
    return document ? reply(303,{Location:'/conta-visita/'}) : reply(401);
  }
  if (exchange) return reply(204,{'Set-Cookie':cookie(token!,3600)});
  return next({headers:privateHeaders});
}

async function sendPersonalLink(request: Request) {
  const respond = (status:number) => new Response(null,{status,headers:privateHeaders});
  if (request.method !== 'POST') return respond(405);
  if (request.headers.get('origin') !== new URL(request.url).origin) return respond(403);
  let email:string;
  try {
    const input = await request.json();
    if (typeof input.email !== 'string' || input.email.length > 254) return respond(400);
    email = input.email.trim().toLowerCase();
  } catch { return respond(400); }
  const hash = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email));
  const digest = Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  if (digest !== 'ce81d487aa319cc8e0df79cfb00e1e6f7a480a1adb060b309cb803a1b5d4cde7') return respond(202);
  const endpoint=process.env.VITE_SPATIAL_SUPABASE_URL, key=process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (!endpoint || !key) return respond(503);
  try {
    const redirect=encodeURIComponent('https://www.emespatial.com/conta-visita/');
    const result=await fetch(endpoint+'/auth/v1/otp?redirect_to='+redirect,{
      method:'POST',headers:{apikey:key,'Content-Type':'application/json'},
      body:JSON.stringify({email,create_user:true}),signal:AbortSignal.timeout(12000)
    });
    return respond(result.ok ? 202 : result.status===429 ? 429 : 503);
  } catch { return respond(503); }
}
