import raw from '@/data/demo.json';
import type { RepoReport, UnitMetrics } from '@mergebill/engine';

export interface OrgInfo {
  name: string;
  slug: string;
  plan: string;
  members: number;
  hourlyRate: number;
  minutesPerLine: number;
  currency: string;
}

export interface MethodologyDoc {
  engineVersion: string;
  horizonDays: Record<string, number>;
  mrsWeights: { stability: number; correctness: number; structure: number; review: number };
  anchors: Record<string, number>;
  bill: { formula: string; range: [number, number, number]; reworkLineDefinition: string; revertLineDefinition: string };
  attribution: { order: string[]; note: string };
  metrics: Record<string, string>;
}

export interface DemoData {
  org: OrgInfo;
  generatedAt: string;
  analyzedAt: string;
  note: string;
  repos: RepoReport[];
  methodology: MethodologyDoc;
}

export const demo = raw as unknown as DemoData;
export const repos: RepoReport[] = demo.repos;
export const methodology: MethodologyDoc = demo.methodology;

// ---------------------------------------------------------------------------
// Org-level billing basis.
//
// A unit's `bill` is the labour already spent reworking or reverting that one
// change. A repository's `summary.bill` (from the engine) is that total divided
// by its window length in months, i.e. a monthly run rate. Org-level monthly
// figures are the sum of repository monthly figures; the factor below maps a
// raw sum of unit bills onto that monthly basis so every surface agrees.
// ---------------------------------------------------------------------------
const orgUnitList = repos.flatMap((r) => r.units);

/** Raw sum of per-change bills across the workspace (total labour over each repository's window, not monthly). */
export const ORG_RAW_BILL_TOTAL = orgUnitList.reduce((a, u) => a + (u.bill ? u.bill.mid : 0), 0);

/** Sum of repository monthly bills: the workspace monthly run rate (what the repository cards add up to). */
export const ORG_MONTHLY_BILL = repos.reduce((a, r) => a + (r.summary.bill?.mid ?? 0), 0);

/**
 * Effective amortisation window of the workspace in months: window total / monthly bill.
 * Each repository divides by its own window (11.3, 11.3 and 11.4 months here), so this is the
 * raw-weighted average of those windows. It is the divisor that reproduces the workspace bill.
 */
export const ORG_WINDOW_MONTHS = ORG_MONTHLY_BILL > 0 ? ORG_RAW_BILL_TOTAL / ORG_MONTHLY_BILL : 1;

/** Multiplier that converts a raw sum of per-change bills into the workspace monthly run rate. */
export const ORG_MONTHLY_FACTOR = 1 / ORG_WINDOW_MONTHS;

export function slugOf(report: RepoReport): string {
  return report.repo.name.split('/').pop() ?? report.repo.name;
}

export function repoOwner(report: RepoReport): string {
  return report.repo.name.includes('/') ? report.repo.name.split('/')[0] : 'acme';
}

export function repoShortName(report: RepoReport): string {
  return slugOf(report);
}

export function getRepo(slug: string): RepoReport | undefined {
  return repos.find((r) => slugOf(r) === slug);
}

export interface UnitWithRepo {
  repo: RepoReport;
  unit: UnitMetrics;
}

export function allUnits(): UnitWithRepo[] {
  return repos.flatMap((repo) => repo.units.map((unit) => ({ repo, unit })));
}

export function getUnit(slug: string, sha: string): UnitWithRepo | undefined {
  const repo = getRepo(slug);
  if (!repo) return undefined;
  const unit = repo.units.find((u) => u.sha === sha);
  return unit ? { repo, unit } : undefined;
}

export function findUnitAnywhere(sha: string): UnitWithRepo | undefined {
  for (const repo of repos) {
    const unit = repo.units.find((u) => u.sha === sha);
    if (unit) return { repo, unit };
  }
  return undefined;
}
