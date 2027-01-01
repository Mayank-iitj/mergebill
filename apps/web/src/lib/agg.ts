import type { AgentRow, HorizonKey, RepoReport, UnitMetrics } from '@mergebill/engine';
import { repos as allRepos, slugOf, repoShortName, ORG_WINDOW_MONTHS, ORG_MONTHLY_FACTOR } from './data';

export const HORIZON_KEYS: HorizonKey[] = ['7d', '30d', '90d', '180d', '365d'];

type Kind = 'agent' | 'human';

function ofKind(units: UnitMetrics[], kind: Kind): UnitMetrics[] {
  return units.filter((u) => u.attribution.kind === kind);
}

export function poolSurvival(units: UnitMetrics[], horizon: HorizonKey, kind?: Kind): number | null {
  const list = (kind ? ofKind(units, kind) : units).filter((u) => u.survival[horizon] !== null);
  let surviving = 0;
  let added = 0;
  for (const u of list) {
    const s = u.survival[horizon] as number;
    surviving += s * u.size.added;
    added += u.size.added;
  }
  return added > 0 ? surviving / added : null;
}

export function poolRework(units: UnitMetrics[], horizon: HorizonKey, kind?: Kind): number | null {
  const s = poolSurvival(units, horizon, kind);
  return s === null ? null : 1 - s;
}

export function revertRate(units: UnitMetrics[], kind?: Kind): number | null {
  const list = (kind ? ofKind(units, kind) : units).filter((u) => u.reverted !== null);
  if (!list.length) return null;
  return list.filter((u) => u.reverted).length / list.length;
}

export function weightedMrs(units: UnitMetrics[], kind?: Kind): number | null {
  const list = (kind ? ofKind(units, kind) : units).filter((u) => u.mrs !== null);
  let sum = 0;
  let w = 0;
  for (const u of list) {
    sum += (u.mrs as number) * u.size.added;
    w += u.size.added;
  }
  return w > 0 ? sum / w : null;
}

export function poolFindingsPerKloc(units: UnitMetrics[], kind?: Kind): number | null {
  const list = kind ? ofKind(units, kind) : units;
  const added = list.reduce((a, u) => a + u.size.added, 0);
  if (!added) return null;
  const total = list.reduce((a, u) => a + u.hygiene.weightedFindings, 0);
  return (total / added) * 1000;
}

export function weightedDuplication(units: UnitMetrics[]): number | null {
  let sum = 0;
  let w = 0;
  for (const u of units) {
    if (u.duplication.afterPct === null) continue;
    sum += u.duplication.afterPct * u.size.added;
    w += u.size.added;
  }
  return w > 0 ? sum / w : null;
}

export interface OrgSummary {
  units: number;
  agentUnits: number;
  humanUnits: number;
  addedLines: number;
  agentAddedLines: number;
  humanAddedLines: number;
  /** Monthly run rate: sum of unit bills × monthlyFactor. */
  bill: { low: number; mid: number; high: number } | null;
  /** Raw sum of unit bills over the window (total labour, not monthly). */
  billWindowTotal: number | null;
  billHumanBaseline: number | null;
  mrs: { overall: number | null; agent: number | null; human: number | null };
  rework30: { agent: number | null; human: number | null };
  survival30: { agent: number | null; human: number | null };
  revertRate: { agent: number | null; human: number | null };
  findingsPerKloc: { agent: number | null; human: number | null };
  testCoverage: { agent: number | null; human: number | null };
  duplicationDensity: number | null;
  repoCount: number;
  windowMonths: number;
}

/**
 * Aggregate a set of units. `monthlyFactor` converts raw per-change bills into
 * a monthly run rate: 1 / windowMonths for a single cohort, or the org factor
 * that makes repo and workspace figures add up.
 */
