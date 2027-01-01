import Link from 'next/link';
import { Bot, Info } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { MetricCard } from '@/components/MetricCard';
import { MrsBadge } from '@/components/Badges';
import { ReworkBars } from '@/components/charts';
import { agentLeaderboard, orgUnits, poolFindingsPerKloc, poolRework, revertRate, weightedMrs, HORIZON_KEYS } from '@/lib/agg';
import { allUnits, repoShortName, ORG_MONTHLY_FACTOR } from '@/lib/data';
import { money, num, pct } from '@/lib/format';

export const metadata = { title: 'Agents' };

const AGENT_DESC: Record<string, string> = {
  copilot: 'GitHub Copilot coding agent / Copilot Workspace',
  cursor: 'Cursor agent mode and background agents',
  'claude-code': 'Anthropic Claude Code',
  codex: 'OpenAI Codex cloud tasks and Codex CLI',
  devin: 'Cognition Devin',
  openhands: 'OpenHands (formerly OpenDevin)',
  windsurf: 'Windsurf Cascade',
  aider: 'Aider',
  jules: 'Google Jules',
  gemini: 'Gemini CLI / Code Assist',
  'amazon-q': 'Amazon Q Developer',
  cody: 'Sourcegraph Cody',
  tabnine: 'Tabnine',
  'other-agent': 'Unrecognized agent identity',
};

