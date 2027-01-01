import Link from 'next/link';

export const metadata = { title: 'Terms of service', description: 'Terms governing use of MergeBill.' };

const SECTIONS: Array<{ title: string; paras: string[] }> = [
  {
    title: 'The service',
    paras: [
      'MergeBill provides deterministic analytics on git history: attribution of merged changes, line-survival and rework measurement, revert detection, code-structure findings, a Maintenance Risk Score, and an estimated maintenance bill. MergeBill, Inc. ("we") provides the hosted dashboard, the JSON API, and the open-source analysis engine and CLI under the licenses stated in the repository.',
    ],
  },
  {
    title: 'Accounts and workspaces',
    paras: [
      'You must provide accurate account information and keep credentials confidential. A workspace owner is responsible for the members they invite, the repositories they connect, and the plan they select. You must have authority to connect the repositories you add.',
    ],
  },
  {
    title: 'Acceptable use',
    paras: [
      'Do not use MergeBill to violate law, infringe rights, probe or disrupt the service, exceed documented rate limits, resell access without a written agreement, or attempt to derive source code of non-open components. We may suspend workspaces engaged in abuse or that pose a security risk, with notice where practicable.',
    ],
  },
  {
    title: 'Plans, trials, and billing',
    paras: [
      'Paid plans are billed in advance through Stripe on a monthly or annual basis and renew automatically until cancelled. The Team and Scale plans include a 14-day trial; cancelling before it ends avoids charges. Annual billing is discounted by two months. Fees are exclusive of tax. Downgrades apply at renewal; upgrades are prorated. Unpaid invoices may lead to suspension after notice.',
    ],
  },
  {
    title: 'Estimates, not guarantees',
    paras: [
      'The maintenance bill and Maintenance Risk Score are estimates derived from stated assumptions and formulas. They depend on the quality of git history, on attribution signals present in commits and branches, and on assumptions such as minutes per reworked line and loaded hourly cost. MergeBill is not a forecast of defects or delivery outcomes and is not financial, legal, or accounting advice. You are responsible for how you use the figures.',
    ],
  },
  {
    title: 'Customer data and confidentiality',
    paras: [
      'You retain ownership of the repository metadata you connect and the reports generated from it. You grant us a limited license to process that data solely to provide the service. We do not retain source code or diffs. We will not disclose your reports except to provide the service, with your instruction, or as required by law. We will not identify you publicly in benchmarks without written consent.',
    ],
  },
  {
    title: 'Intellectual property',
    paras: [
      'We own the service, its formulas as implemented in hosted code, documentation, and the MergeBill name and logo. Open-source packages are licensed under their stated licenses. Feedback you send may be used to improve the service without obligation.',
    ],
  },
  {
    title: 'Warranties and liability',
    paras: [
      'The service is provided "as is" without warranties of merchantability, fitness for a particular purpose, or non-infringement, to the extent permitted by law. Our aggregate liability for any claim arising from the service is limited to the greater of the fees you paid in the 12 months before the claim and US$100. Neither party is liable for indirect, incidental, special, or consequential damages.',
    ],
  },
  {
    title: 'Termination',
    paras: [
      'You may cancel at any time from the billing page; cancellation stops renewal and the workspace remains available until the end of the paid period. We may terminate for material breach after 15 days\' notice if uncured. Upon termination we delete workspace data within 30 days, except records we must keep by law.',
    ],
  },
  {
    title: 'Changes to these terms',
    paras: [
      'We will notify workspace owners by email at least 14 days before material changes take effect. Continued use after the effective date constitutes acceptance.',
    ],
  },
  {
    title: 'Governing law',
    paras: [
      'These terms are governed by the laws of the State of Delaware, excluding its conflict-of-laws rules, and the parties submit to the exclusive jurisdiction of its state and federal courts.',
    ],
  },
];

export default function TermsPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(50% 70% at 15% 0%, color-mix(in srgb, var(--accent) 8%, transparent) 0%, transparent 70%)' }} />
        <div className="mx-auto max-w-3xl px-5 pb-12 pt-16 sm:px-8 sm:pt-20">
          <h1 className="display text-[38px] text-ink sm:text-[52px]">Terms of service</h1>
          <p className="mt-4 text-sm text-muted">Effective January 1, 2027 · MergeBill, Inc. · legal@mergebill.dev</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <div className="space-y-9">
          {SECTIONS.map((s, i) => (
            <section key={s.title}>
              <h2 className="text-lg font-semibold tracking-tight text-ink">
                {i + 1}. {s.title}
              </h2>
              {s.paras.map((p, k) => (
                <p key={k} className="mt-2.5 text-[15px] leading-relaxed text-ink-2">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </div>
        <div className="mt-12 rounded-xl border border-line bg-surface-2/50 p-5 text-sm text-ink-2">
          See also <Link href="/privacy" className="text-accent underline">Privacy policy</Link> and <Link href="/security" className="text-accent underline">Security</Link>.
        </div>
      </article>
    </div>
  );
}
