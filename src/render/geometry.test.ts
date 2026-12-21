import { describe, expect, it } from 'vitest';
import { cocciChainLength, fitScale, idUnit, lerpColor } from './geometry';

describe('fitScale', () => {
  it('fits the battlefield circle into the smaller canvas side', () => {
    expect(fitScale(1000, 800, 400)).toBeCloseTo(0.95, 5);
    expect(fitScale(800, 2000, 400)).toBeCloseTo(0.95, 5);
  });

  it('returns 0 for an empty canvas', () => {
    expect(fitScale(0, 800, 400)).toBe(0);
  });
});

describe('cocciChainLength', () => {
  it('is deterministic and within 2–4', () => {
    const lengths = new Set<number>();
    for (let id = 1; id <= 200; id++) {
      const length = cocciChainLength(id);
      expect(length).toBe(cocciChainLength(id));
      expect(length).toBeGreaterThanOrEqual(2);
      expect(length).toBeLessThanOrEqual(4);
      lengths.add(length);
    }
    expect(lengths).toEqual(new Set([2, 3, 4]));
  });
});

describe('idUnit', () => {
  it('stays in [0, 1)', () => {
    for (let id = 0; id < 100; id++) {
      const value = idUnit(id, 7);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });
});

describe('lerpColor', () => {
  it('interpolates per channel and clamps', () => {
    expect(lerpColor(0x000000, 0xffffff, 0.5)).toBe(0x808080);
    expect(lerpColor(0x102030, 0xffffff, 0)).toBe(0x102030);
    expect(lerpColor(0x102030, 0xffffff, 2)).toBe(0xffffff);
  });
});
