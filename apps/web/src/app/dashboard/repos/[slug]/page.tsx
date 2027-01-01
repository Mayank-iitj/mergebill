import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight, GitBranch } from 'lucide-react';
import { PageHeader, SectionHeading } from '@/components/PageHeader';
import { MetricCard } from '@/components/MetricCard';
import { Sparkline } from '@/components/Sparkline';
import { PrTable } from '@/components/PrTable';
import { BillTrendChart, SurvivalChart } from '@/components/charts';
import { findingsBreakdown, summarizeUnits, toPrRows } from '@/lib/agg';
import { getRepo, slugOf } from '@/lib/data';
import { money, pct, num, shortDate, monthLabel } from '@/lib/format';

export async function generateStaticParams() {
  const { repos } = await import('@/lib/data');
  return repos.map((r) => ({ slug: slugOf(r) }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const repo = getRepo(slug);
  return { title: repo ? repo.repo.name : 'Repository' };
}

export default async function RepoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const repo = getRepo(slug);
  if (!repo) notFound();

  const s = repo.summary;
  const pooled = summarizeUnits(repo.units, 1);
  const rows = toPrRows(repo);
  const findings = findingsBreakdown(repo.units);
  const billSeries = repo.monthly.map((m) => m.agentBillMid + m.humanBillMid);
  const survivalData = repo.survival.map((p) => ({
    label: p.horizon,
    agent: p.agent === null ? null : Math.round(p.agent * 1000) / 10,
    human: p.human === null ? null : Math.round(p.human * 1000) / 10,
    agentN: p.agentN,
    humanN: p.humanN,
  }));
  const maxWeighted = Math.max(1, ...findings.map((f) => f.weighted));

  return (
    <div className="space-y-8">
      <div>
        <nav className="mb-3 flex items-center gap-1.5 text-xs text-muted" aria-label="Breadcrumb">
          <Link href="/dashboard/repos" className="hover:text-ink">
            Repositories
          </Link>
          <ChevronRight className="h-3 w-3" />
          <span className="text-ink-2">{repo.repo.name}</span>
        </nav>
        <PageHeader
          kicker={`Analyzed ${shortDate(repo.generatedAt)} · engine ${repo.engineVersion}`}
          title={repo.repo.name}
          description={
            <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                <GitBranch className="h-3.5 w-3.5" /> {repo.repo.defaultBranch} @ {repo.repo.headSha.slice(0, 7)}
              </span>
              <span>
                Window {shortDate(s.windowStart)} – {shortDate(s.windowEnd)} ({num(s.windowMonths, 1)} months)
              </span>
              <span>{repo.repo.firstParentCommits.toLocaleString()} first-parent commits</span>
            </span>
          }
          actions={
            <>
              <Link href="#changes" className="inline-flex h-8 items-center rounded-lg bg-ink px-3 text-xs font-semibold text-surface hover:opacity-90">
                Browse {s.units} changes
              </Link>
              <Link
                href="/dashboard/methodology"
                className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink"
              >
                Methodology
              </Link>
            </>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Maintenance bill"
          value={money(s.bill?.mid ?? null)}
          sub={s.bill ? `per month · range ${money(s.bill.low)}–${money(s.bill.high)}` : 'No matured changes yet'}
          info={
            <>
              Sum over this repository&apos;s matured changes of <span className="font-mono">(reworked lines at 30 days + lines added by reverted changes) × {repo.config.minutesPerLine} min ÷ 60 × ${repo.config.hourlyRate}/h</span>, divided by the {num(s.windowMonths, 1)} months of the window to give a monthly run rate. This is the figure the repository card shows and the workspace bill is the sum of these across repositories. Human-authored changes would have cost {money(s.billHumanBaseline)}/mo on the same basis.
            </>
          }
          spark={<Sparkline data={billSeries} />}
        />
        <MetricCard
          label="Risk score · agents"
          value={num(s.mrs.agent, 1)}
          sub={<>Humans {num(s.mrs.human, 1)} · repo overall {num(s.mrs.overall, 1)}</>}
          info={
            <>
              Line-weighted mean MRS for agent-attributed changes in this repository. Score components: stability 40% (30-day rework + reverts), correctness 25% (hygiene findings introduced), structure 20% (duplication and complexity delta), review 15% (size, commits, time to merge).
            </>
          }
          spark={<Sparkline data={repo.monthly.map((m) => (m.agentReworkRate === null ? null : m.agentReworkRate * 100))} stroke="var(--warn)" />}
        />
        <MetricCard
          label="30-day rework · agents"
          value={pct(s.reworkRate30d.agent)}
          sub={
            s.reworkRate30d.human !== null
              ? <>Humans {pct(s.reworkRate30d.human)}{s.reworkRate30d.agent !== null && s.reworkRate30d.human ? ` · ${(s.reworkRate30d.agent / s.reworkRate30d.human).toFixed(1)}× their rate` : ''}</>
              : 'No matured human baseline'
          }
          info={
            <>
              Line-pooled: total lines from agent changes no longer present in HEAD at 30 days ÷ total lines agent changes added. Never an average of per-change ratios. Rework = 1 − survival.
            </>
          }
        />
        <MetricCard
          label="Revert rate · agents"
          value={pct(s.revertRate.agent)}
          sub={s.revertRate.human !== null ? <>Humans {pct(s.revertRate.human)}</> : 'No human baseline'}
          info={
            <>
              Share of matured agent changes followed within 30 days by a first-parent commit whose message contains <span className="font-mono">This reverts commit &lt;sha&gt;</span> that points at one of the change&apos;s commits.
            </>
          }
        />
      </div>

      <div className="card grid grid-cols-2 divide-line sm:grid-cols-5 sm:divide-x">
        <div className="p-4 sm:p-5">
          <div className="kicker">Changes</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{s.units}</div>
          <div className="mt-0.5 text-xs text-muted">{s.agentUnits} agent · {s.humanUnits} human</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Added lines</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{s.addedLines.toLocaleString()}</div>
          <div className="mt-0.5 text-xs text-muted">{pct(s.addedLines ? s.agentAddedLines / s.addedLines : null, 0)} from agents</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Findings / KLOC</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{num(s.findingsPerKloc.agent, 1)}</div>
          <div className="mt-0.5 text-xs text-muted">agent · humans {num(s.findingsPerKloc.human, 1)}</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Test files touched</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{pct(s.testCoverageProxy.agent, 0)}</div>
          <div className="mt-0.5 text-xs text-muted">agent · humans {pct(s.testCoverageProxy.human, 0)}</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Duplication density</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{num(pooled.duplicationDensity, 1)}%</div>
          <div className="mt-0.5 text-xs text-muted">after change · {pct(s.unknownAttributionRate, 0)} unattributed</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Monthly maintenance bill</h2>
          <p className="mt-0.5 mb-4 text-xs text-muted">Labour generated by changes merged each month in this repository. Bars are cohort totals; the monthly bill above divides the window total by its length.</p>
          <BillTrendChart
            data={repo.monthly.map((m) => ({
              label: monthLabel(m.period),
              period: m.period,
              agent: m.agentBillMid,
              human: m.humanBillMid,
              agentUnits: m.agentUnits,
              humanUnits: m.humanUnits,
            }))}
            height={240}
          />
        </div>
        <div className="card p-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Line survival after merge</h2>
          <p className="mt-0.5 mb-4 text-xs text-muted">Share of lines added by this repository&apos;s changes that still exist in HEAD.</p>
          <SurvivalChart data={survivalData} height={240} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card overflow-hidden lg:col-span-3">
          <div className="px-5 pb-3 pt-5">
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">Agents in this repository</h2>
            <p className="mt-0.5 text-xs text-muted">Attribution is rule-based: commit trailers, author identity, generator signatures, branch prefixes, and labels.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-left">
                  <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Agent</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Changes</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Lines</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">30d rework</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Reverts</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Findings/KLOC</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">MRS</th>
                  <th className="px-5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Bill/mo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {repo.agents.map((a) => (
                  <tr key={a.agent} className="hover:bg-surface-2/60">
                    <td className="px-5 py-2.5 font-medium text-ink">{a.label}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{a.units}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{a.added.toLocaleString()}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(a.reworkRate30d)}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(a.revertRate)}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{num(a.weightedFindingsPerKloc, 1)}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{num(a.mrs, 1)}</td>
                    <td className="tnum px-5 py-2.5 text-right font-medium text-ink">{money(a.billMid)}</td>
                  </tr>
                ))}
                {repo.agents.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-sm text-muted">
                      No agent-attributed changes in this repository&apos;s window.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Findings introduced</h2>
          <p className="mt-0.5 text-xs text-muted">Weighted pattern rules fired on added lines (test files excluded).</p>
          <div className="mt-4 space-y-3">
            {findings.length === 0 && <p className="text-sm text-muted">No hygiene findings were introduced in this window.</p>}
            {findings.slice(0, 8).map((f) => (
              <div key={f.ruleId}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono text-ink">{f.ruleId}</span>
                  <span className="tnum text-muted">
                    {f.count}× · weight {f.weight} · <span className="font-medium text-ink-2">{f.weighted} pts</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-accent/70" style={{ width: `${Math.max(3, (f.weighted / maxWeighted) * 100)}%` }} />
                </div>
                <div className="mt-1 text-[11px] leading-snug text-muted">{f.message}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div id="changes" className="scroll-mt-6">
        <SectionHeading
          title={`Changes in ${repo.repo.name}`}
          hint="Sortable and searchable. Every row opens a full evidence sheet: attribution rules, survival by horizon, score components, findings, and bill arithmetic."
        />
        <div className="card overflow-hidden">
          <PrTable rows={rows} showRepo={false} />
        </div>
      </div>
    </div>
  );
}
