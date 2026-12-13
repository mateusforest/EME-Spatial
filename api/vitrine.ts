import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { featuredProjects } from '../shared/showcase.js';

const path = 'publication/v1.json';
const slugs = featuredProjects.map((p) => p.slug);
async function current() {
  const file = await get(path, { access: 'private', useCache: false });
  if (!file) return { hidden: [] as string[], etag: '' };
  if (file.statusCode !== 200) throw Error('unavailable');
  const hidden: unknown = await new Response(file.stream).json();
  if (!Array.isArray(hidden) || hidden.some((s) => typeof s !== 'string')) throw Error('invalid');
  return { hidden: hidden as string[], etag: file.blob.etag };
}
async function allowed(authorization: string | undefined) {
  const endpoint = process.env.VITE_SPATIAL_SUPABASE_URL,
    apikey = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (!authorization?.startsWith('Bearer ') || !endpoint || !apikey) return false;
  const res = await fetch(
    endpoint + '/rest/v1/spatial_portal_members?select=enabled&enabled=eq.true&limit=1',
    { headers: { apikey, authorization }, cache: 'no-store', signal: AbortSignal.timeout(6500) },
  );
  if (!res.ok) return false;
  const rows = await res.json();
  return Array.isArray(rows) && rows[0]?.enabled === true;
}
type Request = IncomingMessage & { body?: unknown };
export default async function handler(req: Request, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const reply = (status: number, data: object = {}) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  const send = (hidden: string[]) => reply(200, { visible: slugs.filter((s) => !hidden.includes(s)) });
  try {
    if (req.method === 'GET') return send((await current()).hidden);
    if (req.method !== 'POST') return reply(405);
    if (process.env.VERCEL_ENV !== 'production') return reply(403);
    if (!(await allowed(req.headers.authorization))) return reply(403);
    const { slug, visible } = (req.body || {}) as Record<string, unknown>;
    if (typeof slug !== 'string' || !slugs.includes(slug) || typeof visible !== 'boolean') return reply(400);
    const { hidden, etag } = await current();
    if (hidden.includes(slug) === !visible) return send(hidden);
    const next = visible ? hidden.filter((s) => s !== slug) : [...hidden, slug];
    await put(path, JSON.stringify(next), {
      access: 'private',
      addRandomSuffix: false,
      contentType: 'application/json',
      allowOverwrite: !!etag,
      ...(etag ? { ifMatch: etag } : {}),
    });
    return send(next);
  } catch (err) {
    return reply(err instanceof BlobPreconditionFailedError ? 409 : 503);
  }
}
