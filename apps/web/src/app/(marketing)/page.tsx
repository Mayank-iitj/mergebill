import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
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
  ReceiptText,
} from 'lucide-react';
import { SurvivalChart } from '@/components/charts';
import { findingsBreakdown, orgInsights, orgMonthlySeries, orgSummary, orgUnits, survivalSeries } from '@/lib/agg';
import { allUnits, demo, methodology, repos, repoShortName, ORG_MONTHLY_FACTOR } from '@/lib/data';
import { money, pct, num, monthLabel } from '@/lib/format';

const FEATURES = [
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
];

const FAQS = [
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
];

const PLANS = [
  { name: 'Free', price: '$0', per: 'forever', blurb: '1 public repository · 90-day history · local CLI and hosted report.', cta: 'Start free', href: '/dashboard' },
  { name: 'Team', price: '$99', per: 'per month', blurb: '5 private repositories · 12-month history · weekly refresh · every dashboard.', cta: 'Start 14-day trial', href: '/pricing' },
  { name: 'Scale', price: '$399', per: 'per month', blurb: '25 private repositories · 24-month history · daily refresh · agent leaderboards · API.', cta: 'See Scale', href: '/pricing', featured: true },
  { name: 'Enterprise', price: 'Custom', per: 'annual', blurb: 'Unlimited repositories · self-hosted runner · SSO · audit logs · custom horizons.', cta: 'Talk to us', href: '/pricing' },
];

