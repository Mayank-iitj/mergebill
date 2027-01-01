import Link from 'next/link';

export const metadata = { title: 'Privacy', description: 'What MergeBill collects, what it never collects, how data is used, and your rights.' };

const SECTIONS: Array<{ title: string; paras: string[] }> = [
  {
    title: 'What we collect',
    paras: [
      'Account data: name, work email, organization name, and role for people who sign in. Billing identifiers from Stripe (customer ID, subscription ID, plan, invoice status) — never card numbers.',
      'Analysis data: commit metadata from connected repositories (SHA, author name and email, commit timestamps, message subject line, changed file paths and line counts, branch name, pull-request number and labels), the metrics computed from them, deterministic rule findings (path, line number, matched excerpt), attribution evidence, and repository configuration.',
      'Usage data: page views in the dashboard and API request logs (timestamp, endpoint, status code, workspace, truncated IP) for security and rate limiting.',
    ],
  },
  {
    title: 'What we never collect',
    paras: [
      'Source code. File contents and diffs are processed transiently to compute metrics and are not written to storage, logs, backups, or error trackers.',
      'Model inputs or outputs. MergeBill has no LLM, embedding, or ML provider integration, so no repository data is sent to an AI service.',
      'Third-party advertising or cross-site tracking identifiers. This site sets no analytics or marketing cookies.',
    ],
  },
  {
    title: 'How we use it',
    paras: [
      'To compute and display your reports, to attribute and rank changes, to operate authentication and billing, to investigate abuse and security incidents, and to contact you about your account or, with consent, about product changes.',
      'Aggregate, de-identified statistics (for example "median 30-day agent line rework across workspaces") may be published as benchmarks. No workspace name, repository name, author identity, or commit content is included.',
    ],
  },
  {
    title: 'Legal bases',
    paras: [
      'Performance of a contract (providing the service), legitimate interests (securing the service, improving the product), and consent (marketing email, optional public benchmarks). You can withdraw consent at any time.',
    ],
  },
  {
    title: 'Sharing',
    paras: [
      'Stripe (payments), our cloud hosting and database providers, and our email provider process data solely on our instructions. We do not sell personal data. We disclose data if compelled by valid legal process and will notify you unless prohibited.',
    ],
  },
  {
    title: 'Retention',
    paras: [
      'Workspace data is retained while the subscription is active and deleted within 30 days after termination. Billing records are retained for the period required by tax law. Security logs are retained for 90 days.',
    ],
  },
  {
    title: 'Your rights',
    paras: [
      'You can access, correct, export, or delete your personal data and workspace data, and object to processing based on legitimate interests. Email privacy@mergebill.dev and we respond within 30 days. The dashboard lets billing owners export reports as CSV and JSON at any time.',
    ],
  },
  {
    title: 'International transfers',
    paras: [
      'Data is processed in the region selected for your workspace (default US). Where data crosses borders, we rely on standard contractual clauses or an equivalent transfer mechanism.',
    ],
  },
  {
    title: 'Changes',
    paras: [
      'We will notify workspace owners by email at least 14 days before a material change to this policy takes effect. The date below reflects the current version.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(50% 70% at 15% 0%, color-mix(in srgb, var(--accent) 8%, transparent) 0%, transparent 70%)' }} />
        <div className="mx-auto max-w-3xl px-5 pb-12 pt-16 sm:px-8 sm:pt-20">
          <h1 className="display text-[38px] text-ink sm:text-[52px]">Privacy policy</h1>
          <p className="mt-4 text-sm text-muted">Effective January 1, 2027 · MergeBill, Inc. · privacy@mergebill.dev</p>
        </div>
      </section>
      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8">
        <div className="mb-9 rounded-xl border border-line bg-surface-2/50 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
          <strong className="font-semibold text-ink">Deployment note.</strong> This deployment has no user accounts and no database. It serves a read-only, clearly labelled synthetic demo workspace, and the only thing your browser stores is a light/dark theme preference. The policy below describes the hosted MergeBill service.
        </div>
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
          See also <Link href="/security" className="text-accent underline">Security</Link> for how code and data are handled in the product, and <Link href="/terms" className="text-accent underline">Terms of service</Link>.
        </div>
      </article>
    </div>
  );
}
