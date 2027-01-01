import Link from 'next/link';
import { Check, Minus } from 'lucide-react';
import { CheckoutButton } from '@/components/CheckoutButton';
import { money, num } from '@/lib/format';
import { orgSummary } from '@/lib/agg';

export const metadata = {
  title: 'Pricing',
  description: 'MergeBill pricing: Free for one public repository, Team $99/mo, Scale $399/mo, Enterprise custom. 14-day trial, annual billing gets two months free.',
};

const TIERS = [
  {
    name: 'Free',
    price: '$0',
    per: 'forever',
    blurb: 'For individual maintainers who want to see the number on one public repository.',
    features: ['1 public repository', '90-day history window', 'Core dashboard: bill, survival, MRS', 'CLI with JSON, HTML, and terminal reports', 'Community support'],
    cta: 'href' as const,
    href: '/dashboard',
    ctaLabel: 'Open the demo workspace',
  },
  {
    name: 'Team',
    price: '$99',
    per: 'per month',
    annual: '$990/year',
    blurb: 'For engineering teams putting a first number on their agent-written code.',
    features: ['5 private repositories', '12-month history window', 'Weekly automatic refresh', 'Full dashboard with change drill-downs', 'Attribution evidence sheet for every change', 'Repository comparison and agent leaderboard', 'CSV export of any table', 'Email support'],
    cta: 'checkout' as const,
    plan: 'team' as const,
    ctaLabel: 'Start 14-day trial',
  },
  {
    name: 'Scale',
    price: '$399',
    per: 'per month',
    annual: '$3,990/year',
    blurb: 'For platform teams measuring across many repositories and many agents.',
    features: ['25 private repositories', '24-month history window', 'Daily automatic refresh', 'Everything in Team', 'Agent profiles across repositories', 'JSON API with workspace keys', 'Assumptions simulator and custom rates', 'Priority support'],
    cta: 'checkout' as const,
    plan: 'scale' as const,
    ctaLabel: 'Start 14-day trial',
    featured: true,
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    per: 'annual billing',
    blurb: 'For organizations with self-hosting, identity, or procurement requirements.',
    features: ['Unlimited repositories', 'Self-hosted analysis runner', 'SSO / SAML and audit logs', 'Custom history windows and horizons', 'Negotiated rates and invoicing', 'Dedicated onboarding'],
    cta: 'mailto' as const,
    href: 'mailto:sales@mergebill.dev?subject=MergeBill%20Enterprise',
    ctaLabel: 'Talk to sales',
  },
];

const COMPARE: Array<{ label: string; free: string | boolean; team: string | boolean; scale: string | boolean; ent: string | boolean }> = [
  { label: 'Private repositories', free: false, team: '5', scale: '25', ent: 'Unlimited' },
  { label: 'History window', free: '90 days', team: '12 months', scale: '24 months', ent: 'Custom' },
  { label: 'Refresh cadence', free: 'On demand', team: 'Weekly', scale: 'Daily', ent: 'Custom' },
  { label: 'Survival horizons', free: '7d · 30d · 90d', team: 'All five (to 365d)', scale: 'All five (to 365d)', ent: 'All five (to 365d)' },
  { label: 'Attribution evidence sheet', free: true, team: true, scale: true, ent: true },
  { label: 'Maintenance Risk Score', free: true, team: true, scale: true, ent: true },
  { label: 'Agent leaderboard & profiles', free: 'Leaderboard only', team: true, scale: true, ent: true },
  { label: 'Repository comparison', free: false, team: true, scale: true, ent: true },
  { label: 'CSV export', free: false, team: true, scale: true, ent: true },
  { label: 'JSON API', free: false, team: false, scale: true, ent: true },
  { label: 'Assumptions simulator', free: true, team: true, scale: true, ent: true },
  { label: 'Self-hosted runner', free: false, team: false, scale: false, ent: true },
  { label: 'SSO / SAML & audit logs', free: false, team: false, scale: false, ent: true },
  { label: 'Support', free: 'Community', team: 'Email', scale: 'Priority', ent: 'Dedicated' },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true) return <Check className="mx-auto h-4 w-4 text-good" aria-label="Included" />;
  if (value === false) return <Minus className="mx-auto h-4 w-4 text-line-strong" aria-label="Not included" />;
  return <span className="text-xs text-ink-2">{value}</span>;
}