export function summarizeUnits(
  units: UnitMetrics[],
  repoCount: number,
  monthlyFactor = 1,
  windowMonths?: number,
): OrgSummary {
  const agent = ofKind(units, 'agent');
  const human = ofKind(units, 'human');
  const billParts = units.reduce(
    (acc, u) => {
      if (!u.bill) return acc;
      acc.low += u.bill.low;
      acc.mid += u.bill.mid;
      acc.high += u.bill.high;
      acc.any = true;
      return acc;
    },
    { low: 0, mid: 0, high: 0, any: false },
  );
  const humanBill = human.reduce((acc, u) => (u.bill ? acc + u.bill.mid : acc), 0);
  const coverage = (list: UnitMetrics[]) => (list.length ? list.filter((u) => u.testsTouched).length / list.length : null);
  return {
    units: units.length,
    agentUnits: agent.length,
    humanUnits: human.length,
    addedLines: units.reduce((a, u) => a + u.size.added, 0),
    agentAddedLines: agent.reduce((a, u) => a + u.size.added, 0),
    humanAddedLines: human.reduce((a, u) => a + u.size.added, 0),
    bill: billParts.any
      ? {
          low: billParts.low * monthlyFactor,
          mid: billParts.mid * monthlyFactor,
          high: billParts.high * monthlyFactor,
        }
      : null,
    billWindowTotal: billParts.any ? billParts.mid : null,
    billHumanBaseline: human.some((u) => u.bill) ? humanBill * monthlyFactor : null,
    mrs: { overall: weightedMrs(units), agent: weightedMrs(units, 'agent'), human: weightedMrs(units, 'human') },
    rework30: { agent: poolRework(units, '30d', 'agent'), human: poolRework(units, '30d', 'human') },
    survival30: { agent: poolSurvival(units, '30d', 'agent'), human: poolSurvival(units, '30d', 'human') },
    revertRate: { agent: revertRate(units, 'agent'), human: revertRate(units, 'human') },
    findingsPerKloc: { agent: poolFindingsPerKloc(units, 'agent'), human: poolFindingsPerKloc(units, 'human') },
    testCoverage: { agent: coverage(agent), human: coverage(human) },
    duplicationDensity: weightedDuplication(units),
    repoCount,
    windowMonths: windowMonths ?? 0,
  };
}

export function orgUnits(): UnitMetrics[] {
  return allRepos.flatMap((r) => r.units);
}

export function orgSummary(): OrgSummary {
  // Monthly figures are the sum of the engine's per-repo monthly figures, so the
  // repository cards add up to the workspace total exactly.
  const s = summarizeUnits(orgUnits(), allRepos.length, ORG_MONTHLY_FACTOR, ORG_WINDOW_MONTHS);
  const withBill = allRepos.map((r) => r.summary.bill).filter((b): b is { low: number; mid: number; high: number } => b !== null);
  if (withBill.length) {
    s.bill = {
      low: withBill.reduce((a, b) => a + b.low, 0),
      mid: withBill.reduce((a, b) => a + b.mid, 0),
      high: withBill.reduce((a, b) => a + b.high, 0),
    };
  }
  const human = allRepos.reduce((a, r) => a + (r.summary.billHumanBaseline ?? 0), 0);
  s.billHumanBaseline = human > 0 ? human : null;
  return s;
}

export interface MonthlyRow {
  period: string;
  agentBillMid: number;
  humanBillMid: number;
  agentUnits: number;
  humanUnits: number;
  agentRework: number | null;
  humanRework: number | null;
}

export function monthlySeries(units: UnitMetrics[]): MonthlyRow[] {
  const groups = new Map<string, UnitMetrics[]>();
  for (const u of units) {
    const period = u.mergedAt.slice(0, 7);
    const arr = groups.get(period) ?? [];
    arr.push(u);
    groups.set(period, arr);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, list]) => {
      const agent = ofKind(list, 'agent');
      const human = ofKind(list, 'human');
      const bill = (xs: UnitMetrics[]) => xs.reduce((a, u) => a + (u.bill ? u.bill.mid : 0), 0);
      return {
        period,
        agentBillMid: Math.round(bill(agent)),
        humanBillMid: Math.round(bill(human)),
        agentUnits: agent.length,
        humanUnits: human.length,
        agentRework: poolRework(agent, '30d'),
        humanRework: poolRework(human, '30d'),
      };
    });
}

