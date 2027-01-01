import {
  commitFiles,
  currentBranch,
  diffAddedLines,
  diffNameStatus,
  diffNumstat,
  headSha,
  isGitRepo,
  logFirstParent,
  logRange,
  readFileAt,
  repoRoot,
  type RawCommit,
} from './git.js';
import { attributeUnit, parseMergeSubject } from './attribution.js';
import { cyclomaticComplexity, lineCount } from './complexity.js';
import { duplicationOf } from './duplication.js';
import { scanAddedLines } from './hygiene.js';
import { isAnalyzableSource, isTestFile, isVendorOrGenerated, languageOf } from './language.js';
import { DEFAULT_CONFIG, ENGINE_VERSION, METHODOLOGY } from './methodology.js';
import { computeMrs, pooledRatio, round1, round2, unitBill, weightedMean } from './score.js';
import { computeSurvival, emptyHorizonMap, type SurvivalDeps } from './survival.js';
import { HORIZONS } from './types.js';
import type {
  AgentRow,
  AnalyzeOptions,
  Attribution,
  ChangedFile,
  CohortRow,
  CostConfig,
  HorizonKey,
  RepoReport,
  RepoSummary,
  SurvivalPoint,
  UnitMetrics,
} from './types.js';

const DAY = 86400;

interface PendingUnit {
  sha: string;
  mergeSha: string;
  parent: string;
  mergeEpoch: number;
  unitShas: string[];
  commits: RawCommit[];
  subject: string;
  prNumber: number | null;
  agentBranch: string | null;
  attribution: Attribution;
  files: ChangedFile[];
  added: number;
  deleted: number;
  mergeStyle: 'merge' | 'squash-or-direct';
  timeToMergeHours: number | null;
  testsTouched: boolean;
}

