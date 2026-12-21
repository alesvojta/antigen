import { describe, expect, it } from 'vitest';
import { createRng } from './rng';

const take = (n: number, f: () => number) => Array.from({ length: n }, f);

describe('createRng', () => {
  it('produces the same sequence for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect(take(10, a.next)).toEqual(take(10, b.next));
  });

  it('produces different sequences for different seeds', () => {
    expect(take(5, createRng(1).next)).not.toEqual(take(5, createRng(2).next));
  });

  it('returns floats in [0, 1)', () => {
    const rng = createRng(123);
    for (const x of take(10_000, rng.next)) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
    }
  });

  it('int stays within inclusive bounds and hits both ends', () => {
    const rng = createRng(7);
    const seen = new Set(take(1_000, () => rng.int(1, 6)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('resumes the sequence from a saved state', () => {
    const rng = createRng(99);
    take(17, rng.next);
    const resumed = createRng(rng.state());
    expect(take(5, resumed.next)).toEqual(take(5, rng.next));
  });
});
