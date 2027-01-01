import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { analyzeRepo } from '../src/analysis.js';
import type { RepoReport, UnitMetrics } from '../src/types.js';
import { FixtureRepo, lines } from './helpers/fixture.js';

vi.setConfig({ testTimeout: 120000, hookTimeout: 180000 });

const NOW = new Date('2027-01-01T00:00:00Z');
let repo: FixtureRepo;
let report: RepoReport;
let mergeC = '';

beforeAll(() => {
  repo = new FixtureRepo(NOW);

  repo.commit('chore: initial commit', { 'src/app.ts': lines('base', 20), 'README.md': '# Fixture\n' }, { daysAgo: 400 });

  // Unit A: Copilot-authored PR, then reworked by a human fix 10 days after merge.
  repo.branch('copilot/add-a');
  const aContent =
    lines('a', 30) + 'export function run() {\n  console.log("debug");\n  debugger;\n  return 1;\n}\n';
  repo.commit('Add feature module a', { 'src/a.ts': aContent }, { daysAgo: 361, authorName: 'Copilot', authorEmail: 'copilot@github.com' });
  repo.checkout('main');
  repo.merge('copilot/add-a', 'Merge pull request #101 from acme/copilot/add-a', { daysAgo: 360 });
  repo.commit(
    'fix: trim debug code from module a',
    { 'src/a.ts': lines('a', 28) + 'export function run() {\n  return 1;\n}\n' },
    { daysAgo: 350 },
  );

  // Unit B: Cursor co-author trailer, never touched again.
  repo.branch('cursor/feature-b');
  repo.commit(
    'Add feature b\n\nCo-authored-by: Cursor <cursoragent@cursor.com>',
    { 'src/b.ts': lines('b', 50) },
    { daysAgo: 300 },
  );
  repo.checkout('main');
  repo.merge('cursor/feature-b', 'Merge pull request #102 from acme/cursor/feature-b', { daysAgo: 299 });

  // Unit C: Devin bot PR that gets reverted 5 days after merge.
  repo.branch('devin/fix-c');
  repo.commit(
    'Fix module c',
    { 'src/c.ts': lines('c', 25) },
    { daysAgo: 250, authorName: 'devin-ai-integration[bot]', authorEmail: 'devin-ai-integration[bot]@users.noreply.github.com' },
  );
  repo.checkout('main');
  mergeC = repo.merge('devin/fix-c', 'Merge pull request #103 from acme/devin/fix-c', { daysAgo: 249 });
  repo.commit(
    `Revert "Merge pull request #103 from acme/devin/fix-c"\n\nThis reverts commit ${mergeC}.`,
    { 'src/c.ts': null },
    { daysAgo: 244 },
  );

  // Unit D: plain human commit directly on main.
  repo.commit('feat: human module', { 'src/d.ts': lines('d', 60) }, { daysAgo: 150 });

  report = analyzeRepo(repo.dir, { months: 12, now: NOW });
}, 180000);

afterAll(() => {
  repo.cleanup();
});

function byPr(n: number): UnitMetrics {
  const u = report.units.find((x) => x.prNumber === n);
  if (!u) throw new Error(`unit for PR #${n} not found`);
  return u;
}