export interface SurvivalSeriesPoint {
  horizon: HorizonKey;
  label: string;
  agent: number | null;
  human: number | null;
  agentN: number;
  humanN: number;
}

export function survivalSeries(units: UnitMetrics[]): SurvivalSeriesPoint[] {
  return HORIZON_KEYS.map((horizon) => {
    const agent = poolSurvival(units, horizon, 'agent');
    const human = poolSurvival(units, horizon, 'human');
    return {
      horizon,
      label: horizon.replace('d', 'd'),
      agent: agent === null ? null : Math.round(agent * 1000) / 10,
      human: human === null ? null : Math.round(human * 1000) / 10,
      agentN: ofKind(units, 'agent').filter((u) => u.survival[horizon] !== null).length,
      humanN: ofKind(units, 'human').filter((u) => u.survival[horizon] !== null).length,
    };
  });
}

export interface AgentLeaderRow {
  agent: string;
  label: string;
  units: number;
  added: number;
  rework30: number | null;
  revertRate: number | null;
  mrs: number | null;
  findingsPerKloc: number | null;
  billMid: number;
}

export function agentLeaderboard(units: UnitMetrics[], monthlyFactor = ORG_MONTHLY_FACTOR): AgentLeaderRow[] {
  const groups = new Map<string, UnitMetrics[]>();
  for (const u of units) {
    if (u.attribution.kind !== 'agent' || !u.attribution.agent) continue;
    const key = u.attribution.agent;
    const arr = groups.get(key) ?? [];
    arr.push(u);
    groups.set(key, arr);
  }
  const rows: AgentLeaderRow[] = [];
  for (const [key, list] of groups) {
    const label = list[0].attribution.agentLabel ?? key;
    const billSum = list.reduce((a, u) => a + (u.bill ? u.bill.mid : 0), 0);
    rows.push({
      agent: key,
      label,
      units: list.length,
      added: list.reduce((a, u) => a + u.size.added, 0),
      rework30: poolRework(list, '30d'),
      revertRate: revertRate(list),
      mrs: weightedMrs(list),
      findingsPerKloc: poolFindingsPerKloc(list),
      billMid: billSum * monthlyFactor,
    });
  }
  rows.sort((a, b) => b.units - a.units || b.added - a.added);
  return rows;
}

export interface Insight {
  title: string;
  detail: string;
  tone: 'neutral' | 'warn' | 'good';
}

export function orgInsights(): Insight[] {
  const units = orgUnits();
  const s = orgSummary();
  const out: Insight[] = [];
  if (s.rework30.agent !== null) {
    const human = s.rework30.human;
    const ratio = human && human > 0 ? s.rework30.agent / human : null;
    out.push({
      title: `Agent code is reworked ${(s.rework30.agent * 100).toFixed(1)}% of the time within 30 days`,
      detail:
        human === null
          ? 'No matured human baseline in this window yet.'
          : `Human-authored code sits at ${(human * 100).toFixed(1)}%${ratio ? `, so agent changes are reworked about ${ratio.toFixed(1)}× as often` : ''}.`,
      tone: ratio && ratio > 2 ? 'warn' : 'neutral',
    });
  }
  const agents = agentLeaderboard(units);
  const riskiest = [...agents].filter((a) => a.mrs !== null).sort((a, b) => (b.mrs as number) - (a.mrs as number))[0];
  if (riskiest) {
    out.push({
      title: `${riskiest.label} has the highest Maintenance Risk Score at ${Math.round(riskiest.mrs as number)}`,
      detail: `${riskiest.units} merged changes, ${Math.round((riskiest.rework30 ?? 0) * 100)}% 30-day rework and ${riskiest.revertRate !== null ? Math.round(riskiest.revertRate * 100) : 0}% reverted within 30 days.`,
      tone: (riskiest.mrs as number) >= 50 ? 'warn' : 'neutral',
    });
  }
  if (s.bill) {
    const byRepo = allRepos
      .map((r) => ({ name: repoShortName(r), bill: r.summary.bill?.mid ?? 0 }))
      .sort((a, b) => b.bill - a.bill);
    const top = byRepo[0];
    if (top && s.bill.mid > 0) {
      out.push({
        title: `${top.name} drives ${Math.round((top.bill / s.bill.mid) * 100)}% of the maintenance bill`,
        detail: `${top.name} contributes $${Math.round(top.bill).toLocaleString()}/mo of the $${Math.round(s.bill.mid).toLocaleString()}/mo total across ${s.repoCount} repositories.`,
        tone: 'neutral',
      });
    }
  }
  if (s.findingsPerKloc.agent !== null && s.findingsPerKloc.human !== null) {
    out.push({
      title: `Agent changes add ${s.findingsPerKloc.agent.toFixed(1)} hygiene findings per 1,000 lines`,
      detail: `Human-authored changes add ${s.findingsPerKloc.human.toFixed(1)} per 1,000 lines (weighted pattern rules, test files excluded).`,
      tone: s.findingsPerKloc.agent > s.findingsPerKloc.human * 2 ? 'warn' : 'neutral',
    });
  }
  return out;
}