export function analyzeRepo(inputPath: string, options: AnalyzeOptions = {}): RepoReport {
  if (!isGitRepo(inputPath)) throw new Error(`Not a git repository: ${inputPath}`);
  const repoPath = repoRoot(inputPath);
  const branch = currentBranch(repoPath);
  const head = headSha(repoPath);
  const now = options.now ?? new Date();
  const nowEpoch = Math.floor(now.getTime() / 1000);
  const months = options.months ?? 12;
  const config: CostConfig = { ...DEFAULT_CONFIG, ...options.config };
  const windowStartEpoch = nowEpoch - Math.round(months * 30.44 * DAY);

  // First-parent history covering the analysis window (plus a small pad for --since boundary).
  const sinceIso = new Date((windowStartEpoch - DAY) * 1000).toISOString().replace(/\.\d+Z$/, 'Z');
  const fpAll = logFirstParent(repoPath, `--since=${sinceIso}`).filter((c) => c.timestamp <= nowEpoch);
  const fpAfterWindow = fpAll.filter((c) => c.timestamp >= windowStartEpoch);

  // Revert lookup map over the full loaded first-parent history.
  const revertTargets: { target: string; revertSha: string; epoch: number; subject: string }[] = [];
  for (const c of fpAll) {
    const m = /This reverts commit ([0-9a-f]{7,40})/i.exec(c.body) ?? /This reverts commit ([0-9a-f]{7,40})/i.exec(c.subject);
    if (m) revertTargets.push({ target: m[1].toLowerCase(), revertSha: c.sha, epoch: c.timestamp, subject: c.subject });
  }

  const commitFilesCache = new Map<string, string[]>();
  const getCommitFiles = (sha: string): string[] => {
    let v = commitFilesCache.get(sha);
    if (!v) {
      v = commitFiles(repoPath, sha);
      commitFilesCache.set(sha, v);
    }
    return v;
  };

  // Phase 1: enumerate units with cheap metadata.
  const pending: PendingUnit[] = [];
  for (const c of fpAfterWindow) {
    const isMerge = c.parents.length >= 2;
    const parent = isMerge ? c.parents[0] : `${c.sha}^`;
    if (!isMerge && c.parents.length === 0) continue; // root commit

    let rawFiles: { path: string; added: number; deleted: number; binary: boolean }[] = [];
    let commits: RawCommit[] = [c];
    let unitShas: string[] = [c.sha];

    if (isMerge) {
      rawFiles = diffNumstat(repoPath, parent, c.sha);
      const rangeCommits = logRange(repoPath, `${parent}..${c.sha}`);
      commits = rangeCommits.length ? rangeCommits : [c];
      unitShas = commits.map((x) => x.sha);
      if (!unitShas.includes(c.sha)) unitShas.push(c.sha);
    } else {
      rawFiles = diffNumstat(repoPath, parent, c.sha);
    }

    const files: ChangedFile[] = rawFiles
      .filter((f) => !f.binary)
      .map((f) => ({
        path: f.path,
        added: f.added,
        deleted: f.deleted,
        binary: f.binary,
        language: languageOf(f.path),
      }));
    const added = files.reduce((a, f) => a + f.added, 0);
    const deleted = files.reduce((a, f) => a + f.deleted, 0);
    if (added === 0) continue;

    const mergeMeta = isMerge ? parseMergeSubject(c.subject) : { prNumber: null, branch: null };
    const attribution = attributeUnit({ commits, branch: mergeMeta.branch });
    const testsTouched = files.some((f) => isTestFile(f.path));
    const firstCommitEpoch = Math.min(...commits.map((x) => x.timestamp));
    const timeToMergeHours = isMerge ? Math.max(0, (c.timestamp - firstCommitEpoch) / 3600) : null;

    pending.push({
      sha: c.sha,
      mergeSha: c.sha,
      parent,
      mergeEpoch: c.timestamp,
      unitShas,
      commits,
      subject: c.subject,
      prNumber: mergeMeta.prNumber,
      agentBranch: mergeMeta.branch,
      attribution,
      files,
      added,
      deleted,
      mergeStyle: isMerge ? 'merge' : 'squash-or-direct',
      timeToMergeHours,
      testsTouched,
    });
  }

  // Newest-first cap, then restore chronological order for processing.
  const cap = options.maxUnits ?? 400;
  const selected = pending.slice(-cap);

  const deps: SurvivalDeps = {
    repoPath,
    nowEpoch,
    blameCache: new Map(),
    renameCache: new Map(),
  };

  // Phase 2: heavy per-unit metrics.
  const units: UnitMetrics[] = [];
  for (const u of selected) {
    const unitShaSet = new Set(u.unitShas);
    const paths = u.files.map((f) => f.path);

    // Rename map at merge time, for reading "before" content correctly.
    const parentPaths = new Map<string, string>();
    for (const e of diffNameStatus(repoPath, u.parent, u.sha, paths)) {
      if (e.status === 'R' && e.from && e.to) parentPaths.set(e.to, e.from);
    }

    // --- survival ---
    const outcome = computeSurvival(deps, {
      mergeSha: u.mergeSha,
      mergeEpoch: u.mergeEpoch,
      unitShas: unitShaSet,
      added: u.added,
      paths,
    });

    // --- revert ---
    const matured30 = nowEpoch >= u.mergeEpoch + 30 * DAY;
    let reverted: boolean | null = matured30 ? false : null;
    let revertedAt: string | null = null;
    let revertSha: string | null = null;
    for (const rt of revertTargets) {
      if (rt.epoch <= u.mergeEpoch) continue;
      const hit = u.unitShas.some((s) => s.startsWith(rt.target) || rt.target.startsWith(s.slice(0, rt.target.length)));
      if (!hit) continue;
      if (rt.epoch <= u.mergeEpoch + 30 * DAY) {
        reverted = true;
        revertedAt = new Date(rt.epoch * 1000).toISOString();
        revertSha = rt.revertSha;
        break;
      }
    }

    // --- corrective maintenance (file-level, 30d) ---
    const unitFileSet = new Set(paths);
    const corrective = { commits30d: 0, fixCommits: 0, refactorCommits: 0, revertCommits: 0, otherCommits: 0 };
    for (const c of fpAll) {
      if (c.timestamp <= u.mergeEpoch) continue;
      if (c.timestamp > u.mergeEpoch + 30 * DAY) break;
      if (unitShaSet.has(c.sha)) continue;
      const touched = getCommitFiles(c.sha);
      if (!touched.some((p) => unitFileSet.has(p))) continue;
      corrective.commits30d += 1;
      const kind = classifyCommitMessage(c.subject, c.body);
      if (kind === 'fix') corrective.fixCommits += 1;
      else if (kind === 'revert') corrective.revertCommits += 1;
      else if (kind === 'refactor') corrective.refactorCommits += 1;
      else corrective.otherCommits += 1;
    }
    const fixPerThousandLines = matured30 && u.added > 0 ? (corrective.fixCommits / u.added) * 1000 : null;

    // --- complexity & duplication on touched source files ---
    const beforeFiles: { path: string; content: string }[] = [];
    const afterFiles: { path: string; content: string }[] = [];
    let complexityBefore = 0;
    let complexityAfter = 0;
    let afterSourceLines = 0;
    for (const f of u.files) {
      if (!isAnalyzableSource(f.path)) continue;
      const afterContent = readFileAt(repoPath, u.sha, f.path);
      if (afterContent === null) continue;
      const beforePath = parentPaths.get(f.path) ?? f.path;
      const beforeContent = readFileAt(repoPath, u.parent, beforePath) ?? '';
      const lang = languageOf(f.path);
      complexityBefore += cyclomaticComplexity(beforeContent, lang);
      complexityAfter += cyclomaticComplexity(afterContent, lang);
      afterSourceLines += lineCount(afterContent);
      beforeFiles.push({ path: beforePath, content: beforeContent });
      afterFiles.push({ path: f.path, content: afterContent });
    }
    const complexityDelta = complexityAfter - complexityBefore;
    const complexityPerKlocAfter = afterSourceLines > 0 ? round1((complexityAfter / afterSourceLines) * 1000) : null;
    const complexityDeltaPerKloc = afterSourceLines > 0 ? (complexityDelta / afterSourceLines) * 1000 : null;

    const dupBefore = duplicationOf(beforeFiles);
    const dupAfter = duplicationOf(afterFiles);
    const dupDelta =
      dupBefore.pct !== null && dupAfter.pct !== null ? round2(dupAfter.pct - dupBefore.pct) : null;

    // --- hygiene findings ---
    const addedLines = diffAddedLines(repoPath, u.parent, u.sha);
    const findings = scanAddedLines(addedLines);
    const weightedFindings = findings.reduce((a, f) => a + f.weight, 0);
    const perThousandLines = u.added > 0 ? (weightedFindings / u.added) * 1000 : 0;

    // findings still present at the 90-day snapshot
    let stillOpenAt90d: number | null = null;
    let persistenceRate: number | null = null;
    const snap90 = outcome.snapshots['90d'];
    if (snap90 && findings.length > 0) {
      const contentCache = new Map<string, Set<string> | null>();
      let still = 0;
      for (const f of findings) {
        let set = contentCache.get(f.file);
        if (set === undefined) {
          const content = readFileAt(repoPath, snap90, f.file);
          set = content === null ? null : new Set(content.split('\n').map((l) => l.trim()));
          contentCache.set(f.file, set);
        }
        if (set && set.has(f.excerpt)) still += 1;
      }
      stillOpenAt90d = still;
      persistenceRate = round2(still / findings.length);
    }

    // --- score & bill ---
    const rework30 = outcome.rework['30d'];
    const mrsResult = computeMrs({
      rework30,
      reverted,
      weightedFindingsPerKloc: perThousandLines,
      persistenceRate,
      duplicationDeltaPct: dupDelta,
      complexityDeltaPerKloc,
      added: u.added,
      commits: u.commits.length,
      timeToMergeHours: u.timeToMergeHours,
    });
    const bill = unitBill(u.added, rework30, reverted, config);

    units.push({
      id: u.sha,
      sha: u.sha,
      shas: u.unitShas,
      title: u.subject,
      authorName: u.commits[0].authorName,
      authorEmail: u.commits[0].authorEmail,
      agentBranch: u.agentBranch,
      prNumber: u.prNumber,
      mergedAt: new Date(u.mergeEpoch * 1000).toISOString(),
      ageDays: Math.round((nowEpoch - u.mergeEpoch) / DAY),
      commits: u.commits.length,
      mergeStyle: u.mergeStyle,
      timeToMergeHours: u.timeToMergeHours === null ? null : round1(u.timeToMergeHours),
      attribution: u.attribution,
      size: { added: u.added, deleted: u.deleted, filesChanged: u.files.length },
      files: u.files,
      testsTouched: u.testsTouched,
      survival: outcome.survival,
      rework: outcome.rework,
      reverted,
      revertedAt,
      revertSha,
      corrective: {
        ...corrective,
        fixPerThousandLines: fixPerThousandLines === null ? null : round2(fixPerThousandLines),
      },
      complexity: {
        before: complexityBefore,
        after: complexityAfter,
        delta: complexityDelta,
        perKlocAfter: complexityPerKlocAfter,
      },
      duplication: {
        beforePct: dupBefore.pct === null ? null : round2(dupBefore.pct),
        afterPct: dupAfter.pct === null ? null : round2(dupAfter.pct),
        deltaPct: dupDelta,
      },
      hygiene: {
        weightedFindings,
        findingsIntroduced: findings.length,
        perThousandLines: round2(perThousandLines),
        stillOpenAt90d,
        persistenceRate,
        findings,
      },
      mrs: mrsResult ? mrsResult.mrs : null,
      mrsComponents: mrsResult ? mrsResult.components : null,
      reworkLines30d: rework30 === null ? null : round1(u.added * rework30),
      bill,
    });
  }

  // Phase 3: aggregates.
  const summary = buildSummary(units, config, months, nowEpoch);
  const survival = buildSurvival(units);
  const agents = buildAgents(units, config, summary.windowMonths);
  const monthly = buildMonthly(units, summary.windowMonths);

  return {
    schemaVersion: 1,
    engineVersion: ENGINE_VERSION,
    generatedAt: new Date(nowEpoch * 1000).toISOString(),
    repo: {
      name: repoPath.split('/').pop() ?? repoPath,
      path: repoPath,
      defaultBranch: branch,
      headSha: head,
      firstParentCommits: fpAfterWindow.length,
    },
    config,
    summary,
    survival,
    agents,
    monthly,
    units,
    methodology: METHODOLOGY,
  };
}

