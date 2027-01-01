import { ANCHORS, MRS_WEIGHTS } from './methodology.js';
import type { CostConfig } from './types.js';

export function anchor(value: number, max: number): number {
  if (!Number.isFinite(value) || max <= 0) return 0;
  return Math.max(0, Math.min(100, (value / max) * 100));
}

export interface MrsInput {
  rework30: number | null;
  reverted: boolean | null;
  weightedFindingsPerKloc: number;
  persistenceRate: number | null;
  duplicationDeltaPct: number | null;
  complexityDeltaPerKloc: number | null;
  added: number;
  commits: number;
  timeToMergeHours: number | null;
}

export interface MrsResult {
  mrs: number;
  components: {
    stability: number | null;
    correctness: number | null;
    structure: number | null;
    review: number | null;
  };
}

export function computeMrs(input: MrsInput): MrsResult | null {
  // MRS is only defined once the 30-day rework horizon has matured.
  if (input.rework30 === null) return null;

  const stability = Math.min(
    100,
    0.7 * anchor(input.rework30, ANCHORS.reworkRate30d) + 0.3 * (input.reverted ? 100 : 0),
  );

  const baseCorrectness = anchor(input.weightedFindingsPerKloc, ANCHORS.findingsPerKloc);
  const correctness =
    input.persistenceRate === null
      ? baseCorrectness
      : 0.6 * baseCorrectness + 0.4 * Math.max(0, Math.min(100, input.persistenceRate * 100));

  const structParts: number[] = [];
  if (input.duplicationDeltaPct !== null) {
    structParts.push(anchor(Math.max(0, input.duplicationDeltaPct), ANCHORS.duplicationDeltaPct));
  }
  if (input.complexityDeltaPerKloc !== null) {
    structParts.push(anchor(Math.max(0, input.complexityDeltaPerKloc), ANCHORS.complexityDeltaPerKloc));
  }
  const structure = structParts.length
    ? structParts.reduce((a, b) => a + b, 0) / structParts.length
    : null;

  const reviewParts: { value: number; weight: number }[] = [
    { value: anchor(input.added, ANCHORS.prSizeAdded), weight: 0.5 },
    { value: anchor(input.commits, ANCHORS.commitsPerPr), weight: 0.25 },
  ];
  if (input.timeToMergeHours !== null) {
    reviewParts.push({ value: anchor(input.timeToMergeHours, ANCHORS.timeToMergeHours), weight: 0.25 });
  }
  const reviewWeight = reviewParts.reduce((a, p) => a + p.weight, 0);
  const review = reviewParts.reduce((a, p) => a + p.value * p.weight, 0) / reviewWeight;

  const components: { value: number | null; weight: number }[] = [
    { value: stability, weight: MRS_WEIGHTS.stability },
    { value: correctness, weight: MRS_WEIGHTS.correctness },
    { value: structure, weight: MRS_WEIGHTS.structure },
    { value: review, weight: MRS_WEIGHTS.review },
  ];
  const totalWeight = components.reduce((a, c) => a + (c.value === null ? 0 : c.weight), 0);
  const total = components.reduce((a, c) => a + (c.value === null ? 0 : c.value * c.weight), 0);
  const mrs = totalWeight > 0 ? total / totalWeight : null;

  return {
    mrs: round1(mrs ?? 0),
    components: {
      stability: round1(stability),
      correctness: round1(correctness),
      structure: structure === null ? null : round1(structure),
      review: round1(review),
    },
  };
}

export interface UnitBill {
  low: number;
  mid: number;
  high: number;
}

export function unitBill(
  added: number,
  rework30: number | null,
  reverted: boolean | null,
  config: CostConfig,
): UnitBill | null {
  if (rework30 === null) return null;
  const reworkLines = added * rework30;
  const revertLines = reverted ? added : 0;
  const mid = ((reworkLines + revertLines) * config.minutesPerLine * config.hourlyRate) / 60;
  return {
    low: round2(mid * 0.75),
    mid: round2(mid),
    high: round2(mid * 1.5),
  };
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function weightedMean(values: { value: number | null; weight: number }[]): number | null {
  let sum = 0;
  let w = 0;
  for (const v of values) {
    if (v.value === null) continue;
    sum += v.value * v.weight;
    w += v.weight;
  }
  return w > 0 ? sum / w : null;
}

/** Pooled ratio = sum(numerator lines) / sum(denominator lines); never averages ratios. */
export function pooledRatio(pairs: { num: number; den: number }[]): number | null {
  let num = 0;
  let den = 0;
  for (const p of pairs) {
    num += p.num;
    den += p.den;
  }
  return den > 0 ? num / den : null;
}