export function repoSlug(report: RepoReport): string {
  return slugOf(report);
}

/** Aggregate the monthly bill across every repo for the org chart. */
export function orgMonthlySeries(): MonthlyRow[] {
  return monthlySeries(orgUnits());
}

export interface FindingAgg {
  ruleId: string;
  message: string;
  weight: number;
  count: number;
  weighted: number;
  files: number;
}

export function findingsBreakdown(units: UnitMetrics[]): FindingAgg[] {
  const map = new Map<string, { agg: FindingAgg; files: Set<string> }>();
  for (const u of units) {
    for (const f of u.hygiene.findings) {
      const entry = map.get(f.ruleId) ?? {
        agg: { ruleId: f.ruleId, message: f.message, weight: f.weight, count: 0, weighted: 0, files: 0 },
        files: new Set<string>(),
      };
      entry.agg.count += 1;
      entry.agg.weighted += f.weight;
      entry.files.add(f.file);
      map.set(f.ruleId, entry);
    }
  }
  return [...map.values()]
    .map(({ agg, files }) => ({ ...agg, files: files.size }))
    .sort((a, b) => b.weighted - a.weighted || b.count - a.count);
}

/** True when the unit belongs to a repo report. Helper for building table rows. */
export function toPrRows(repo: RepoReport): Array<{
  sha: string;
  repoSlug: string;
  repoName: string;
  title: string;
  prNumber: number | null;
  kind: 'agent' | 'human' | 'unknown';
  agentLabel: string | null;
  confidence: string;
  added: number;
  deleted: number;
  files: number;
  mergedAt: string;
  rework30: number | null;
  reverted: boolean | null;
  mrs: number | null;
  billMid: number | null;
}> {
  const slug = slugOf(repo);
  const name = repoShortName(repo);
  return repo.units.map((u) => ({
    sha: u.sha,
    repoSlug: slug,
    repoName: name,
    title: u.title,
    prNumber: u.prNumber,
    kind: u.attribution.kind,
    agentLabel: u.attribution.agentLabel,
    confidence: u.attribution.confidence,
    added: u.size.added,
    deleted: u.size.deleted,
    files: u.size.filesChanged,
    mergedAt: u.mergedAt,
    rework30: u.rework['30d'],
    reverted: u.reverted,
    mrs: u.mrs,
    billMid: u.bill ? u.bill.mid : null,
  }));
}

export function correctiveTotals(units: UnitMetrics[]) {
  return units.reduce(
    (acc, u) => {
      acc.commits30d += u.corrective.commits30d;
      acc.fix += u.corrective.fixCommits;
      acc.refactor += u.corrective.refactorCommits;
      acc.revert += u.corrective.revertCommits;
      acc.other += u.corrective.otherCommits;
      acc.fixPerKloc += u.corrective.fixPerThousandLines ?? 0;
      return acc;
    },
    { commits30d: 0, fix: 0, refactor: 0, revert: 0, other: 0, fixPerKloc: 0 },
  );
}
