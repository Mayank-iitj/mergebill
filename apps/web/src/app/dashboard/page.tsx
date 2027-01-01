import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { MetricCard } from '@/components/MetricCard';
import { Sparkline } from '@/components/Sparkline';
import { AttributionBadge, MrsBadge } from '@/components/Badges';
import { PageHeader, SectionHeading } from '@/components/PageHeader';
import { BillTrendChart, SurvivalChart } from '@/components/charts';
import {
  agentLeaderboard,
  monthlySeries,
  orgInsights,
  orgSummary,
  orgUnits,
  poolRework,
  revertRate,
  survivalSeries,
  weightedMrs,
} from '@/lib/agg';
import { allUnits, repoShortName, repos, slugOf, ORG_MONTHLY_FACTOR, ORG_WINDOW_MONTHS } from '@/lib/data';
import { money, pct, num, monthLabel, shortDate, riskBand, bandText } from '@/lib/format';

function monthKeyMaps(units: ReturnType<typeof orgUnits>) {
  const by = new Map<string, typeof units>();
  for (const u of units) {
    const k = u.mergedAt.slice(0, 7);
    by.set(k, [...(by.get(k) ?? []), u]);
  }
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b));
}

export default function OverviewPage() {
  const units = orgUnits();
  const s = orgSummary();
  const monthly = monthlySeries(units);
  const insights = orgInsights();
  const agents = agentLeaderboard(units);
  const surv = survivalSeries(units);

  const monthlyAgentMra = monthKeyMaps(units).map(([, list]) => weightedMrs(list, 'agent'));
  const monthlyAgentRevert = monthKeyMaps(units).map(([, list]) => revertRate(list.filter((u) => u.attribution.kind === 'agent')));
  const billSeries = monthly.map((m) => m.agentBillMid + m.humanBillMid);
  const agentBillMid = units.reduce((a, u) => a + (u.attribution.kind === 'agent' && u.bill ? u.bill.mid : 0), 0);
  const totalBillMid = units.reduce((a, u) => a + (u.bill ? u.bill.mid : 0), 0);

  const topRisk = allUnits()
    .filter(({ unit }) => unit.mrs !== null)
    .sort((a, b) => (b.unit.mrs as number) - (a.unit.mrs as number) || b.unit.size.added - a.unit.size.added)
    .slice(0, 6);

  const agentShare = s.units ? s.agentUnits / s.units : 0;
  const lineShare = s.addedLines ? s.agentAddedLines / s.addedLines : 0;

  return (
    <div className="space-y-8">
      <PageHeader
        kicker={`${repos.length} repositories · last 12 months · ${shortDate('2027-01-01T00:00:00Z')}`}
        title="Maintenance overview"
        description="What the AI-written share of your git history is costing in follow-up work — measured from line survival, reverts, and rule-based attribution."
        actions={
          <Link
            href="/dashboard/methodology"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-2 hover:border-line-strong hover:text-ink"
          >
            How these are calculated <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Maintenance bill"
          value={s.bill ? `${money(s.bill.mid)}` : '—'}
          sub={s.bill ? `per month · ${num(ORG_WINDOW_MONTHS, 1)}-month average · range ${money(s.bill.low)}–${money(s.bill.high)}` : 'No matured changes yet'}
          info={
            <>
              For each matured change merged in the window: <span className="font-mono">(added lines × 30-day rework rate + added lines if reverted) × minutes-per-line ÷ 60 × hourly rate</span>. That per-change figure is one-time labour already spent on the change. Each repository sums its per-change bills and divides by its window length in months (11.3, 11.3 and 11.4 months here); the workspace monthly bill is the sum of the repository bills. The range scales the mid figure by 0.75× and 1.5×. Total labour over all windows: {money(s.billWindowTotal)}.
            </>
          }
          spark={<Sparkline data={billSeries} stroke="var(--accent)" />}
          delta={
            totalBillMid > 0 ? (
              <span className="inline-flex items-center gap-1">
                {`Agents: ${money(agentBillMid * ORG_MONTHLY_FACTOR)}/mo · ${pct(agentBillMid / totalBillMid, 0)} of the bill`}
              </span>
            ) : undefined
          }
        />
        <MetricCard
          label="Risk score · agents"
          value={s.mrs.agent !== null ? num(s.mrs.agent, 1) : '—'}
          sub={
            s.mrs.agent !== null ? (
              <>
                <span className={bandText[riskBand(s.mrs.agent)]}>{riskBand(s.mrs.agent) === 'none' ? '' : riskBand(s.mrs.agent)}</span> · humans {num(s.mrs.human, 1)} · org {num(s.mrs.overall, 1)}
              </>
            ) : (
              'Maturing'
            )
          }
          info={
            <>
              Line-weighted mean of the Maintenance Risk Score (0–100, higher is riskier). Each change blends stability (40%), correctness (25%), structure (20%) and review load (15%), anchored to fixed thresholds — e.g. 30-day rework of 50% scores 100 on stability. Changes younger than 30 days have no score yet.
            </>
          }
          spark={<Sparkline data={monthlyAgentMra} stroke="var(--warn)" />}
        />
        <MetricCard
          label="30-day rework · agents"
          value={pct(s.rework30.agent)}
          sub={
            s.rework30.human !== null ? (
              <>
                Humans {pct(s.rework30.human)}
                {s.rework30.agent !== null && s.rework30.human ? ` · ${(s.rework30.agent / s.rework30.human).toFixed(1)}× their rate` : ''}
              </>
            ) : (
              'No matured human baseline'
            )
          }
          info={
            <>
              Share of lines added by agent-attributed changes that are no longer present in HEAD at the 30-day snapshot after merge, measured by git blame. Rework = 1 − survival. Lines still attributed to the change&apos;s commits count as surviving even if edited.
            </>
          }
          spark={<Sparkline data={monthly.map((m) => (m.agentRework === null ? null : m.agentRework * 100))} stroke="var(--bad)" />}
        />
        <MetricCard
          label="Revert rate · agents"
          value={pct(s.revertRate.agent)}
          sub={s.revertRate.human !== null ? `Humans ${pct(s.revertRate.human)}` : 'No human baseline'}
          info={
            <>
              Share of matured agent changes followed within 30 days by a first-parent commit whose message contains <span className="font-mono">This reverts commit &lt;sha&gt;</span> (git revert default), pointing at the change&apos;s commit set. Changes younger than 30 days are excluded.
            </>
          }
          spark={<Sparkline data={monthlyAgentRevert.map((r) => (r === null ? null : r * 100))} stroke="var(--bad)" />}
        />
      </div>

      <div className="card grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        <div className="p-4 sm:p-5">
          <div className="kicker">Changes analyzed</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{s.units}</div>
          <div className="mt-0.5 text-xs text-muted">{s.agentUnits} agent · {s.humanUnits} human ({pct(agentShare, 0)} agent)</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Agent-written lines</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{s.agentAddedLines.toLocaleString()}</div>
          <div className="mt-0.5 text-xs text-muted">{pct(lineShare, 0)} of {s.addedLines.toLocaleString()} added lines</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Hygiene findings / KLOC</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{num(s.findingsPerKloc.agent, 1)}</div>
          <div className="mt-0.5 text-xs text-muted">agent · humans {num(s.findingsPerKloc.human, 1)}</div>
        </div>
        <div className="p-4 sm:p-5">
          <div className="kicker">Test files touched</div>
          <div className="tnum mt-1 text-xl font-semibold tracking-tight">{pct(s.testCoverage.agent, 0)}</div>
          <div className="mt-0.5 text-xs text-muted">of agent changes · humans {pct(s.testCoverage.human, 0)}</div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-3">
          <div className="mb-1 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-ink">Monthly maintenance bill</h2>
              <p className="mt-0.5 text-xs text-muted">Labour generated by changes merged in each month, split by author type. Bars are cohort totals; the bill above is the window total divided by its length.</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2 w-2 rounded-sm" style={{ background: 'var(--accent)' }} /> Agents
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                <span className="h-2 w-2 rounded-sm" style={{ background: 'var(--human)' }} /> Humans
              </span>
            </div>
          </div>
          <div className="mt-4">
            <BillTrendChart
              data={monthly.map((m) => ({
                label: monthLabel(m.period),
                period: m.period,
                agent: m.agentBillMid,
                human: m.humanBillMid,
                agentUnits: m.agentUnits,
                humanUnits: m.humanUnits,
              }))}
            />
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">What stands out</h2>
          <p className="mt-0.5 text-xs text-muted">Computed from this workspace&apos;s numbers — no generated prose.</p>
          <ul className="mt-4 space-y-4">
            {insights.map((ins) => (
              <li key={ins.title} className="flex gap-3">
                <span
                  className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: ins.tone === 'warn' ? 'var(--warn)' : ins.tone === 'good' ? 'var(--good)' : 'var(--accent)' }}
                />
                <div>
                  <div className="text-[13px] font-semibold leading-snug text-ink">{ins.title}</div>
                  <div className="mt-0.5 text-xs leading-relaxed text-muted">{ins.detail}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Line survival after merge</h2>
          <p className="mt-0.5 mb-4 text-xs text-muted">Share of added lines still in HEAD at each horizon since merge.</p>
          <SurvivalChart data={surv} height={220} />
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            A point only appears once the horizon has fully elapsed for the cohort, so the 365-day figure is the most mature and the most informative.
          </p>
        </div>

        <div className="card overflow-hidden lg:col-span-3">
          <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight text-ink">Agent leaderboard</h2>
              <p className="mt-0.5 text-xs text-muted">Attributed changes across every connected repository.</p>
            </div>
            <Link href="/dashboard/agents" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              All agents <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-left">
                  <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Agent</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Changes</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">30d rework</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Reverts</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">MRS</th>
                  <th className="px-5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Bill/mo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {agents.map((a) => (
                  <tr key={a.agent} className="hover:bg-surface-2/60">
                    <td className="px-5 py-2.5">
                      <Link href={`/dashboard/agents#${a.agent}`} className="font-medium text-ink hover:text-accent">
                        {a.label}
                      </Link>
                    </td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{a.units}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(a.rework30)}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(a.revertRate)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <MrsBadge value={a.mrs} showBand={false} />
                    </td>
                    <td className="tnum px-5 py-2.5 text-right font-medium text-ink">{money(a.billMid)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div>
        <SectionHeading
          title="Repositories"
          hint="Each repository is analyzed on its own git history; the bill is per repository and summed at the org level."
          action={
            <Link href="/dashboard/repos" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              Compare repositories <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          {repos.map((repo) => {
            const slug = slugOf(repo);
            const agentRework = repo.summary.reworkRate30d?.agent ?? null;
            const humanRework = repo.summary.reworkRate30d?.human ?? null;
            const repoMonthly = monthlySeries(repo.units).map((m) => m.agentBillMid + m.humanBillMid);
            const agentUnits = repo.summary.agentUnits;
            return (
              <Link key={repo.repo.name} href={`/dashboard/repos/${slug}`} className="card group flex flex-col p-5 transition-colors hover:border-line-strong">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[13px] text-muted">{repoOwnerName(repo.repo.name)}/</div>
                    <div className="-mt-0.5 truncate text-[15px] font-semibold tracking-tight text-ink group-hover:text-accent">{repoShortName(repo)}</div>
                  </div>
                  <MrsBadge value={repo.summary.mrs?.agent ?? null} />
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <div className="tnum text-2xl font-semibold tracking-tight text-ink">{money(repo.summary.bill?.mid ?? null)}</div>
                    <div className="text-[11px] text-muted">maintenance bill / month</div>
                  </div>
                  <Sparkline data={repoMonthly} stroke="var(--accent)" width={84} height={30} />
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                  <div>
                    <dt className="text-muted">Agent changes</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{agentUnits} / {repo.summary.units}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">30d rework</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{pct(agentRework)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Humans</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{pct(humanRework)}</dd>
                  </div>
                </dl>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-5 pb-3 pt-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">Highest-risk changes</h2>
            <p className="mt-0.5 text-xs text-muted">Ranked by Maintenance Risk Score. Open any change to see the evidence behind its attribution and every component of its score.</p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-y border-line bg-surface-2 text-left">
                <th className="px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Change</th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Repository</th>
                <th className="px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Author</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Lines</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">30d rework</th>
                <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">MRS</th>
                <th className="px-5 py-2 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Bill</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {topRisk.map(({ repo, unit: u }) => {
                return (
                  <tr key={u.sha} className="hover:bg-surface-2/60">
                    <td className="max-w-[300px] px-5 py-2.5">
                      <Link href={`/dashboard/repos/${slugOf(repo)}/changes/${u.sha}`} className="block truncate font-medium text-ink hover:text-accent">
                        {u.title || u.sha.slice(0, 7)}
                      </Link>
                      <span className="font-mono text-[11px] text-muted">{u.sha.slice(0, 7)}{u.prNumber ? ` · PR #${u.prNumber}` : ''}</span>
                    </td>
                    <td className="px-3 py-2.5 text-ink-2">{repoShortName(repo)}</td>
                    <td className="px-3 py-2.5">
                      <AttributionBadge unit={u} size="xs" />
                    </td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{u.size.added}</td>
                    <td className="tnum px-3 py-2.5 text-right text-ink-2">{pct(u.rework['30d'])}</td>
                    <td className="px-3 py-2.5 text-right">
                      <MrsBadge value={u.mrs} showBand={false} />
                    </td>
                    <td className="tnum px-5 py-2.5 text-right font-medium text-ink">{money(u.bill?.mid ?? null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function repoOwnerName(full: string): string {
  return full.includes('/') ? full.split('/')[0] : '';
}