export function classifyCommitMessage(subject: string, body: string): 'fix' | 'revert' | 'refactor' | 'style' | 'other' {
  const s = subject.trim();
  if (/^(fix|bugfix|hotfix)(\(.+\))?!?:/i.test(s)) return 'fix';
  if (/^revert\b/i.test(s) || /This reverts commit [0-9a-f]{7,40}/i.test(body)) return 'revert';
  if (/^(refactor|perf)(\(.+\))?!?:/i.test(s)) return 'refactor';
  if (/^style(\(.+\))?!?:/i.test(s)) return 'style';
  if (/\b(fix|fixes|fixed|bug|bugfix|hotfix|patch)\b/i.test(s)) return 'fix';
  if (/\b(refactor|cleanup|clean up)\b/i.test(s)) return 'refactor';
  return 'other';
}

function pooledSurvival(units: UnitMetrics[], horizon: HorizonKey): number | null {
  return pooledRatio(
    units
      .filter((u) => u.survival[horizon] !== null)
      .map((u) => ({ num: (u.survival[horizon] as number) * u.size.added, den: u.size.added })),
  );
}

function pooledRework(units: UnitMetrics[], horizon: HorizonKey): number | null {
  const s = pooledSurvival(units, horizon);
  return s === null ? null : 1 - s;
}

