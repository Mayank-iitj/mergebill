import { timingSafeEqual } from 'node:crypto';

/**
 * Returns a 401 Response when MERGEBILL_API_KEY is configured and the request
 * does not carry a matching X-API-Key header. Returns null when the request is
 * allowed (including when the deployment runs in open demo mode).
 */
export function requireApiKey(req: Request): Response | null {
  const expected = process.env.MERGEBILL_API_KEY;
  if (!expected) return null;
  const provided = req.headers.get('x-api-key') ?? '';
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (ok) return null;
  return Response.json(
    { error: 'unauthorized', message: 'Provide a valid X-API-Key header.' },
    { status: 401, headers: { 'WWW-Authenticate': 'ApiKey realm="mergebill"' } },
  );
}

export const jsonHeaders = {
  'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
};
