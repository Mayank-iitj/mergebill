/**
 * Resolves the public origin of the current deployment.
 *
 * Order of preference:
 * 1. NEXT_PUBLIC_SITE_URL, when configured (recommended on AWS Amplify, so the
 *    value does not depend on proxy headers).
 * 2. X-Forwarded-Host / X-Forwarded-Proto, which Amplify Hosting sets on every
 *    request before it reaches the Next.js server.
 * 3. The Host header.
 * 4. The caller's fallback.
 */
export function siteOrigin(requestHeaders: Headers, fallback: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');

  const host = (requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host'))?.split(',')[0]?.trim();
  if (!host) return fallback.replace(/\/+$/, '');

  const forwardedProto = requestHeaders.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https';
  return `${proto}://${host}`;
}