function revertRate(units: UnitMetrics[]): number | null {
  const eligible = units.filter((u) => u.reverted !== null);
  if (!eligible.length) return null;
  return eligible.filter((u) => u.reverted).length / eligible.length;
}

function weightedMrs(units: UnitMetrics[]): number | null {
  return weightedMean(
    units.filter((u) => u.mrs !== null).map((u) => ({ value: u.mrs as number, weight: u.size.added })),
  );
}

function pooledFindingsPerKloc(units: UnitMetrics[]): number | null {
  const totalAdded = units.reduce((a, u) => a + u.size.added, 0);
  if (!totalAdded) return null;
  const total = units.reduce((a, u) => a + u.hygiene.weightedFindings, 0);
  return round2((total / totalAdded) * 1000);
}

function pooledDuplication(units: UnitMetrics[]): number | null {
  return weightedMean(
    units
      .filter((u) => u.duplication.afterPct !== null)
      .map((u) => ({ value: u.duplication.afterPct as number, weight: u.size.added })),
  );
}

function cohortBill(units: UnitMetrics[], config: CostConfig, windowMonths: number): { low: number; mid: number; high: number } | null {
  const matured = units.filter((u) => u.rework['30d'] !== null);
  if (!matured.length) return null;
  let lines = 0;
  for (const u of matured) {
    const rw = (u.rework['30d'] as number) * u.size.added;
    const rv = u.reverted ? u.size.added : 0;
    lines += rw + rv;
  }
  const perMonth = ((lines * config.minutesPerLine * config.hourlyRate) / 60) / Math.max(1, windowMonths);
  return { low: round2(perMonth * 0.75), mid: round2(perMonth), high: round2(perMonth * 1.5) };
}

