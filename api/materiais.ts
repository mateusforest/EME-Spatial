import type { IncomingMessage, ServerResponse } from 'node:http';
import { generateClientTokenFromReadWriteToken } from '@vercel/blob/client';
import { issueSignedToken, presignUrl } from '@vercel/blob';
import { maxSize, types } from '../shared/materials.js';

async function owner(authorization?: string) {
  const base = process.env.VITE_SPATIAL_SUPABASE_URL,
    apikey = process.env.VITE_SPATIAL_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !apikey || !authorization?.startsWith('Bearer ')) return null;
  const options = { headers: { authorization, apikey }, signal: AbortSignal.timeout(7000) };
  const [user, members] = await Promise.all([
    fetch(base + '/auth/v1/user', options),
    fetch(base + '/rest/v1/spatial_portal_members?select=enabled&enabled=eq.true&limit=1', options),
  ]);
  if (!user.ok || !members.ok) return null;
  const u = await user.json(),
    rows = await members.json();
  return rows[0]?.enabled === true && !u.is_anonymous && /^[a-f0-9-]{36}$/.test(u.id) ? u.id : null;
}
export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status: number, data: object = {}) => {
    res.statusCode = status;
    res.end(JSON.stringify(data));
  };
  if (req.method !== 'POST') return send(405);
  try {
    const uid = await owner(req.headers.authorization);
    if (!uid) return send(403);
    const { action, id, mime } = (req.body || {}) as Record<string, unknown>;
    if (typeof id !== 'string' || !/^mat-[a-f0-9-]{36}$/.test(id)) return send(400);
    const pathname = 'materials/' + uid + '/' + id;
    if (action === 'upload') {
      if (typeof mime !== 'string' || ![...Object.values(types), 'application/octet-stream'].includes(mime))
        return send(400);
      const token = await generateClientTokenFromReadWriteToken({
        pathname,
        maximumSizeInBytes: maxSize,
        allowedContentTypes: [mime],
        validUntil: Date.now() + 3600000,
        addRandomSuffix: false,
        allowOverwrite: false,
      });
      return send(200, { token, pathname });
    }
    if (action === 'read') {
      const scope = await issueSignedToken({
        pathname,
        operations: ['get'],
        validUntil: Date.now() + 900000,
      });
      const { presignedUrl } = await presignUrl(scope, { operation: 'get', access: 'private', pathname });
      return send(200, { url: presignedUrl });
    }
    return send(400);
  } catch {
    return send(503);
  }
}