export default function AgentsPage() {
  const units = orgUnits();
  const agents = agentLeaderboard(units);
  const humanUnits = units.filter((u) => u.attribution.kind === 'human');
  const agentUnits = units.filter((u) => u.attribution.kind === 'agent');

  const totalAgentBill = agents.reduce((a, r) => a + r.billMid, 0);
  const totalAgentLines = agents.reduce((a, r) => a + r.added, 0);

  const reworkData = agents
    .filter((a) => a.rework30 !== null)
    .map((a) => ({ label: a.label, rework: Math.round((a.rework30 as number) * 1000) / 10 }))
    .sort((a, b) => b.rework - a.rework);

  const perAgent = new Map<string, { label: string; repos: Map<string, number>; horizons: Record<string, number | null>; units: number }>();
  for (const { repo, unit } of allUnits()) {
    if (unit.attribution.kind !== 'agent' || !unit.attribution.agent) continue;
    const key = unit.attribution.agent;
    const entry = perAgent.get(key) ?? { label: unit.attribution.agentLabel ?? key, repos: new Map(), horizons: {}, units: 0 };
    entry.units += 1;
    entry.repos.set(repoShortName(repo), (entry.repos.get(repoShortName(repo)) ?? 0) + 1);
    perAgent.set(key, entry);
  }
  for (const key of perAgent.keys()) {
    const list = agentUnits.filter((u) => u.attribution.agent === key);
    const h: Record<string, number | null> = {};
    for (const k of HORIZON_KEYS) h[k] = poolRework(list, k);
    perAgent.get(key)!.horizons = h;
  }

  const humanMra = weightedMrs(humanUnits);

  return (
    <div className="space-y-8">
      <PageHeader
        kicker="Agents"
        title="Which agents create the most follow-up work?"
        description="Every merged change is attributed with deterministic rules — commit trailers, bot identities, generator signatures, merged-branch prefixes, and provider labels — and every classification lists its evidence."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Agents detected" value={String(agents.length)} sub={`${agentUnits.length} attributed changes`} />
        <MetricCard
          label="Agent bill / month"
          value={money(totalAgentBill)}
          sub={`${pct(orgUnits().length ? agentUnits.length / orgUnits().length : null, 0)} of changes are agent-attributed`}
          info="Sum of cohort-amortized bills for agent-attributed changes across all repositories."
        />
        <MetricCard
          label="Agent-added lines"
          value={totalAgentLines.toLocaleString()}
          sub={`${pct(totalAgentLines + humanUnits.reduce((a, u) => a + u.size.added, 0) ? totalAgentLines / (totalAgentLines + humanUnits.reduce((a, u) => a + u.size.added, 0)) : null, 0)} of all added lines`}
        />
        <MetricCard
          label="Human baseline MRS"
          value={num(humanMra, 1)}
          sub="for comparison against agent scores"
          info="Line-weighted mean Maintenance Risk Score over human-attributed changes. Same formula, same anchors, same window."
        />
      </div>

      <div className="card overflow-hidden">
        <div className="px-5 pb-3 pt-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Agent leaderboard</h2>
          <p className="mt-0.5 text-xs text-muted">
            Ratios are pooled across all agent changes for an agent: lines reworked ÷ lines added, not an average of per-change percentages.
          </p>
        </div>
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[920px] text-sm">
            <thead>
              <tr className="bg-surface-2 text-left">
                <th className="px-5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Agent</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Changes</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Lines added</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Share of agent lines</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">30d rework</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Reverts</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Findings / KLOC</th>
                <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">MRS</th>
                <th className="px-5 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-muted">Bill / mo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {agents.map((a) => (
                <tr key={a.agent} id={a.agent} className="scroll-mt-6 hover:bg-surface-2/60">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-2 font-medium text-ink">
                      <Bot className="h-4 w-4 text-accent" /> {a.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">{AGENT_DESC[a.agent] ?? a.agent}</div>
                  </td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{a.units}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{a.added.toLocaleString()}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(totalAgentLines ? a.added / totalAgentLines : null, 1)}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(a.rework30)}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(a.revertRate)}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{num(a.findingsPerKloc, 1)}</td>
                  <td className="px-3 py-3 text-right">
                    <MrsBadge value={a.mrs} showBand={false} />
                  </td>
                  <td className="tnum px-5 py-3 text-right font-semibold text-ink">{money(a.billMid)}</td>
                </tr>
              ))}
              {humanUnits.length ? (
                <tr className="bg-surface-2/50">
                  <td className="px-5 py-3">
                    <div className="font-medium text-ink">Humans (baseline)</div>
                    <div className="mt-0.5 text-[11px] text-muted">Absence of agent signal, medium confidence</div>
                  </td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{humanUnits.length}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{humanUnits.reduce((x, u) => x + u.size.added, 0).toLocaleString()}</td>
                  <td className="tnum px-3 py-3 text-right text-muted">—</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(poolRework(humanUnits, '30d'))}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{pct(revertRate(humanUnits))}</td>
                  <td className="tnum px-3 py-3 text-right text-ink-2">{num(poolFindingsPerKloc(humanUnits), 1)}</td>
                  <td className="px-3 py-3 text-right">
                    <MrsBadge value={humanMra} showBand={false} />
                  </td>
                  <td className="tnum px-5 py-3 text-right font-medium text-ink">{money(humanUnits.reduce((x, u) => x + (u.bill ? u.bill.mid : 0), 0) * ORG_MONTHLY_FACTOR)}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">Rework rate by agent</h2>
          <p className="mt-0.5 mb-4 text-xs text-muted">Share of lines added that were no longer present 30 days after merge. Maturing agents with no 30-day data are omitted.</p>
          {reworkData.length ? (
            <ReworkBars data={reworkData} height={Math.max(180, reworkData.length * 46)} />
          ) : (
            <p className="py-8 text-sm text-muted">No matured agent changes yet.</p>
          )}
        </div>
        <div className="card p-5">
          <h2 className="text-[15px] font-semibold tracking-tight text-ink">How attribution works</h2>
          <ol className="mt-3 space-y-2.5 text-[13px] leading-relaxed text-ink-2">
            {[
              'Commit trailers such as Co-authored-by or Generated-by that match a known agent identity.',
              'Bot or agent author identity in the author name or email (for example cursoragent@cursor.com).',
              'Generator signature lines inside the commit message.',
              'Branch prefix of the merged pull request — copilot/, cursor/, codex/, devin/, claude/, aider/, sweep/, jules/.',
              'Labels supplied by the GitHub integration such as ai-generated or copilot.',
              'No signal at all → classified human at medium confidence. Absence-based decisions are always labelled as such.',
            ].map((rule, i) => (
              <li key={i} className="flex gap-3">
                <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted">{i + 1}</span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex gap-2 rounded-lg border border-line bg-surface-2/60 p-3 text-xs leading-relaxed text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Human edits to an agent change keep the change attributed to the agent and set <span className="font-mono">humanTouched</span>. Every classification lists the exact rules that fired, so any row can be audited in the change view or via <Link href="/dashboard/methodology" className="text-accent underline">the methodology</Link>.
            </span>
          </p>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-[15px] font-semibold tracking-tight text-ink">Agent profiles</h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {agents.map((a) => {
            const extra = perAgent.get(a.agent);
            return (
              <div key={a.agent} id={`profile-${a.agent}`} className="card scroll-mt-6 p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-ink">
                      <Bot className="h-4 w-4 text-accent" /> {a.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">{AGENT_DESC[a.agent] ?? a.agent}</div>
                  </div>
                  <MrsBadge value={a.mrs} showBand={false} />
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <dt className="text-muted">Changes</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{a.units} across {extra?.repos.size ?? 0} repo{extra?.repos.size === 1 ? '' : 's'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Lines added</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{a.added.toLocaleString()}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">30-day rework</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{pct(a.rework30)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Reverted within 30d</dt>
                    <dd className="tnum mt-0.5 font-medium text-ink">{pct(a.revertRate)}</dd>
                  </div>
                </dl>
                <div className="mt-4 border-t border-line pt-3">
                  <div className="kicker mb-2">Rework by horizon</div>
                  <div className="grid grid-cols-5 gap-1.5">
                    {HORIZON_KEYS.map((k) => (
                      <div key={k} className="rounded-md border border-line bg-surface-2/60 px-1.5 py-2 text-center">
                        <div className="text-[10px] text-muted">{k}</div>
                        <div className="tnum mt-0.5 text-xs font-medium text-ink-2">{pct(extra?.horizons[k] ?? null, 0)}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {extra ? [...extra.repos.entries()].map(([repo, count]) => (
                    <span key={repo} className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[11px] text-ink-2">
                      {repo} · {count}
                    </span>
                  )) : null}
                </div>
                <div className="tnum mt-4 text-xs text-muted">
                  Estimated bill <span className="font-semibold text-ink">{money(a.billMid)}</span>/mo · {num(a.findingsPerKloc, 1)} findings/KLOC
                </div>
              </div>
            );
          })}
        </div>
      </div>

    </div>
  );
}
