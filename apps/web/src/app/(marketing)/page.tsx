import Link from 'next/link';
import {
  ArrowRight,
  Bot,
  Check,
  Fingerprint,
  GitMerge,
  RotateCcw,
  Gauge,
  FileWarning,
  Terminal,
  ShieldCheck,
  Lock,
  Clock,
  BarChart3,
  Minus,
} from 'lucide-react';
import { SurvivalChart } from '@/components/charts';
import { Sparkline } from '@/components/Sparkline';
import { orgInsights, orgMonthlySeries, orgSummary, orgUnits, survivalSeries } from '@/lib/agg';
import { demo, methodology, repos } from '@/lib/data';
import { money, pct, num } from '@/lib/format';

export default function LandingPage() {
  const s = orgSummary();
  const surv = survivalSeries(orgUnits());
  const monthly = orgMonthlySeries();
  const insights = orgInsights();
  const billSeries = monthly.map((m) => m.agentBillMid + m.humanBillMid);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.55]"
          style={{
            background:
              'radial-gradient(60% 50% at 20% 0%, var(--accent-soft) 0%, transparent 70%), radial-gradient(40% 40% at 95% 10%, var(--surface-2) 0%, transparent 70%)',
          }}
        />
        <div className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pb-24 lg:pt-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-2">
              <span className="h-1.5 w-1.5 rounded-full bg-good" />
              Deterministic analytics for AI-written code · No LLMs
            </p>
            <h1 className="mt-5 text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[56px]">
              The maintenance bill for AI-written code.
            </h1>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed text-ink-2">
              AI agents now author a growing share of your commits. MergeBill reads your git history and shows what that code really costs: which lines survived, which were reworked or reverted, and what that labor cost at your rates. Every number has a formula.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/dashboard"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-surface transition-opacity hover:opacity-90"
              >
                Open the live demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard/methodology"
                className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-5 text-sm font-semibold text-ink transition-colors hover:border-line-strong"
              >
                Read the methodology
              </Link>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-muted">
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-good" /> Rule-based attribution with evidence
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-good" /> Runs locally on any git repo
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-good" /> Source code never retained
              </li>
            </ul>
          </div>

          {/* Product preview card */}
          <div className="card relative overflow-hidden p-5 shadow-xl shadow-black/[0.04]">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] text-muted">{demo.org.name} · demo workspace · {repos.length} repositories</div>
                <div className="text-sm font-semibold tracking-tight text-ink">Maintenance overview</div>
              </div>
              <span className="rounded-full border border-warn/25 bg-warn-soft px-2 py-0.5 text-[10px] font-medium text-warn">Synthetic data</span>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-line bg-surface-2/50 p-3">
                <div className="kicker">Bill / mo</div>
                <div className="tnum mt-1 text-lg font-semibold tracking-tight text-ink">{money(s.bill?.mid ?? null)}</div>
                <Sparkline data={billSeries} width={64} height={18} className="mt-1" />
              </div>
              <div className="rounded-lg border border-line bg-surface-2/50 p-3">
                <div className="kicker">Agent rework</div>
                <div className="tnum mt-1 text-lg font-semibold tracking-tight text-ink">{pct(s.rework30.agent)}</div>
                <div className="mt-1.5 text-[10px] text-muted">vs {pct(s.rework30.human)} human</div>
              </div>
              <div className="rounded-lg border border-line bg-surface-2/50 p-3">
                <div className="kicker">MRS · agents</div>
                <div className="tnum mt-1 text-lg font-semibold tracking-tight text-ink">{num(s.mrs.agent, 1)}</div>
                <div className="mt-1.5 text-[10px] text-muted">vs {num(s.mrs.human, 1)} human</div>
              </div>
            </div>
            <div className="mt-4 rounded-lg border border-line p-3">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-medium text-ink-2">Line survival after merge</span>
                <span className="text-muted">% of added lines still in HEAD</span>
              </div>
              <SurvivalChart data={surv} height={150} />
            </div>
            <div className="mt-3 rounded-lg border border-line bg-surface-2/50 px-3 py-2.5 text-[11.5px] leading-relaxed text-ink-2">
              <span className="font-medium text-ink">What stands out: </span>
              {insights[0]?.title ?? 'Connect a repository to see your numbers.'}
            </div>
          </div>
        </div>
      </section>

      {/* Stat band */}
      <section className="border-b border-line bg-surface-2/40">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-10 sm:px-8 md:grid-cols-4">
          <div>
            <div className="tnum text-3xl font-semibold tracking-tight text-ink">{money(s.bill?.mid ?? null)}</div>
            <div className="mt-1 text-xs text-muted">monthly maintenance bill in the demo workspace ({s.repoCount} repos)</div>
          </div>
          <div>
            <div className="tnum text-3xl font-semibold tracking-tight text-ink">{s.units}</div>
            <div className="mt-1 text-xs text-muted">merged changes analyzed, {pct(s.units ? s.agentUnits / s.units : null, 0)} attributed to AI agents</div>
          </div>
          <div>
            <div className="tnum text-3xl font-semibold tracking-tight text-ink">{pct(s.rework30.agent)}</div>
            <div className="mt-1 text-xs text-muted">of agent-written lines are reworked within 30 days, vs {pct(s.rework30.human)} for humans</div>
          </div>
          <div>
            <div className="tnum text-3xl font-semibold tracking-tight text-ink">{repos.reduce((a, r) => a + r.agents.length, 0)}</div>
            <div className="mt-1 text-xs text-muted">agent identities detected through trailers, identities, signatures, and branch prefixes</div>
          </div>
        </div>
      </section>

      {/* Problem */}
      <section id="product" className="scroll-mt-20 border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="max-w-2xl">
            <div className="kicker mb-3">The gap</div>
            <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">AI wrote the code. Who pays for the cleanup?</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              Velocity metrics look great until you measure what happens to agent-written code after it merges. Industry studies disagree on how much survives and how much has to be rewritten — because almost nobody measures it from their own history, with a method they can defend.
            </p>
          </div>

          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: Clock,
                title: 'The bill nobody measures',
                body: 'Reworked lines are invisible in timesheets and sprint boards. MergeBill turns them into hours and dollars using your loaded rate and a minutes-per-line assumption you can change and re-run.',
              },
              {
                icon: Fingerprint,
                title: 'Attribution you can audit',
                body: 'No black-box guesswork. Merged changes are attributed by ordered deterministic rules — trailers, bot identities, generator signatures, branch prefixes, labels — and the evidence for every decision is stored on the record.',
              },
              {
                icon: BarChart3,
                title: 'Numbers your CFO accepts',
                body: 'Every figure expands into its inputs: survival counts from git blame, revert links from commit messages, anchored score components, and an explicit range around the dollar estimate.',
              },
            ].map((c) => (
              <div key={c.title} className="card p-6">
                <c.icon className="h-5 w-5 text-accent" />
                <h3 className="mt-4 text-[16px] font-semibold tracking-tight text-ink">{c.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-b border-line bg-surface-2/30">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="max-w-2xl">
            <div className="kicker mb-3">What you get</div>
            <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">A complete, explainable measurement layer</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              Six measurements, one engine, the same output in the dashboard, the CLI, and the JSON API.
            </p>
          </div>
          <div className="mt-12 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: GitMerge,
                title: 'Change-level history',
                body: 'Walks first-parent merges to reconstruct every change as a unit — commits, files, lines, branch, PR number, time to merge — including direct pushes and squash merges.',
              },
              {
                icon: Bot,
                title: 'Deterministic attribution',
                body: 'Classifies each change as agent or human with a confidence level and the list of rules that fired. Human edits inside an agent change are flagged, not hidden.',
              },
              {
                icon: BarChart3,
                title: 'Line survival at 5 horizons',
                body: 'Blames the snapshot at 7, 30, 90, 180, and 365 days after merge and counts how many added lines still exist. Rework is 1 − survival. A horizon appears only once it has matured.',
              },
              {
                icon: RotateCcw,
                title: 'Revert detection',
                body: 'Finds first-parent commits within 30 days that revert a change ("This reverts commit …") and links them back, so reverted lines are billed in full.',
              },
              {
                icon: Gauge,
                title: 'Maintenance Risk Score',
                body: 'A 0–100 score per change from four weighted components: stability 40%, correctness 25%, structure 20%, review load 15% — anchored to fixed thresholds, never to a model.',
              },
              {
                icon: FileWarning,
                title: 'Hygiene & structure findings',
                body: 'Pattern rules for debug statements, empty catches, suppressions, TODOs, and secret patterns; plus cyclomatic complexity and token-shingle duplication deltas.',
              },
            ].map((f) => (
              <div key={f.title}>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface">
                  <f.icon className="h-4 w-4 text-accent" />
                </div>
                <h3 className="mt-4 text-[15px] font-semibold tracking-tight text-ink">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:items-center">
          <div>
            <div className="kicker mb-3">How it works</div>
            <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Three steps. Minutes, not a migration.</h2>
            <ol className="mt-8 space-y-6">
              {[
                { n: '1', title: 'Point it at a repository', body: 'Run the CLI locally against any clone — no CI changes, no agents installed in your pipeline. The hosted service adds the GitHub App for scheduled refresh.' },
                { n: '2', title: 'The engine reconstructs history', body: 'It finds merged changes on the first-parent line, attributes each one, takes blame snapshots at the survival horizons, and scans the diff for pattern findings, complexity, and duplication.' },
                { n: '3', title: 'You get a bill and a risk report', body: 'A monthly maintenance bill with a range, a ranked risk score for every change, agent leaderboards, and a repository comparison — each number one click away from its inputs.' },
              ].map((step) => (
                <li key={step.n} className="flex gap-4">
                  <span className="tnum flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-surface">{step.n}</span>
                  <div>
                    <h3 className="text-[15px] font-semibold tracking-tight text-ink">{step.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-4">
            <div className="overflow-hidden rounded-xl border border-line bg-[#0e1014] text-[#e6e9ef] shadow-xl shadow-black/[0.06] dark:border-line-strong">
              <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2.5">
                <Terminal className="h-3.5 w-3.5 text-white/50" />
                <span className="font-mono text-[11px] text-white/50">terminal</span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed">
{`$ npx @mergebill/cli scan ./billing-api \\
    --months 12 --rate 85 --minutes 4

Repository   acme/billing-api        (12 months, 40 changes)
Attribution  17 agent · 23 human
Rework 30d   agent 26.4%  human 9.8%
Reverts      agent 6.3%   human 0.0%
MRS          agent 42.4   human 16.1

Maintenance bill   $119.35 / month  (range $89.51 – $179.03)
  from 17 agent changes · 3,140 lines added
`}
              </pre>
            </div>
            <div className="rounded-xl border border-line bg-surface p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Lock className="h-4 w-4 text-good" /> Your code stays where it is
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                The CLI runs entirely on your machine. In hosted mode the analyzer processes a clone and stores only metrics and commit metadata — never file contents, diffs, or source code. There is no model provider in the loop to send anything to.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Demo insights */}
      <section className="border-b border-line bg-surface-2/30">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <div className="kicker mb-3">See it on real output</div>
              <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">What the demo workspace shows</h2>
              <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
                Three synthetic repositories with twelve months of history were built with real git commits, then analyzed by the same engine that powers the CLI. Here is what it found — computed, not written by a model.
              </p>
            </div>
            <Link href="/dashboard" className="inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline">
              Explore the dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-10 grid gap-4 lg:grid-cols-3">
            {insights.slice(0, 3).map((ins) => (
              <div key={ins.title} className="card p-5">
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: ins.tone === 'warn' ? 'var(--warn)' : 'var(--accent)' }} />
                <h3 className="mt-3 text-[15px] font-semibold leading-snug tracking-tight text-ink">{ins.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{ins.detail}</p>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[11px] text-muted">
            Engine {methodology.engineVersion} · analyzed {new Date(demo.analyzedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })} · ${demo.org.hourlyRate}/h, {demo.org.minutesPerLine} min per reworked line.
          </p>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <div className="max-w-2xl">
            <div className="kicker mb-3">Pricing</div>
            <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Priced like a tool, not a headcount</h2>
            <p className="mt-4 text-[16px] leading-relaxed text-ink-2">
              Start free on one public repository. Upgrade when you need private repositories, longer history, and agent-level reporting. Annual billing gets two months free.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-4">
            {[
              { name: 'Free', price: '$0', per: 'forever', blurb: '1 public repository · 90-day history · local CLI and hosted report.', cta: 'Start free', href: '/dashboard' },
              { name: 'Team', price: '$99', per: 'per month', blurb: '5 private repositories · 12-month history · weekly refresh · every dashboard.', cta: 'Start 14-day trial', href: '/pricing' },
              { name: 'Scale', price: '$399', per: 'per month', blurb: '25 private repositories · 24-month history · daily refresh · agent leaderboards · API.', cta: 'See Scale', href: '/pricing', featured: true },
              { name: 'Enterprise', price: 'Custom', per: 'annual', blurb: 'Unlimited repositories · self-hosted runner · SSO · audit logs · custom horizons.', cta: 'Talk to us', href: '/pricing' },
            ].map((p) => (
              <div key={p.name} className={`card flex flex-col p-5 ${p.featured ? 'border-accent/40 ring-1 ring-accent/20' : ''}`}>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-ink">{p.name}</span>
                  {p.featured ? <span className="rounded border border-accent/25 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent">Most popular</span> : null}
                </div>
                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="tnum text-3xl font-semibold tracking-tight text-ink">{p.price}</span>
                  <span className="text-xs text-muted">{p.per}</span>
                </div>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{p.blurb}</p>
                <Link href={p.href} className="mt-4 inline-flex h-9 items-center justify-center rounded-lg border border-line bg-surface px-3 text-sm font-semibold text-ink hover:border-line-strong">
                  {p.cta}
                </Link>
              </div>
            ))}
          </div>
          <p className="mt-6 text-xs text-muted">
            <Link href="/pricing" className="text-accent underline">Full comparison and FAQ</Link> · 14-day trial on paid plans · cancel any time.
          </p>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-line bg-surface-2/30">
        <div className="mx-auto max-w-3xl px-5 py-20 sm:px-8">
          <div className="kicker mb-3">Questions</div>
          <h2 className="text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Asked before every pilot</h2>
          <div className="mt-8 divide-y divide-line rounded-xl border border-line bg-surface">
            {[
              {
                q: 'Is MergeBill an AI product?',
                a: 'No. There is no LLM, embedding, classifier, or generated copy anywhere in the product. Attribution is an ordered list of deterministic rules; scores are anchored formulas; the bill is arithmetic. The only intelligence involved is git blame.',
              },
              {
                q: 'How do you know a commit was written by an agent?',
                a: 'Signals recorded in git: commit trailers like Co-authored-by or Generated-by, bot author identities such as cursoragent@cursor.com, generator signature lines, merged-branch prefixes like cursor/ or copilot/, and labels from the GitHub integration. Every classification keeps the exact rules that fired, and when no signal exists the change is classified human at medium confidence and labelled absence-based.',
              },
              {
                q: 'What if developers use agents without any markers?',
                a: 'Those changes fall into the human bucket, so the reported agent bill is a lower bound — and the unattributed rate is shown next to the numbers so you know how much signal the repository carries. Label metadata (ai-generated, copilot, ...) is the next evidence rule when a GitHub integration supplies it.',
              },
              {
                q: 'Do you store our source code?',
                a: 'Never. The CLI runs on your machine. Hosted analysis processes a clone to compute metrics and stores only commit metadata, metric values, rule findings (file path, line number, matched excerpt), and the attribution evidence. File contents and diffs are discarded.',
              },
              {
                q: 'Why minutes per line?',
                a: 'Because rework effort scales with the lines that had to be rewritten or removed, and a per-line time constant is the simplest assumption a finance or engineering leader can argue with. The default is 4 minutes; the dashboard simulator lets you re-price at any rate and shows the range (0.75×–1.5×) around the mid estimate.',
              },
              {
                q: 'How is this different from DORA or code-quality tools?',
                a: 'DORA measures delivery throughput; static analyzers measure a snapshot of code quality. MergeBill measures the lifecycle of AI-written lines after merge — survival, rework, reverts — and converts that into money, attributed by author type. It complements both.',
              },
            ].map((item) => (
              <details key={item.q} className="group px-5 py-4 sm:px-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium text-ink [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="shrink-0 text-muted transition-transform group-open:rotate-45">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </span>
                </summary>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="card relative overflow-hidden px-6 py-12 text-center sm:px-12">
          <div
            className="pointer-events-none absolute inset-0 -z-10 opacity-70"
            style={{ background: 'radial-gradient(50% 80% at 50% 0%, var(--accent-soft) 0%, transparent 70%)' }}
          />
          <div className="mx-auto flex max-w-xl flex-col items-center">
            <ShieldCheck className="h-6 w-6 text-accent" />
            <h2 className="mt-4 text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-4xl">Put a number on it.</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-ink-2">
              Explore the live demo workspace, or run the CLI on a repository you already have checked out. No signup, no model provider, no code upload.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/dashboard" className="inline-flex h-11 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-surface hover:opacity-90">
                Open the live demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/docs" className="inline-flex h-11 items-center gap-2 rounded-lg border border-line bg-surface px-5 text-sm font-semibold text-ink hover:border-line-strong">
                <Terminal className="h-4 w-4" /> Install the CLI
              </Link>
            </div>
            <p className="mt-5 inline-flex items-center gap-1.5 text-[11px] text-muted">
              <Minus className="h-3 w-3" /> No LLMs · No embeddings · No generated text
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