export default function LandingPage() {
  const s = orgSummary();
  const surv = survivalSeries(orgUnits());
  const monthly = orgMonthlySeries();
  const insights = orgInsights();
  const billSeries = monthly.map((m) => m.agentBillMid + m.humanBillMid);
  const maxMonth = Math.max(...billSeries, 1);
  const firstMonth = monthly[0] ? monthLabel(monthly[0].period) : '';
  const lastMonth = monthly.length ? monthLabel(monthly[monthly.length - 1].period) : '';
  const agentMonthly = monthly.reduce((a, m) => a + m.agentBillMid, 0) * ORG_MONTHLY_FACTOR;
  const agentShare = s.bill && s.bill.mid > 0 ? agentMonthly / s.bill.mid : null;
  const totalAgents = repos.reduce((a, r) => a + r.agents.length, 0);
  const topChanges = allUnits()
    .filter((u) => u.unit.attribution.kind === 'agent' && u.unit.bill)
    .sort((a, b) => (b.unit.bill?.mid ?? 0) - (a.unit.bill?.mid ?? 0))
    .slice(0, 3);
  const findings = findingsBreakdown(orgUnits()).slice(0, 5);
  const analyzedOn = new Date(demo.analyzedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(55% 55% at 12% -5%, color-mix(in srgb, var(--accent) 13%, transparent) 0%, transparent 70%), radial-gradient(38% 45% at 92% 6%, color-mix(in srgb, var(--accent-2) 10%, transparent) 0%, transparent 70%), linear-gradient(to bottom, transparent 55%, var(--surface-2) 100%)',
          }}
        />
        <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:pb-28 lg:pt-24">
          <div>
            <h1 className="display reveal text-[36px] text-ink sm:text-[54px] lg:text-[56px]">
              The maintenance bill for <span className="whitespace-nowrap">AI-written</span> code.
            </h1>
            <p className="lead reveal mt-6 max-w-[54ch] text-[18px]" style={{ ['--reveal-delay' as string]: '80ms' }}>
              AI agents now author a growing share of your commits. MergeBill reads your git history and shows what that code really costs:
              which lines survived, which were reworked or reverted, and what that labor cost at your rates. Every number has a formula.
            </p>
            <div className="reveal mt-9 flex flex-wrap items-center gap-3" style={{ ['--reveal-delay' as string]: '160ms' }}>
              <Link href="/dashboard" className="btn btn-primary hero-sheen group">
                Open the live demo <ArrowRight className="arrow-nudge h-4 w-4" />
              </Link>
              <Link href="/dashboard/methodology" className="btn btn-secondary">
                Read the methodology
              </Link>
            </div>
            <ul className="reveal mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-muted" style={{ ['--reveal-delay' as string]: '240ms' }}>
              <li className="inline-flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-good" /> Rule-based attribution with evidence
              </li>
              <li className="inline-flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-good" /> Runs locally on any git repo
              </li>
              <li className="inline-flex items-center gap-2">
                <Check className="h-3.5 w-3.5 text-good" /> Source code never retained
              </li>
            </ul>
          </div>

          {/* Statement artifact */}
          <div className="reveal-slow relative" style={{ ['--reveal-delay' as string]: '180ms' }}>
            <div className="absolute -inset-x-4 bottom-[-18px] top-6 -z-10 rounded-[22px] border border-line bg-surface-2/70" aria-hidden="true" />
            <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-float)]">
              <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5 sm:px-6">
                <div>
                  <div className="flex items-center gap-2 text-[13px] font-semibold tracking-tight text-ink">
                    <ReceiptText className="h-4 w-4 text-accent" /> Maintenance statement
                  </div>
                  <div className="mt-0.5 text-[12px] text-muted">
                    {demo.org.name} · {repos.length} repositories · {methodology.engineVersion ? `engine ${methodology.engineVersion}` : 'engine'}
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-warn/25 bg-warn-soft px-2 py-0.5 text-[10px] font-medium text-warn">Synthetic demo</span>
              </div>

              <div className="px-5 sm:px-6">
                <div className="border-t border-line pt-1">
                  {repos.map((repo) => (
                    <div key={repo.repo.name} className="flex items-baseline py-2.5 text-[13px]">
                      <span className="min-w-0 truncate">
                        <span className="text-muted">{repo.repo.name.split('/')[0]}/</span>
                        <span className="font-medium text-ink">{repoShortName(repo)}</span>
                      </span>
                      <span className="dot-leader" aria-hidden="true" />
                      <span className="tnum shrink-0 text-right font-medium text-ink">
                        {money(repo.summary.bill?.mid ?? null)}
                        <span className="font-normal text-muted"> /mo</span>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-1 flex items-end justify-between gap-4 border-t border-ink/15 py-4 dark:border-line-strong">
                  <div>
                    <div className="text-[12px] font-medium text-ink-2">Monthly maintenance bill</div>
                    <div className="tnum mt-1 text-[11px] text-muted">
                      range {money(s.bill?.low ?? null)}–{money(s.bill?.high ?? null)} · {pct(s.units ? s.agentUnits / s.units : null, 0)} of {s.units} changes by agents
                    </div>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="tnum text-[32px] font-semibold leading-none tracking-[-0.03em] text-ink">{money(s.bill?.mid ?? null)}</span>
                    <span className="text-[12px] text-muted">/mo</span>
                  </div>
                </div>
              </div>

              <div className="border-t border-line bg-surface-2/50 px-5 py-4 sm:px-6">
                <div className="mb-2 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-ink-2">Labour by merge month</span>
                  <span className="tnum text-muted">
                    {money(agentMonthly)}/mo agents · {pct(agentShare, 0)} of bill
                  </span>
                </div>
                <div className="flex h-14 items-end gap-1.5" aria-hidden="true">
                  {billSeries.map((v, i) => (
                    <div
                      key={i}
                      className={`bar-grow flex-1 rounded-t-[3px] ${i === billSeries.length - 1 ? 'bg-accent' : 'bg-accent/45'}`}
                      style={{ height: `${Math.max(8, Math.round((v / maxMonth) * 100))}%`, ['--reveal-delay' as string]: `${300 + i * 40}ms` }}
                    />
                  ))}
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-muted">
                  <span>{firstMonth}</span>
                  <span>{lastMonth}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-line px-5 py-3 text-[11px] text-muted sm:px-6">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-good" /> No LLM in the loop
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Fingerprint className="h-3.5 w-3.5 text-accent" /> Evidence on every change
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-ink-2" /> Source code never stored
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Proof strip */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-2 divide-x divide-y divide-line border-line md:grid-cols-4 md:divide-y-0">
          {[
            {
              value: money(s.bill?.mid ?? null),
              label: `monthly maintenance bill in the demo workspace (${s.repoCount} repos)`,
            },
            {
              value: s.units,
              label: `merged changes analyzed, ${pct(s.units ? s.agentUnits / s.units : null, 0)} attributed to AI agents`,
            },
            {
              value: pct(s.rework30.agent),
              label: `of agent-written lines are reworked within 30 days, vs ${pct(s.rework30.human)} for humans`,
            },
            {
              value: totalAgents,
              label: 'agent identities detected through trailers, identities, signatures, and branch prefixes',
            },
          ].map((stat, i) => (
            <div key={i} className="px-5 py-7 sm:px-7">
              <div className="tnum text-[30px] font-semibold leading-none tracking-[-0.03em] text-ink sm:text-[34px]">{stat.value}</div>
              <div className="mt-2.5 max-w-[30ch] text-[13px] leading-snug text-muted">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Problem */}
      <section id="product" className="scroll-mt-20 border-b border-line">
        <div className="section-pad mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-20">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <h2 className="display text-[34px] text-ink sm:text-[44px]">AI wrote the code. Who pays for the cleanup?</h2>
            <p className="lead mt-5 max-w-[46ch]">
              Velocity metrics look great until you measure what happens to agent-written code after it merges. Industry studies disagree on how
              much survives and how much has to be rewritten — because almost nobody measures it from their own history, with a method they can
              defend.
            </p>
            <Link href="/dashboard/methodology" className="group mt-7 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
              Read how the bill is computed <ArrowRight className="arrow-nudge h-4 w-4" />
            </Link>
          </div>

          <ul className="border-t border-line">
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
              <li key={c.title} className="flex gap-4 border-b border-line py-7 sm:gap-5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <c.icon className="h-[18px] w-[18px]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">{c.title}</h3>
                  <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features – bento */}
      <section className="border-b border-line bg-surface-2/40">
        <div className="section-pad mx-auto max-w-6xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <h2 className="display text-[34px] text-ink sm:text-[44px]">A complete, explainable measurement layer</h2>
            <p className="lead mt-4">
              Six measurements, one engine, the same output in the dashboard, the CLI, and the JSON API.
            </p>
          </div>

          <div className="mt-11 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {/* Featured: change-level history */}
            <div className="card card-hover overflow-hidden p-6 md:col-span-2">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <GitMerge className="h-[18px] w-[18px]" />
                </div>
                <div>
                  <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">Change-level history</h3>
                  <p className="mt-1.5 max-w-[52ch] text-[15px] leading-relaxed text-muted">
                    Walks first-parent merges to reconstruct every change as a unit — commits, files, lines, branch, PR number, time to merge —
                    including direct pushes and squash merges.
                  </p>
                </div>
              </div>
              <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface-2/60">
                <div className="flex items-center justify-between border-b border-line px-4 py-2 text-[11px] text-muted">
                  <span>Largest agent changes by one-time labour</span>
                  <span className="tnum">{repos.length} repos</span>
                </div>
                {topChanges.map(({ repo, unit }) => (
                  <div key={unit.sha} className="flex items-center gap-3 border-b border-line px-4 py-2.5 text-[12px] last:border-b-0">
                    <span className="font-mono text-[11px] text-muted">{unit.sha.slice(0, 7)}</span>
                    <span className="min-w-0 truncate font-medium text-ink">{unit.title}</span>
                    <span className="ml-auto hidden shrink-0 items-center gap-1.5 text-[11px] text-muted sm:inline-flex">
                      <Bot className="h-3 w-3" /> {unit.attribution.agentLabel ?? 'Agent'} · {repoShortName(repo)}
                    </span>
                    <span className="tnum w-[76px] shrink-0 text-right font-medium text-ink">{money(unit.bill?.mid ?? null)}</span>
                  </div>
                ))}
              </div>
            </div>

            {FEATURES.map((f) => (
              <div key={f.title} className="card card-hover p-6">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <f.icon className="h-[18px] w-[18px]" />
                </div>
                <h3 className="mt-4 text-[16px] font-semibold tracking-[-0.015em] text-ink">{f.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{f.body}</p>
              </div>
            ))}

            {/* Wide: hygiene findings */}
            <div className="card card-hover p-6 md:col-span-2 lg:col-span-3">
              <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-10">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <FileWarning className="h-[18px] w-[18px]" />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">Hygiene &amp; structure findings</h3>
                    <p className="mt-1.5 max-w-[48ch] text-[15px] leading-relaxed text-muted">
                      Pattern rules for debug statements, empty catches, suppressions, TODOs, and secret patterns; plus cyclomatic complexity
                      and token-shingle duplication deltas.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap content-center gap-2">
                  {findings.map((f) => (
                    <span
                      key={f.ruleId}
                      className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface-2/70 px-3 py-1.5 text-[12px] text-ink-2"
                    >
                      {f.message}
                      <span className="tnum rounded-md bg-surface px-1.5 py-0.5 text-[10px] font-medium text-muted">{f.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-b border-line">
        <div className="section-pad mx-auto grid max-w-6xl gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <h2 className="display text-[34px] text-ink sm:text-[44px]">Three steps. Minutes, not a migration.</h2>
            <ol className="mt-9 space-y-7">
              {[
                {
                  n: '1',
                  title: 'Point it at a repository',
                  body: 'Run the CLI locally against any clone — no CI changes, no agents installed in your pipeline. The hosted service adds the GitHub App for scheduled refresh.',
                },
                {
                  n: '2',
                  title: 'The engine reconstructs history',
                  body: 'It finds merged changes on the first-parent line, attributes each one, takes blame snapshots at the survival horizons, and scans the diff for pattern findings, complexity, and duplication.',
                },
                {
                  n: '3',
                  title: 'You get a bill and a risk report',
                  body: 'A monthly maintenance bill with a range, a ranked risk score for every change, agent leaderboards, and a repository comparison — each number one click away from its inputs.',
                },
              ].map((step) => (
                <li key={step.n} className="flex gap-4">
                  <span className="tnum flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2 text-[13px] font-semibold text-ink">
                    {step.n}
                  </span>
                  <div>
                    <h3 className="text-[16px] font-semibold tracking-[-0.015em] text-ink">{step.title}</h3>
                    <p className="mt-1 max-w-[46ch] text-[15px] leading-relaxed text-muted">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="space-y-4">
            <div className="overflow-hidden rounded-2xl border border-line-strong bg-[#0a0c10] text-[#e7eaf0] shadow-[var(--shadow-float)]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <Terminal className="h-3.5 w-3.5 text-white/45" />
                  <span className="font-mono text-[11px] text-white/50">mergebill — zsh</span>
                </div>
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                  <span className="h-2 w-2 rounded-full bg-white/15" />
                </span>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-[1.75]">
                <span className="text-white/40">$ </span>
                <span className="text-white/90">npx @mergebill/cli scan ./billing-api \</span>
                {'\n    '}
                <span className="text-white/65">--months 12 --rate 85 --minutes 4</span>
                {'\n\n'}
                <span className="text-white/55">Repository   </span>
                <span>acme/billing-api        </span>
                <span className="text-white/40">(12 months, 40 changes)</span>
                {'\n'}
                <span className="text-white/55">Attribution  </span>
                <span>17 agent · 23 human</span>
                {'\n'}
                <span className="text-white/55">Rework 30d   </span>
                <span>agent 26.4%  human 9.8%</span>
                {'\n'}
                <span className="text-white/55">Reverts      </span>
                <span>agent 6.3%   human 0.0%</span>
                {'\n'}
                <span className="text-white/55">MRS          </span>
                <span>agent 42.4   human 16.1</span>
                {'\n\n'}
                <span className="text-white/55">Maintenance bill   </span>
                <span className="font-semibold text-[#8aa0ff]">$119.35 / month</span>
                <span className="text-white/40">  (range $89.51 – $179.03)</span>
                {'\n'}
                <span className="text-white/40">  from 17 agent changes · 3,140 lines added</span>
                {'\n'}
              </pre>
            </div>
            <div className="card p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                <Lock className="h-4 w-4 text-good" /> Your code stays where it is
              </div>
              <p className="mt-2 text-[14px] leading-relaxed text-muted">
                The CLI runs entirely on your machine. In hosted mode the analyzer processes a clone and stores only metrics and commit metadata —
                never file contents, diffs, or source code. There is no model provider in the loop to send anything to.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Demo insights */}
      <section className="border-b border-line bg-surface-2/40">
        <div className="section-pad mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="display text-[34px] text-ink sm:text-[44px]">What the demo workspace shows</h2>
              <p className="lead mt-4">
                Three synthetic repositories with twelve months of history were built with real git commits, then analyzed by the same engine that
                powers the CLI. Here is what it found — computed, not written by a model.
              </p>
            </div>
            <Link href="/dashboard" className="btn btn-secondary group h-10 px-4 text-[13px]">
              Explore the dashboard <ArrowRight className="arrow-nudge h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-[1.08fr_0.92fr]">
            <div className="card p-5 sm:p-6">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">Line survival after merge</h3>
                <span className="text-[12px] text-muted">% of added lines still in HEAD</span>
              </div>
              <SurvivalChart data={surv} height={236} />
            </div>
            <div className="grid gap-4">
              {insights.slice(0, 3).map((ins) => (
                <div key={ins.title} className="card card-hover flex gap-4 p-5">
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{ background: ins.tone === 'warn' ? 'var(--warn)' : 'var(--accent)' }}
                  />
                  <div>
                    <h3 className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink">{ins.title}</h3>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{ins.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p className="tnum mt-6 text-[12px] text-muted">
            Engine {methodology.engineVersion} · analyzed {analyzedOn} · ${demo.org.hourlyRate}/h, {demo.org.minutesPerLine} min per reworked line.
          </p>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="border-b border-line">
        <div className="section-pad mx-auto max-w-6xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <h2 className="display text-[34px] text-ink sm:text-[44px]">Priced like a tool, not a headcount</h2>
              <p className="lead mt-4">
                Start free on one public repository. Upgrade when you need private repositories, longer history, and agent-level reporting. Annual
                billing gets two months free.
              </p>
            </div>
            <Link href="/pricing" className="group inline-flex items-center gap-1.5 text-sm font-medium text-accent">
              Full comparison and FAQ <ArrowRight className="arrow-nudge h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLANS.map((p) => {
              const featured = Boolean(p.featured);
              return (
                <div
                  key={p.name}
                  className={
                    featured
                      ? 'relative flex flex-col rounded-[14px] bg-ink p-6 text-surface'
                      : 'card card-hover flex flex-col p-6'
                  }
                >
                  <div className="flex items-center justify-between">
                    <span className={featured ? 'text-sm font-semibold text-surface' : 'text-sm font-semibold text-ink'}>{p.name}</span>
                    {featured ? (
                      <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-accent-ink">Most popular</span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className={featured ? 'tnum text-[34px] font-semibold tracking-[-0.03em] text-surface' : 'tnum text-[34px] font-semibold tracking-[-0.03em] text-ink'}>
                      {p.price}
                    </span>
                    <span className={featured ? 'text-xs text-surface/60' : 'text-xs text-muted'}>{p.per}</span>
                  </div>
                  <p className={featured ? 'mt-3 flex-1 text-[14px] leading-relaxed text-surface/70' : 'mt-3 flex-1 text-[14px] leading-relaxed text-muted'}>
                    {p.blurb}
                  </p>
                  <Link
                    href={p.href}
                    className={
                      featured
                        ? 'btn btn-accent mt-6 h-10 w-full px-4 text-[13px]'
                        : 'btn btn-secondary mt-6 h-10 w-full px-4 text-[13px] shadow-none hover:shadow-none'
                    }
                  >
                    {p.cta}
                  </Link>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-xs text-muted">14-day trial on paid plans · cancel any time.</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-b border-line bg-surface-2/40">
        <div className="section-pad mx-auto max-w-3xl px-5 sm:px-8">
          <h2 className="display text-[34px] text-ink sm:text-[44px]">Asked before every pilot</h2>
          <div className="card mt-9 divide-y divide-line overflow-hidden">
            {FAQS.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-5 text-[15px] font-medium tracking-[-0.01em] text-ink transition-colors hover:text-accent sm:px-6 [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line text-muted transition-transform duration-200 group-open:rotate-45 group-open:border-accent group-open:text-accent">
                    <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <path d="M7 2v10M2 7h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                  </span>
                </summary>
                <p className="max-w-[64ch] px-5 pb-5 text-[14px] leading-relaxed text-muted sm:px-6">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative overflow-hidden border-b border-line bg-ink text-surface">
        <div
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(60% 90% at 50% 0%, color-mix(in srgb, var(--accent) 32%, transparent) 0%, transparent 70%)' }}
          aria-hidden="true"
        />
        <div className="relative mx-auto flex max-w-3xl flex-col items-center px-5 py-20 text-center sm:px-8 sm:py-24">
          <ShieldCheck className="h-7 w-7 text-surface/80" />
          <h2 className="display mt-5 text-[38px] text-surface sm:text-[54px]">Put a number on it.</h2>
          <p className="mt-5 max-w-[52ch] text-[17px] leading-relaxed text-surface/70">
            Explore the live demo workspace, or run the CLI on a repository you already have checked out. No signup, no model provider, no code
            upload.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link href="/dashboard" className="btn btn-accent group">
              Open the live demo <ArrowRight className="arrow-nudge h-4 w-4" />
            </Link>
            <Link href="/docs" className="btn border border-surface/25 bg-transparent text-surface hover:bg-surface/10">
              <Terminal className="h-4 w-4" /> Install the CLI
            </Link>
          </div>
          <p className="mt-6 inline-flex items-center gap-2 text-[12px] text-surface/55">
            <Minus className="h-3 w-3" /> No LLMs · No embeddings · No generated text
          </p>
          <Link href="/changelog" className="mt-6 inline-flex items-center gap-1.5 text-[12px] text-surface/55 transition-colors hover:text-surface">
            See what shipped <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>
    </>
  );
}
