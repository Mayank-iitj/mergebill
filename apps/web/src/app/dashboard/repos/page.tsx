import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { MrsBadge } from '@/components/Badges';
import { Sparkline } from '@/components/Sparkline';
import { monthlySeries, summarizeUnits } from '@/lib/agg';
import { repoShortName, repos, slugOf } from '@/lib/data';
import { money, pct, num, shortDate } from '@/lib/format';

export const metadata = { title: 'Repositories' };

export default function ReposPage() {
  const rows = repos.map((repo) => {
    const s = repo.summary;
    const series = monthlySeries(repo.units).map((m) => m.agentBillMid + m.humanBillMid);
    return { repo, s, series };
  }).sort((a, b) => (b.s.bill?.mid ?? 0) - (a.s.bill?.mid ?? 0));

  const totalBill = rows.reduce((a, r) => a + (r.s.bill?.mid ?? 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        kicker="Repositories"
        title="Compare repositories"
        description="Every repository is analyzed independently against its own git history, then pooled at the organization level. Ratios are always line-pooled inside a repository, never averaged across repositories."
      />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] text-sm">
            <thead>
              <tr className="border-b border-line bg-surface-2 text-left">
                <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Repository</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Changes</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Agent share</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Agent lines</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Rework 30d · agent / human</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Reverts · agent</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">MRS · agent / human</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Bill / mo</th>
                <th className="px-5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ repo, s, series }) => (
                <tr key={repo.repo.name} className="hover:bg-surface-2/60">
                  <td className="px-5 py-3">
                    <Link href={`/dashboard/repos/${slugOf(repo)}`} className="font-medium text-ink hover:text-accent">
                      {repo.repo.name}
                    </Link>
                    <div className="mt-0.5 text-[11px] text-muted">
                      {repo.repo.defaultBranch} · {s.units} changes · window {shortDate(s.windowStart)} – {shortDate(s.windowEnd)}
                    </div>
                  </td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{s.units}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(s.units ? s.agentUnits / s.units : null, 0)}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{s.agentAddedLines.toLocaleString()}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">
                    {pct(s.reworkRate30d.agent)} <span className="text-muted">/ {pct(s.reworkRate30d.human)}</span>
                  </td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(s.revertRate.agent)}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">
                    {num(s.mrs.agent, 1)} <span className="text-muted">/ {num(s.mrs.human, 1)}</span>
                  </td>
                  <td className="tnum px-3 py-3 text-right font-semibold text-ink">{money(s.bill?.mid ?? null)}</td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-block align-middle">
                      <Sparkline data={series} width={72} height={24} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-line bg-surface-2/60">
                <td className="px-5 py-3 text-[13px] font-semibold text-ink">Organization total</td>
                <td className="tnum px-3 py-3 text-right text-ink-2">{rows.reduce((a, r) => a + r.s.units, 0)}</td>
                <td colSpan={4} />
                <td className="px-3 py-3" />
                <td className="tnum px-3 py-3 text-right font-semibold text-ink">{money(totalBill)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {rows.map(({ repo, s }) => {
          const pooled = summarizeUnits(repo.units, 1);
          return (
            <Link
              key={repo.repo.name}
              href={`/dashboard/repos/${slugOf(repo)}`}
              className="card group flex flex-col gap-3 p-5 transition-colors hover:border-line-strong"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[15px] font-semibold tracking-tight text-ink group-hover:text-accent">{repoShortName(repo)}</div>
                  <div className="mt-0.5 text-[11px] text-muted">{s.units} changes · {s.agentUnits} from agents</div>
                </div>
                <MrsBadge value={s.mrs.agent} showBand={false} />
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {s.agentUnits ? `${pct(s.agentAddedLines / Math.max(1, s.addedLines), 0)} of added lines are agent-written. ` : ''}
                Agent code is reworked {pct(s.reworkRate30d.agent)} within 30 days vs {pct(s.reworkRate30d.human)} for human code. Hygiene findings run {num(s.findingsPerKloc.agent, 1)}/KLOC for agents vs {num(s.findingsPerKloc.human, 1)}/KLOC for humans.
              </p>
              <dl className="grid grid-cols-3 gap-2 border-t border-line pt-3 text-xs">
                <div>
                  <dt className="text-muted">Bill / mo</dt>
                  <dd className="tnum mt-0.5 font-semibold text-ink">{money(s.bill?.mid ?? null)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Dup. density</dt>
                  <dd className="tnum mt-0.5 font-semibold text-ink">{num(pooled.duplicationDensity, 1)}%</dd>
                </div>
                <div>
                  <dt className="text-muted">Unknown attrib.</dt>
                  <dd className="tnum mt-0.5 font-semibold text-ink">{pct(s.unknownAttributionRate, 1)}</dd>
                </div>
              </dl>
              <span className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-accent">
                Open repository <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