function buildSummary(
  units: UnitMetrics[],
  config: CostConfig,
  months: number,
  nowEpoch: number,
): RepoSummary {
  const agent = units.filter((u) => u.attribution.kind === 'agent');
  const human = units.filter((u) => u.attribution.kind === 'human');
  const unknown = units.filter((u) => u.attribution.kind === 'unknown');

  const sorted = [...units].sort((a, b) => Date.parse(a.mergedAt) - Date.parse(b.mergedAt));
  const earliest = sorted.length ? Date.parse(sorted[0].mergedAt) / 1000 : nowEpoch;
  const latest = sorted.length ? Date.parse(sorted[sorted.length - 1].mergedAt) / 1000 : nowEpoch;
  const spanDays = Math.max(1, Math.min(nowEpoch, latest + 30 * DAY) - earliest);
  const windowMonths = Math.max(1, round1(Math.min(months, spanDays / (30.44 * DAY))));

  const bill = cohortBill(units, config, windowMonths);
  const humanBill = cohortBill(human, config, windowMonths);

  return {
    units: units.length,
    agentUnits: agent.length,
    humanUnits: human.length,
    unknownUnits: unknown.length,
    unknownAttributionRate: units.length ? round2(unknown.length / units.length) : 0,
    addedLines: units.reduce((a, u) => a + u.size.added, 0),
    agentAddedLines: agent.reduce((a, u) => a + u.size.added, 0),
    humanAddedLines: human.reduce((a, u) => a + u.size.added, 0),
    reworkRate30d: { agent: pooledRework(agent, '30d'), human: pooledRework(human, '30d') },
    survival30d: { agent: pooledSurvival(agent, '30d'), human: pooledSurvival(human, '30d') },
    revertRate: { agent: revertRate(agent), human: revertRate(human) },
    mrs: {
      overall: weightedMrs(units),
      agent: weightedMrs(agent),
      human: weightedMrs(human),
    },
    bill: bill ? { low: bill.low, mid: bill.mid, high: bill.high } : null,
    billHumanBaseline: humanBill ? humanBill.mid : null,
    duplicationDensity: pooledDuplication(units),
    findingsPerKloc: {
      agent: pooledFindingsPerKloc(agent),
      human: pooledFindingsPerKloc(human),
    },
    testCoverageProxy: {
      agent: agent.length ? agent.filter((u) => u.testsTouched).length / agent.length : null,
      human: human.length ? human.filter((u) => u.testsTouched).length / human.length : null,
    },
    windowMonths,
    windowStart: sorted.length ? sorted[0].mergedAt : null,
    windowEnd: sorted.length ? sorted[sorted.length - 1].mergedAt : null,
  };
}

