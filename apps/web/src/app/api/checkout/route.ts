import { siteOrigin } from '@/lib/site';

const PRICE_ENV: Record<string, string> = {
  team: 'STRIPE_PRICE_TEAM',
  scale: 'STRIPE_PRICE_SCALE',
};

export async function POST(req: Request) {
  let plan = '';
  try {
    const body = (await req.json()) as { plan?: string };
    plan = typeof body.plan === 'string' ? body.plan : '';
  } catch {
    return Response.json({ error: 'bad_request', message: 'Send JSON like {"plan":"team"}.' }, { status: 400 });
  }

  const priceEnv = PRICE_ENV[plan];
  if (!priceEnv) {
    return Response.json({ error: 'bad_request', message: 'Unknown plan. Use "team" or "scale".' }, { status: 400 });
  }

  const secret = process.env.STRIPE_SECRET_KEY;
  const price = process.env[priceEnv];
  if (!secret || !price) {
    return Response.json(
      {
        error: 'billing_not_configured',
        message: `Billing is not configured on this deployment. Set STRIPE_SECRET_KEY and ${priceEnv} to enable Stripe Checkout for the ${plan} plan.`,
      },
      { status: 503 },
    );
  }

  const site = siteOrigin(req.headers, new URL(req.url).origin);
  const form = new URLSearchParams();
  form.set('mode', 'subscription');
  form.set('line_items[0][price]', price);
  form.set('line_items[0][quantity]', '1');
  form.set('success_url', `${site}/dashboard/settings?checkout=success`);
  form.set('cancel_url', `${site}/pricing?checkout=cancelled`);
  form.set('allow_promotion_codes', 'true');
  form.set('billing_address_collection', 'auto');
  form.set('metadata[plan]', plan);
  form.set('subscription_data[metadata][plan]', plan);

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'Idempotency-Key': `mergebill-${plan}-${crypto.randomUUID()}`,
      },
      body: form,
      cache: 'no-store',
    });
    const data = (await res.json()) as { url?: string; error?: { message?: string } };
    if (!res.ok || !data.url) {
      console.error('stripe checkout error', res.status, data.error?.message);
      return Response.json({ error: 'stripe_error', message: 'Stripe rejected the checkout session. Check the price IDs and secret key.' }, { status: 502 });
    }
    return Response.json({ url: data.url });
  } catch (err) {
    console.error('stripe checkout network error', err);
    return Response.json({ error: 'network_error', message: 'Could not reach Stripe. Try again in a moment.' }, { status: 502 });
  }
}
