import {
  blameShas,
  diffNameStatus,
  fileExistsAt,
  firstParentAtOrBefore,
  git,
  readFileAt,
} from './git.js';
import type { HorizonMap, HorizonKey } from './types.js';
import { HORIZONS } from './types.js';

export interface SurvivalDeps {
  repoPath: string;
  nowEpoch: number;
  /** cache key -> result */
  blameCache: Map<string, string[]>;
  renameCache: Map<string, Map<string, string>>;
}

export function emptyHorizonMap(): HorizonMap {
  return { '7d': null, '30d': null, '90d': null, '180d': null, '365d': null };
}

/**
 * Map post-merge paths of a unit to their paths at a later snapshot, following renames.
 */
function mapRenamedPaths(
  deps: SurvivalDeps,
  mergeSha: string,
  snapshot: string,
  paths: string[],
): Map<string, string> {
  const key = `${mergeSha}|${snapshot}`;
  const cached = deps.renameCache.get(key);
  if (cached) return cached;
  const map = new Map<string, string>();
  const wip = diffNameStatus(deps.repoPath, mergeSha, snapshot, paths);
  const renames = new Map<string, string>();
  for (const e of wip) {
    if (e.status === 'R' && e.from && e.to) renames.set(e.from, e.to);
    if (e.status === 'D') map.set(e.from, '\u0000deleted');
  }
  for (const p of paths) {
    if (map.get(p) === '\u0000deleted') continue;
    map.set(p, renames.get(p) ?? p);
  }
  deps.renameCache.set(key, map);
  return map;
}

function blameAt(deps: SurvivalDeps, snapshot: string, path: string): string[] {
  const key = `${snapshot}|${path}`;
  const cached = deps.blameCache.get(key);
  if (cached) return cached;
  const result = blameShas(deps.repoPath, snapshot, path);
  deps.blameCache.set(key, result);
  return result;
}

export function isAncestor(repoPath: string, ancestor: string, descendant: string): boolean {
  if (ancestor === descendant) return true;
  return git(['merge-base', '--is-ancestor', ancestor, descendant], repoPath).ok;
}

export interface SurvivalOutcome {
  survival: HorizonMap;
  rework: HorizonMap;
  /** snapshot sha per horizon (null when immature) */
  snapshots: Partial<Record<HorizonKey, string | null>>;
}

/**
 * Compute line survival for a unit across every horizon using blame at the
 * first-parent snapshot at merge time + horizon days.
 */
export function computeSurvival(
  deps: SurvivalDeps,
  unit: { mergeSha: string; mergeEpoch: number; unitShas: Set<string>; added: number; paths: string[] },
): SurvivalOutcome {
  const survival = emptyHorizonMap();
  const rework = emptyHorizonMap();
  const snapshots: Partial<Record<HorizonKey, string | null>> = {};
  if (unit.added <= 0) return { survival, rework, snapshots };

  for (const { key, days } of HORIZONS) {
    const target = unit.mergeEpoch + days * 86400;
    if (target > deps.nowEpoch) {
      snapshots[key] = null;
      continue;
    }
    const snapshot = firstParentAtOrBefore(deps.repoPath, target);
    if (!snapshot || !isAncestor(deps.repoPath, unit.mergeSha, snapshot)) {
      snapshots[key] = null;
      continue;
    }
    snapshots[key] = snapshot;
    const mapping = mapRenamedPaths(deps, unit.mergeSha, snapshot, unit.paths);
    let surviving = 0;
    for (const p of unit.paths) {
      const finalPath = mapping.get(p) ?? p;
      if (finalPath === '\u0000deleted') continue;
      if (!fileExistsAt(deps.repoPath, snapshot, finalPath)) continue;
      const shas = blameAt(deps, snapshot, finalPath);
      for (const sha of shas) if (unit.unitShas.has(sha)) surviving += 1;
    }
    const ratio = Math.max(0, Math.min(1, surviving / unit.added));
    survival[key] = round4(ratio);
    rework[key] = round4(1 - ratio);
  }
  return { survival, rework, snapshots };
}

export function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

/** Blame a snapshot file and count lines attributed to a unit's commits. */
export function countUnitLinesAt(
  deps: SurvivalDeps,
  snapshot: string,
  path: string,
  unitShas: Set<string>,
): number {
  if (!fileExistsAt(deps.repoPath, snapshot, path)) return 0;
  const shas = blameAt(deps, snapshot, path);
  let n = 0;
  for (const s of shas) if (unitShas.has(s)) n += 1;
  return n;
}

export function readSnapshotFile(repoPath: string, snapshot: string, path: string): string | null {
  return readFileAt(repoPath, snapshot, path);
}
