import { demo, repos } from '@/lib/data';

export async function GET() {
  return Response.json(
    {
      status: 'ok',
      engineVersion: demo.methodology.engineVersion,
      analyzedAt: demo.analyzedAt,
      workspace: { name: demo.org.name, plan: demo.org.plan, repos: repos.length },
      apiKeyRequired: Boolean(process.env.MERGEBILL_API_KEY),
      billingConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_TEAM && process.env.STRIPE_PRICE_SCALE),
      deterministic: true,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