describe('end-to-end analysis on a fixture repository', () => {
  it('finds all four units in the window', () => {
    expect(report.units).toHaveLength(4);
    expect(report.repo.defaultBranch).toBe('main');
  });

  it('attributes the Copilot PR by author identity with high confidence', () => {
    const a = byPr(101);
    expect(a.attribution.kind).toBe('agent');
    expect(a.attribution.agent).toBe('copilot');
    expect(a.attribution.confidence).toBe('high');
    expect(a.attribution.evidence.some((e) => e.rule === 'author-email')).toBe(true);
    expect(a.attribution.humanTouched).toBe(false);
    expect(a.agentBranch).toBe('copilot/add-a');
  });

  it('computes horizon-dependent survival and rework for the reworked PR', () => {
    const a = byPr(101);
    expect(a.size.added).toBe(35);
    // Before the human fix (10 days after merge) nothing was reworked yet.
    expect(a.rework['7d']).toBeCloseTo(0, 4);
    // 31 of 35 lines still present at 30 and 90 days: the two deleted consts,
    // console.log and debugger are gone; unchanged context lines stay attributed to the branch.
    expect(a.rework['30d']).toBeCloseTo(4 / 35, 4);
    expect(a.survival['30d']).toBeCloseTo(31 / 35, 4);
    expect(a.rework['90d']).toBeCloseTo(4 / 35, 4);
    // 180 days is still inside the 12-month window and after the fix.
    expect(a.rework['180d']).toBeCloseTo(4 / 35, 4);
  });

  it('counts the human fix within 30 days as corrective maintenance', () => {
    const a = byPr(101);
    expect(a.corrective.fixCommits).toBeGreaterThanOrEqual(1);
    expect(a.corrective.fixPerThousandLines).not.toBeNull();
    expect(a.reverted).toBe(false);
  });

  it('records hygiene findings and their 90-day persistence', () => {
    const a = byPr(101);
    const ids = a.hygiene.findings.map((f) => f.ruleId).sort();
    expect(ids).toEqual(['console-log', 'debugger']);
    expect(a.hygiene.weightedFindings).toBe(4);
    expect(a.hygiene.persistenceRate).toBe(0);
    expect(a.hygiene.stillOpenAt90d).toBe(0);
  });

  it('produces a valid MRS and bill for mature units', () => {
    const a = byPr(101);
    expect(a.mrs).not.toBeNull();
    expect(a.mrs!).toBeGreaterThanOrEqual(0);
    expect(a.mrs!).toBeLessThanOrEqual(100);
    expect(a.mrsComponents!.stability).toBeGreaterThan(0);
    expect(a.bill).not.toBeNull();
    expect(a.bill!.mid).toBeGreaterThan(0);
    expect(a.bill!.low).toBeLessThan(a.bill!.mid);
    expect(a.bill!.high).toBeGreaterThan(a.bill!.mid);
    expect(a.reworkLines30d).toBeCloseTo(4, 0);
  });

  it('attributes the Cursor trailer PR and sees its lines survive untouched', () => {
    const b = byPr(102);
    expect(b.attribution.agent).toBe('cursor');
    expect(b.attribution.confidence).toBe('high');
    expect(b.survival['30d']).toBeCloseTo(1, 4);
    expect(b.rework['30d']).toBeCloseTo(0, 4);
    expect(b.reverted).toBe(false);
    expect(b.hygiene.findingsIntroduced).toBe(0);
  });

  it('detects the Devin PR and the revert within 30 days', () => {
    const c = byPr(103);
    expect(c.attribution.agent).toBe('devin');
    expect(c.attribution.confidence).toBe('high');
    expect(c.reverted).toBe(true);
    expect(c.revertSha).toBeTruthy();
    expect(c.revertedAt).toBeTruthy();
    // The file was deleted 5 days after merge, so 7-day survival is zero.
    expect(c.survival['7d']).toBeCloseTo(0, 4);
    expect(c.rework['7d']).toBeCloseTo(1, 4);
  });

  it('classifies an unsigned direct commit as human', () => {
    const d = report.units.find((u) => u.title === 'feat: human module')!;
    expect(d).toBeTruthy();
    expect(d.attribution.kind).toBe('human');
    expect(d.mergeStyle).toBe('squash-or-direct');
    expect(d.survival['30d']).toBeCloseTo(1, 4);
  });

  it('aggregates the summary correctly', () => {
    const s = report.summary;
    expect(s.agentUnits).toBe(3);
    expect(s.humanUnits).toBe(1);
    expect(s.unknownUnits).toBe(0);
    expect(s.addedLines).toBe(35 + 50 + 25 + 60);
    expect(s.survival30d.human).toBeCloseTo(1, 4);
    expect(s.survival30d.agent).not.toBeNull();
    expect(s.survival30d.agent!).toBeGreaterThan(0.5);
    expect(s.survival30d.agent!).toBeLessThan(1);
    expect(s.reworkRate30d.agent!).toBeGreaterThan(0.2);
    expect(s.mrs.agent).not.toBeNull();
    expect(s.mrs.human).not.toBeNull();
    expect(s.bill).not.toBeNull();
    expect(s.bill!.mid).toBeGreaterThan(0);
    expect(s.billHumanBaseline).not.toBeNull();
    expect(s.duplicationDensity).not.toBeNull();
    expect(s.findingsPerKloc.agent!).toBeGreaterThan(0);
    expect(s.testCoverageProxy.human).toBe(0);
    expect(s.windowMonths).toBeGreaterThan(0);
  });

  it('builds survival points for every horizon', () => {
    expect(report.survival).toHaveLength(5);
    const p30 = report.survival.find((p) => p.horizon === '30d')!;
    expect(p30.agent).not.toBeNull();
    expect(p30.human).toBeCloseTo(1, 4);
    expect(p30.agentN).toBe(3);
    expect(p30.humanN).toBe(1);
  });

  it('ranks all three agents in the leaderboard', () => {
    const labels = report.agents.map((a) => a.label);
    expect(labels).toContain('GitHub Copilot');
    expect(labels).toContain('Cursor');
    expect(labels).toContain('Devin');
    for (const row of report.agents) {
      expect(row.units).toBeGreaterThan(0);
      expect(row.added).toBeGreaterThan(0);
    }
  });

  it('produces monthly cohorts with a positive bill', () => {
    expect(report.monthly.length).toBeGreaterThanOrEqual(4);
    const totalAgent = report.monthly.reduce((a, m) => a + m.agentBillMid, 0);
    expect(totalAgent).toBeGreaterThan(0);
    for (const m of report.monthly) {
      expect(m.agentUnits + m.humanUnits).toBeGreaterThan(0);
    }
  });

  it('is deterministic across runs', () => {
    const second = analyzeRepo(repo.dir, { months: 12, now: NOW });
    expect(JSON.stringify(second.units)).toBe(JSON.stringify(report.units));
    expect(JSON.stringify(second.summary)).toBe(JSON.stringify(report.summary));
  });

  it('respects the maxUnits cap by taking the newest units', () => {
    const capped = analyzeRepo(repo.dir, { months: 12, now: NOW, maxUnits: 2 });
    expect(capped.units).toHaveLength(2);
    const titles = capped.units.map((u) => u.title).join(' | ');
    expect(titles).toContain('human module');
  });

  it('honours a custom cost configuration in the bill', () => {
    const doubled = analyzeRepo(repo.dir, { months: 12, now: NOW, config: { hourlyRate: 170 } });
    const a1 = report.units.find((u) => u.prNumber === 101)!;
    const a2 = doubled.units.find((u) => u.prNumber === 101)!;
    expect(a2.bill!.mid).toBeCloseTo(a1.bill!.mid * 2, 1);
  });
});