function buildSurvival(units: UnitMetrics[]): SurvivalPoint[] {
  const agent = units.filter((u) => u.attribution.kind === 'agent');
  const human = units.filter((u) => u.attribution.kind === 'human');
  return HORIZONS.map(({ key }) => ({
    horizon: key,
    agent: pooledSurvival(agent, key),
    human: pooledSurvival(human, key),
    agentN: agent.filter((u) => u.survival[key] !== null).length,
    humanN: human.filter((u) => u.survival[key] !== null).length,
  }));
}

function buildAgents(units: UnitMetrics[], config: CostConfig, windowMonths: number): AgentRow[] {
  const groups = new Map<string, { label: string; units: UnitMetrics[] }>();
  for (const u of units) {
    if (u.attribution.kind !== 'agent' || !u.attribution.agent) continue;
    const key = u.attribution.agent;
    const g = groups.get(key) ?? { label: u.attribution.agentLabel ?? key, units: [] };
    g.units.push(u);
    groups.set(key, g);
  }
  const rows: AgentRow[] = [];
  for (const [key, g] of groups) {
    const bill = cohortBill(g.units, config, windowMonths);
    rows.push({
      agent: key,
      label: g.label,
      units: g.units.length,
      added: g.units.reduce((a, u) => a + u.size.added, 0),
      reworkRate30d: pooledRework(g.units, '30d'),
      survival30d: pooledSurvival(g.units, '30d'),
      revertRate: revertRate(g.units),
      mrs: weightedMrs(g.units),
      weightedFindingsPerKloc: pooledFindingsPerKloc(g.units),
      billMid: bill ? bill.mid : 0,
    });
  }
  rows.sort((a, b) => b.units - a.units || b.added - a.added);
  return rows;
}

function buildMonthly(units: UnitMetrics[], _windowMonths: number): CohortRow[] {
  const groups = new Map<string, UnitMetrics[]>();
  for (const u of units) {
    const period = u.mergedAt.slice(0, 7);
    const arr = groups.get(period) ?? [];
    arr.push(u);
    groups.set(period, arr);
  }
  const rows: CohortRow[] = [];
  for (const [period, list] of [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    const agent = list.filter((u) => u.attribution.kind === 'agent');
    const human = list.filter((u) => u.attribution.kind === 'human');
    const billOf = (xs: UnitMetrics[]) =>
      xs.reduce((a, u) => a + (u.bill ? u.bill.mid : 0), 0);
    rows.push({
      period,
      agentUnits: agent.length,
      humanUnits: human.length,
      agentBillMid: round2(billOf(agent)),
      humanBillMid: round2(billOf(human)),
      agentAdded: agent.reduce((a, u) => a + u.size.added, 0),
      humanAdded: human.reduce((a, u) => a + u.size.added, 0),
      agentReworkRate: pooledRework(agent, '30d'),
      humanReworkRate: pooledRework(human, '30d'),
    });
  }
  return rows;
}

export { emptyHorizonMap };
