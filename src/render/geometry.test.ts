import { describe, expect, it } from 'vitest';
import {
  battlefieldToScreen,
  battlefieldTransform,
  cocciChainLength,
  dashedCircleArcs,
  fitScale,
  idUnit,
  lerpColor,
  netOpacity,
  netStrands,
} from './geometry';

describe('fitScale', () => {
  it('fits the battlefield circle into the smaller canvas side', () => {
    expect(fitScale(1000, 800, 400)).toBeCloseTo(0.95, 5);
    expect(fitScale(800, 2000, 400)).toBeCloseTo(0.95, 5);
  });

  it('returns 0 for an empty canvas', () => {
    expect(fitScale(0, 800, 400)).toBe(0);
  });
});

describe('battlefieldTransform', () => {
  it('centres the battlefield in the canvas at the fitted scale', () => {
    const transform = battlefieldTransform(1000, 800, 400);
    expect(transform.x).toBe(500);
    expect(transform.y).toBe(400);
    expect(transform.scale).toBeCloseTo(0.95, 5);
  });

  it('maps battlefield units (Lymph Node at the origin, north = −y) to canvas pixels', () => {
    const transform = battlefieldTransform(1000, 800, 400);
    expect(battlefieldToScreen(transform, { x: 0, y: 0 })).toEqual({ x: 500, y: 400 });
    const north = battlefieldToScreen(transform, { x: 0, y: -100 });
    expect(north.x).toBe(500);
    expect(north.y).toBeCloseTo(305, 5);
    expect(battlefieldToScreen(transform, { x: 200, y: 0 }).x).toBeCloseTo(690, 5);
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

describe('netStrands', () => {
  const crosses = ([a, b, c, d]: readonly number[], [e, f, g, h]: readonly number[]) => {
    const side = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) =>
      Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
    return side(a!, b!, c!, d!, e!, f!) !== side(a!, b!, c!, d!, g!, h!) && side(e!, f!, g!, h!, a!, b!) !== side(e!, f!, g!, h!, c!, d!);
  };

  it('draws irregular strands that stay inside the NET and cross each other', () => {
    const strands = netStrands(7, 40);
    expect(strands.length).toBeGreaterThanOrEqual(6);
    for (const [x1, y1, x2, y2] of strands) {
      expect(Math.hypot(x1, y1)).toBeLessThanOrEqual(40 + 1e-9);
      expect(Math.hypot(x2, y2)).toBeLessThanOrEqual(40 + 1e-9);
    }
    const crossings = strands.flatMap((a, i) => strands.slice(i + 1).filter((b) => crosses(a, b))).length;
    expect(crossings).toBeGreaterThanOrEqual(strands.length);
  });

  it('is stable per NET and differs between NETs', () => {
    expect(netStrands(7, 40)).toEqual(netStrands(7, 40));
    expect(netStrands(8, 40)).not.toEqual(netStrands(7, 40));
  });
});

describe('netOpacity', () => {
  it('is full while the NET lasts, fades in briefly and fades out over its last second', () => {
    expect(netOpacity({ secondsLeft: 2, durationSeconds: 4 })).toBe(1);
    expect(netOpacity({ secondsLeft: 0.5, durationSeconds: 4 })).toBeCloseTo(0.5);
    expect(netOpacity({ secondsLeft: 0, durationSeconds: 4 })).toBe(0);
    expect(netOpacity({ secondsLeft: 4, durationSeconds: 4 })).toBe(0);
    expect(netOpacity({ secondsLeft: 3.9, durationSeconds: 4 })).toBeGreaterThan(0.5);
  });
});

describe('dashedCircleArcs', () => {
  it('splits the circle into evenly spaced dashes, each a dash-to-period share of its step', () => {
    // Circumference 28 with 8 + 6 px periods: exactly two dashes.
    const arcs = dashedCircleArcs(28 / (2 * Math.PI), 8, 6);
    expect(arcs).toHaveLength(2);
    expect(arcs[0]![0]).toBeCloseTo(0);
    expect(arcs[0]![1]).toBeCloseTo((8 / 14) * Math.PI);
    expect(arcs[1]![0]).toBeCloseTo(Math.PI);
    expect(arcs[1]![1]).toBeCloseTo(Math.PI + (8 / 14) * Math.PI);
  });

  it('rounds to a whole number of periods so the dashes close up evenly', () => {
    expect(dashedCircleArcs(200, 8, 6)).toHaveLength(90); // 1256.6 px / 14 px = 89.76
    expect(dashedCircleArcs(0.5, 8, 6)).toHaveLength(1);
  });
});
