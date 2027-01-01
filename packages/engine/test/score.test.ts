import { describe, expect, it } from 'vitest';
import { anchor, computeMrs, pooledRatio, unitBill, weightedMean } from '../src/score.js';
import { DEFAULT_CONFIG } from '../src/methodology.js';

describe('anchor', () => {
  it('maps 0..max linearly to 0..100 and clips', () => {
    expect(anchor(0, 0.5)).toBe(0);
    expect(anchor(0.25, 0.5)).toBe(50);
    expect(anchor(0.5, 0.5)).toBe(100);
    expect(anchor(2, 0.5)).toBe(100);
    expect(anchor(-1, 0.5)).toBe(0);
  });
});

describe('computeMrs', () => {
  const base = {
    rework30: 0,
    reverted: false,
    weightedFindingsPerKloc: 0,
    persistenceRate: null,
    duplicationDeltaPct: 0,
    complexityDeltaPerKloc: 0,
    added: 10,
    commits: 1,
    timeToMergeHours: 1,
  };

  it('is null until the 30-day horizon matures', () => {
    expect(computeMrs({ ...base, rework30: null })).toBeNull();
  });

  it('stays within 0..100 for extreme inputs', () => {
    const hot = computeMrs({
      ...base,
      rework30: 1,
      reverted: true,
      weightedFindingsPerKloc: 500,
      persistenceRate: 1,
      duplicationDeltaPct: 100,
      complexityDeltaPerKloc: 100,
      added: 50000,
      commits: 200,
      timeToMergeHours: 5000,
    });
    expect(hot).not.toBeNull();
    expect(hot!.mrs).toBeLessThanOrEqual(100);
    expect(hot!.mrs).toBeGreaterThanOrEqual(0);
    expect(hot!.components.stability).toBe(100);
  });

  it('scores a fully reworked and reverted unit at 100 stability', () => {
    const r = computeMrs({ ...base, rework30: 0.5, reverted: true });
    expect(r!.components.stability).toBe(100);
  });

  it('grows monotonically with rework', () => {
    const low = computeMrs({ ...base, rework30: 0.1 })!;
    const high = computeMrs({ ...base, rework30: 0.4 })!;
    expect(high.mrs).toBeGreaterThan(low.mrs);
  });
});

describe('unitBill', () => {
  it('implements the documented formula exactly', () => {
    const b = unitBill(100, 0.1, false, DEFAULT_CONFIG)!;
    // 100 lines * 10% rework = 10 lines * 4 min / 60 * $85 = $56.666..
    expect(b.mid).toBeCloseTo(56.67, 2);
    expect(b.low).toBeCloseTo(42.5, 2);
    expect(b.high).toBeCloseTo(85.0, 2);
  });

  it('adds all added lines when the unit was reverted', () => {
    const b = unitBill(100, 0.1, true, DEFAULT_CONFIG)!;
    // (10 + 100) * 4 / 60 * 85 = 623.33
    expect(b.mid).toBeCloseTo(623.33, 2);
  });

  it('is null for immature units', () => {
    expect(unitBill(100, null, null, DEFAULT_CONFIG)).toBeNull();
  });
});

describe('aggregation helpers', () => {
  it('pooledRatio pools lines instead of averaging ratios', () => {
    expect(pooledRatio([{ num: 10, den: 10 }, { num: 1, den: 90 }])).toBeCloseTo(11 / 100);
  });
  it('weightedMean ignores null values', () => {
    expect(weightedMean([{ value: null, weight: 100 }, { value: 80, weight: 1 }])).toBe(80);
    expect(weightedMean([{ value: null, weight: 100 }])).toBeNull();
  });
});
