import Link from 'next/link';
import { CodeBlock } from '@/components/CodeBlock';
import { Terminal, Braces, Github, CreditCard, Server, ShieldCheck, PlayCircle, GitPullRequest } from 'lucide-react';

export const metadata = {
  title: 'Documentation',
  description: 'MergeBill quickstart, CLI reference, JSON API, GitHub App setup, Stripe billing configuration, and architecture.',
};

const TOC = [
  { href: '#quickstart', label: 'Quickstart' },
  { href: '#cli', label: 'CLI reference' },
  { href: '#api', label: 'JSON API' },
  { href: '#github', label: 'GitHub App' },
  { href: '#billing', label: 'Billing setup' },
  { href: '#self-host', label: 'Self-hosting' },
  { href: '#limits', label: 'Limits & interpretation' },
];

export default function DocsPage() {
  return (
    <div>
      <section className="relative overflow-hidden border-b border-line">
        <div className="pointer-events-none absolute inset-0 -z-10" style={{ background: 'radial-gradient(50% 70% at 15% 0%, color-mix(in srgb, var(--accent) 10%, transparent) 0%, transparent 70%)' }} />
        <div className="mx-auto max-w-6xl px-5 pb-12 pt-16 sm:px-8 sm:pt-20">
          <h1 className="display max-w-3xl text-[38px] text-ink sm:text-[52px]">Run it on your repository in five minutes</h1>
          <p className="lead mt-5 max-w-2xl">
            MergeBill is an analysis engine with three surfaces: a CLI that runs anywhere git runs, a JSON API, and the hosted dashboard you can explore in the <Link href="/dashboard" className="text-accent underline">live demo</Link>. All three return the same numbers.
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[200px_1fr]">
        <aside className="hidden lg:block">
          <nav className="sticky top-24 space-y-1" aria-label="On this page">
            <div className="mb-2 px-2 text-[12px] font-semibold text-ink">On this page</div>
            {TOC.map((t) => (
              <a key={t.href} href={t.href} className="block rounded-lg px-2 py-1.5 text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-ink">
                {t.label}
              </a>
            ))}
          </nav>
        </aside>

        <div className="min-w-0 space-y-14">
          {/* Quickstart */}
          <section id="quickstart" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <PlayCircle className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Quickstart</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              Requirements: Node.js 20+, git, and a clone of the repository you want to analyze. The CLI is part of the MergeBill monorepo; build it once and run it against any repository.
            </p>
            <div className="mt-5 space-y-3">
              <CodeBlock title="shell — build from the MergeBill repository">{`git clone <your-fork>/mergebill && cd mergebill
npm install
npm run build

# analyze any repository on your machine
node packages/cli/dist/index.js scan ~/code/billing-api \\
  --months 12 --rate 85 --minutes 4

# or link the binary once
npm link -w @mergebill/cli
mergebill scan ~/code/billing-api --html report.html --out report.json`}</CodeBlock>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {[
                { t: 'Terminal report', d: 'Printed by default: attribution, rework, reverts, MRS, and the bill with its range.' },
                { t: 'JSON report', d: '--out file.json or --json. The complete RepoReport schema, including methodology.' },
                { t: 'HTML report', d: '--html file.html. A single self-contained file you can email or archive.' },
              ].map((c) => (
                <div key={c.t} className="card p-4">
                  <div className="text-sm font-semibold text-ink">{c.t}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{c.d}</p>
                </div>
              ))}
            </div>
          </section>

          {/* CLI */}
          <section id="cli" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <Terminal className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">CLI reference</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              <code className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[13px]">mergebill scan &lt;path&gt; [options]</code> analyzes one repository and exits. The path must be inside a git working tree; the first-parent history of HEAD is analyzed.
            </p>
            <div className="card mt-5 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-2 text-left">
                      <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Flag</th>
                      <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Default</th>
                      <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">What it does</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[
                      ['--months <n>', '12', 'Months of first-parent history to include. Changes merged before the window are ignored.'],
                      ['--max-units <n>', '400', 'Cap on merged changes to analyze, newest first.'],
                      ['--rate <usd>', '85', 'Loaded engineer hourly rate used in the maintenance bill.'],
                      ['--minutes <n>', '4', 'Minutes assumed to rework one line.'],
                      ['--out <file>', '—', 'Write the full JSON report to a file.'],
                      ['--html <file>', '—', 'Write a standalone HTML report to a file.'],
                      ['--json', 'off', 'Print the JSON report to stdout instead of the terminal report.'],
                      ['--fail-over <mrs>', '—', 'Exit with code 1 when the overall Maintenance Risk Score exceeds the threshold (useful in CI).'],
                      ['--no-color', 'off', 'Disable ANSI colors in the terminal report.'],
                      ['--quiet', 'off', 'Print only the headline bill.'],
                      ['--version', '—', 'Print the engine version.'],
                      ['--help', '—', 'Show usage.'],
                    ].map(([flag, def, desc]) => (
                      <tr key={flag}>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink">{flag}</td>
                        <td className="tnum px-4 py-2.5 text-xs text-muted">{def}</td>
                        <td className="px-4 py-2.5 text-[13px] text-ink-2">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="mt-4">
              <CodeBlock title="CI gate — fail a pipeline when the repository's risk score crosses 60">{`mergebill scan . --months 12 --json --out mergebill-report.json --fail-over 60`}</CodeBlock>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Exit code 0 means the score is at or below the threshold (or not yet matured); exit code 1 means it exceeded it or the scan failed. Attribution and metrics are deterministic, so this gate never flakes.
            </p>
          </section>

          {/* API */}
          <section id="api" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <Braces className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">JSON API</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              The hosted deployment exposes the analyzed workspace as JSON. Every response is the same object the engine emits, so a CLI report and an API response for the same repository state are identical.
            </p>
            <div className="card mt-5 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-2 text-left">
                      <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Endpoint</th>
                      <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Returns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[
                      ['GET /api/health', 'Status, engine version, analysis timestamp, whether an API key is required and whether billing is configured.'],
                      ['GET /api/repos', 'Workspace summary and one entry per repository with its full summary and agent rows.'],
                      ['GET /api/repos/{slug}', 'The complete RepoReport: units, survival points, monthly cohorts, agents, methodology. slug is the repository name after the slash, e.g. storefront-web.'],
                      ['GET /api/methodology', 'Weights, anchors, formulas, and attribution rule order, exported from the engine constant.'],
                      ['POST /api/checkout', 'Creates a Stripe Checkout session for {"plan":"team"} or {"plan":"scale"} and returns {url}.'],
                    ].map(([ep, desc]) => (
                      <tr key={ep}>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-ink">{ep}</td>
                        <td className="px-4 py-2.5 text-[13px] text-ink-2">{desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <CodeBlock title="shell">{`curl -s http://localhost:3000/api/repos/storefront-web | jq '.summary.bill, .summary.mrs'

# with an API key configured on the server
curl -s -H "X-API-Key: $MERGEBILL_API_KEY" \\
  https://app.mergebill.dev/api/repos/storefront-web`}</CodeBlock>
              <CodeBlock title="GET /api/repos/{slug} — abridged response shape">{`{
  "schemaVersion": 1,
  "engineVersion": "1.0.0",
  "repo": { "name": "acme/storefront-web", "defaultBranch": "main", "headSha": "…" },
  "config": { "hourlyRate": 85, "minutesPerLine": 4, "currency": "USD" },
  "summary": {
    "units": 48, "agentUnits": 26, "humanUnits": 22,
    "bill": { "low": 113.96, "mid": 151.94, "high": 227.91 },
    "mrs": { "overall": 33.2, "agent": 36.7, "human": 17.0 },
    "reworkRate30d": { "agent": 0.1418, "human": 0.0637 },
    "revertRate": { "agent": 0.0769, "human": 0.0 }
  },
  "units": [ { "sha": "…", "attribution": { "kind": "agent", "agent": "cursor",
    "confidence": "high", "evidence": [ { "rule": "author-email", "detail": "…" } ] },
    "survival": { "7d": 0.97, "30d": 0.9, "90d": 0.9, "180d": 0.9, "365d": null },
    "mrs": 42.1, "mrsComponents": { "stability": 12.6, "correctness": 0, "structure": 40, "review": 9.2 },
    "bill": { "low": 8.49, "mid": 11.32, "high": 16.98 } } ],
  "methodology": { "mrsWeights": { "stability": 0.4, "correctness": 0.25, "structure": 0.2, "review": 0.15 } }
}`}</CodeBlock>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Set <code className="font-mono">MERGEBILL_API_KEY</code> on the server to require the <code className="font-mono">X-API-Key</code> header on the report endpoints (<code className="font-mono">/api/repos</code>, <code className="font-mono">/api/repos/[slug]</code>, <code className="font-mono">/api/methodology</code>). <code className="font-mono">/api/health</code> stays open for uptime checks. Without the variable, the API serves the demo workspace read-only.
            </p>
          </section>

          {/* GitHub App */}
          <section id="github" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <Github className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">GitHub App</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              The hosted service is designed to connect private repositories through a GitHub App with read-only access to contents, metadata, and pull requests. The App is what lets a hosted workspace refresh analyses on a schedule (daily on Scale, weekly on Team) and supplies pull-request labels such as <code className="font-mono">ai-generated</code> and <code className="font-mono">copilot</code> as attribution evidence.
            </p>
            <div className="mt-4 rounded-lg border border-warn/25 bg-warn-soft px-3.5 py-3 text-[13px] leading-relaxed text-warn">
              <strong className="font-semibold">Not included in this build.</strong> This repository ships the analysis engine, the CLI, the dashboard, and the JSON API. There is no GitHub App registration, webhook receiver, or scheduled refresh in the codebase yet, and no <code className="font-mono">GITHUB_APP_*</code> variables are read. The live demo workspace is synthetic. To analyse a real private repository today, clone it and run the CLI on the clone — the GitHub label rule is already implemented in the engine and will use label metadata once an integration supplies it.
            </div>
            <p className="mt-4 text-[14px] leading-relaxed text-ink-2">
              Intended hosted flow, for reference: the App requests Contents, Metadata, and Pull requests as read-only and subscribes to <code className="font-mono">push</code> and <code className="font-mono">pull_request</code> events. Each push to the default branch would enqueue an incremental analysis on an ephemeral clone, which is deleted after metrics are extracted. Only metrics and commit metadata would be stored.
            </p>
          </section>

          {/* Billing setup */}
          <section id="billing" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Billing setup</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              Paid plans use Stripe Checkout in subscription mode. Create one recurring price per plan in Stripe, then set the environment variables below. The checkout endpoint creates the session server-side; no card data reaches MergeBill.
            </p>
            <div className="mt-4 space-y-3">
              <CodeBlock title=".env.local">{`STRIPE_SECRET_KEY=sk_live_...          # or sk_test_...
STRIPE_PRICE_TEAM=price_...           # $99/month recurring
STRIPE_PRICE_SCALE=price_...          # $399/month recurring
NEXT_PUBLIC_SITE_URL=https://app.mergebill.dev
MERGEBILL_API_KEY=...                 # optional: protects /api with X-API-Key`}</CodeBlock>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              With the keys set, the pricing page buttons create a Checkout session and redirect to Stripe; success returns to <code className="font-mono">/dashboard/settings?checkout=success</code> and cancellation to <code className="font-mono">/pricing?checkout=cancelled</code>. Without them, the endpoint returns HTTP 503 with an explicit message and the button displays it instead of pretending a purchase happened.
            </p>
          </section>

          {/* Self-hosting */}
          <section id="self-host" className="scroll-mt-24">
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-accent" />
              <h2 className="text-2xl font-semibold tracking-tight text-ink">Self-hosting & architecture</h2>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-ink-2">
              The repository is an npm-workspaces monorepo. The engine is a pure ESM TypeScript package with no runtime dependencies beyond git; the CLI is a thin wrapper around it; the web app is a Next.js App Router application.
            </p>
            <div className="mt-4">
              <CodeBlock title="repository layout">{`mergebill/
  packages/engine/    @mergebill/engine — git history → metrics (deterministic, zero ML)
    src/git.ts          git command wrappers (log, blame, show, rev-list)
    src/attribution.ts  ordered attribution rules + evidence
    src/survival.ts     blame snapshots at 7/30/90/180/365 days
    src/complexity.ts   cyclomatic complexity + token-shingle duplication
    src/hygiene.ts      weighted pattern rules on added lines
    src/score.ts        MRS components, anchors, bill arithmetic
    src/analysis.ts     orchestration into a RepoReport
  packages/cli/       @mergebill/cli — scan, terminal/JSON/HTML reports
  apps/web/           @mergebill/web — Next.js dashboard, marketing site, API
  scripts/gen-demo.mjs  builds the synthetic demo workspace with real git history`}</CodeBlock>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="card p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <ShieldCheck className="h-4 w-4 text-good" /> Deterministic pipeline
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  Every stage is a pure function of git output and configuration: git log → change units → blame snapshots → metrics → score → bill. Nothing samples, guesses, or calls a model.
                </p>
              </div>
              <div className="card p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <GitPullRequest className="h-4 w-4 text-accent" /> Change units
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">
                  A change is a first-parent commit: the merge commit for a merged PR (its second-parent commits are the change&apos;s commit set), or the commit itself for squash merges and direct pushes.
                </p>
              </div>
            </div>
            <div className="mt-4">
              <CodeBlock title="run the whole stack locally">{`npm install
npm run build                 # engine + CLI + web
npm run demo:data             # regenerate apps/web/src/data/demo.json (~20 s)
npm run web                   # http://localhost:3000
npm test                      # engine test suite`}</CodeBlock>
            </div>
          </section>

          {/* Limits */}
          <section id="limits" className="scroll-mt-24">
            <h2 className="text-2xl font-semibold tracking-tight text-ink">Limits & interpretation</h2>
            <div className="mt-4 space-y-3">
              {[
                { t: 'Attribution is a lower bound on agent code', d: 'Changes without trailers, bot identities, signatures, branch prefixes, or labels are classified human at medium confidence. The unattributed rate is shown so you can judge signal quality; enabling the GitHub App adds label evidence.' },
                { t: 'A horizon appears only once it has matured', d: 'A change merged 20 days ago has 7-day survival and nothing else. MRS and the bill require 30-day survival, so newer changes show "maturing" instead of a guess.' },
                { t: 'Blame keeps unchanged lines', d: 'When a function is edited, lines that survive unchanged still belong to the original commit, so rework counts only lines that were actually modified or removed.' },
                { t: 'The bill is labor already spent', d: 'It estimates the cost of reworking and reverting code that has already merged. It is not a forecast of future defects, and minutes-per-line is an assumption you can re-price in the simulator.' },
                { t: 'Merges only on the first-parent line', d: 'History is walked with --first-parent, so the analysis is stable on busy repositories and matches what "merged to main" means in practice. Merge commits authored by an integrator do not mark a change as human-touched.' },
              ].map((x) => (
                <div key={x.t} className="rounded-lg border border-line bg-surface-2/40 p-4">
                  <div className="text-sm font-semibold text-ink">{x.t}</div>
                  <p className="mt-1 text-[13px] leading-relaxed text-muted">{x.d}</p>
                </div>
              ))}
            </div>
            <p className="mt-6 text-sm text-ink-2">
              Full formulas and anchors live on the <Link href="/dashboard/methodology" className="text-accent underline">methodology page</Link>, exported from the same constant the engine ships.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