export default function PricingPage() {
  const s = orgSummary();
  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(50% 70% at 15% 0%, color-mix(in srgb, var(--accent) 10%, transparent) 0%, transparent 70%)' }} />
        <div className="mx-auto max-w-6xl px-5 pb-16 pt-16 sm:px-8 sm:pt-20">
          <div className="max-w-3xl">
            <h1 className="display text-[38px] text-ink sm:text-[52px]">Priced like a tool, not a headcount.</h1>
            <p className="lead mt-5">
              The demo workspace on this site costs <span className="tnum font-semibold text-ink">{money(s.bill?.mid ?? null)}/month</span> in measured rework and reverts at its stated assumptions — more than three times the Team plan, and close to Scale. If MergeBill does not find more than the subscription price in rework you did not know about, cancel.
            </p>
            <p className="mt-2 text-xs text-muted">All paid plans include a 14-day free trial. Annual billing gets two months free. Prices in USD, excluding tax.</p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {TIERS.map((t) => {
              const featured = 'featured' in t && t.featured;
              return (
                <div
                  key={t.name}
                  className={
                    featured
                      ? 'relative flex flex-col rounded-[14px] bg-ink p-6 text-surface'
                      : 'card card-hover flex flex-col p-6'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className={featured ? 'text-sm font-semibold text-surface' : 'text-sm font-semibold text-ink'}>{t.name}</span>
                    {featured ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-ink">Most popular</span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className={featured ? 'tnum text-[36px] font-semibold tracking-[-0.03em] text-surface' : 'tnum text-[36px] font-semibold tracking-[-0.03em] text-ink'}>{t.price}</span>
                    <span className={featured ? 'text-xs text-surface/60' : 'text-xs text-muted'}>{t.per}</span>
                  </div>
                  {'annual' in t && t.annual ? (
                    <div className={featured ? 'tnum mt-1 text-xs text-surface/60' : 'tnum mt-1 text-xs text-muted'}>or {t.annual}</div>
                  ) : (
                    <div className="mt-1 text-xs text-transparent">·</div>
                  )}
                  <p className={featured ? 'mt-3 text-sm leading-relaxed text-surface/70' : 'mt-3 text-sm leading-relaxed text-muted'}>{t.blurb}</p>
                  <ul className="mt-5 flex-1 space-y-2.5">
                    {t.features.map((f) => (
                      <li key={f} className={featured ? 'flex gap-2 text-[13px] leading-snug text-surface/85' : 'flex gap-2 text-[13px] leading-snug text-ink-2'}>
                        <Check className={featured ? 'mt-0.5 h-3.5 w-3.5 shrink-0 text-accent' : 'mt-0.5 h-3.5 w-3.5 shrink-0 text-good'} /> {f}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-6">
                    {t.cta === 'checkout' ? (
                      <CheckoutButton plan={t.plan} variant={featured ? 'primary' : 'secondary'}>
                        {t.ctaLabel}
                      </CheckoutButton>
                    ) : (
                      <Link href={t.href} className={featured ? 'btn btn-accent h-10 w-full px-4 text-[13px]' : 'btn btn-secondary h-10 w-full px-4 text-[13px] shadow-none hover:shadow-none'}>
                        {t.ctaLabel}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-surface-2/40">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <h2 className="display text-[30px] text-ink sm:text-[36px]">Compare plans</h2>
          <div className="card mt-6 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-2 text-left">
                    <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Feature</th>
                    <th className="px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Free</th>
                    <th className="px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Team · $99</th>
                    <th className="px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Scale · $399</th>
                    <th className="px-3 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-muted">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {COMPARE.map((row) => (
                    <tr key={row.label}>
                      <td className="px-5 py-2.5 font-medium text-ink-2">{row.label}</td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.free} /></td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.team} /></td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.scale} /></td>
                      <td className="px-3 py-2.5 text-center"><Cell value={row.ent} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
          <h2 className="text-2xl font-semibold tracking-tight text-ink">Billing questions</h2>
          <div className="mt-6 divide-y divide-line rounded-xl border border-line">
            {[
              { q: 'How does the 14-day trial work?', a: 'Paid plans start with a 14-day free trial. You enter payment details at checkout; if you cancel before day 14 you are not charged. The dashboard keeps working on the Free tier afterwards.' },
              { q: 'What counts as a repository?', a: 'Any git repository you analyse with the CLI, or connect to a hosted workspace. Forks of the same repository count separately; archived repositories can be disconnected at any time.' },
              { q: 'Can I change plans mid-cycle?', a: 'Yes. Upgrades are prorated immediately; downgrades take effect at the next renewal. Annual plans can be switched to monthly at renewal.' },
              { q: 'Do you offer discounts?', a: 'Open-source projects and early-stage startups can write to sales@mergebill.dev. Nonprofits and educational institutions receive 30% off annual plans.' },
              { q: 'What happens to my data if I cancel?', a: 'Every report is available as JSON from the API and as JSON or standalone HTML from the CLI, so you can keep your numbers before cancelling. Workspace data is deleted within 30 days of termination; billing records are kept as required by law.' },
              { q: 'How do I self-host instead?', a: 'The engine, CLI and web app are in one repository and run locally today. Every metric in the hosted product is reproducible by running the CLI against the same clone; the Enterprise plan adds a supported self-hosted runner.' },
            ].map((item) => (
              <details key={item.q} className="group px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="shrink-0 text-muted transition-transform group-open:rotate-45">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
          <p className="mt-6 rounded-lg border border-line bg-surface-2/60 px-3.5 py-3 text-xs leading-relaxed text-muted">
            <strong className="font-medium text-ink-2">Availability on this deployment.</strong> Plans describe the hosted MergeBill service. This deployment ships the analysis engine, CLI, dashboard and API over a clearly labelled demo workspace; GitHub App ingestion, user accounts, scheduled refresh, SSO and self-hosted runners are not enabled here. Checkout calls Stripe when <code className="font-mono">STRIPE_SECRET_KEY</code>, <code className="font-mono">STRIPE_PRICE_TEAM</code> and <code className="font-mono">STRIPE_PRICE_SCALE</code> are set, and otherwise the button says exactly what is missing. Configuration steps are in the <Link href="/docs#billing" className="text-accent underline">docs</Link>.
          </p>
          <p className="mt-6 text-xs text-muted">
            Checkout on this deployment runs through Stripe when <code className="font-mono">STRIPE_SECRET_KEY</code>, <code className="font-mono">STRIPE_PRICE_TEAM</code>, and <code className="font-mono">STRIPE_PRICE_SCALE</code> are set; otherwise the button says so explicitly. Configuration steps are in the <Link href="/docs#billing" className="text-accent underline">docs</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
