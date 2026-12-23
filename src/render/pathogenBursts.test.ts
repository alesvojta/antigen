import { describe, expect, it } from 'vitest';
import { BurstThinning, MAX_ACTIVE_BURSTS, burstDroplet, burstDropletCount, burstRing, burstSeconds, type BurstDroplet, type BurstRing } from './pathogenBursts';

const pathogen0 = { id: 7, radius: 10, boss: false };
const droplet = (): BurstDroplet => ({ x: 0, y: 0, scale: 0, alpha: 0 });
const ring = (age: number): BurstRing => {
  const out = { radius: 0, alpha: 0 };
  burstRing(pathogen0, age, out);
  return out;
};
const distance = (d: BurstDroplet) => Math.hypot(d.x, d.y);

describe('a destroyed Pathogen bursts into droplets', () => {
  const pathogen = { id: 7, radius: 10, boss: false };

  it('flings each droplet from the membrane out to about 1–1.5 radii, shrinking and fading', () => {
    const start = droplet();
    const middle = droplet();
    const late = droplet();
    burstDroplet(pathogen, 0, 0, start);
    burstDroplet(pathogen, 0, burstSeconds(pathogen) * 0.5, middle);
    burstDroplet(pathogen, 0, burstSeconds(pathogen) * 0.99, late);
    expect(distance(start)).toBeLessThan(pathogen.radius);
    expect(distance(middle)).toBeGreaterThan(distance(start));
    expect(distance(late)).toBeGreaterThanOrEqual(pathogen.radius);
    expect(distance(late)).toBeLessThanOrEqual(pathogen.radius * 1.5);
    expect(middle.scale).toBeLessThan(start.scale);
    expect(late.scale).toBeLessThan(middle.scale);
    expect(middle.alpha).toBeLessThan(start.alpha);
    expect(late.alpha).toBeLessThan(0.05);
  });

  it('lasts about 0.3 game seconds, a boss a little longer', () => {
    expect(burstSeconds(pathogen)).toBeCloseTo(0.3);
    expect(burstSeconds({ ...pathogen, boss: true })).toBeCloseTo(0.5);
  });

  it('tears into 3 or 4 droplets depending on the Pathogen, a boss into more', () => {
    const counts = new Set(Array.from({ length: 50 }, (_, id) => burstDropletCount({ id, radius: 10, boss: false })));
    expect([...counts].sort()).toEqual([3, 4]);
    expect(burstDropletCount({ id: 3, radius: 26, boss: true })).toBe(7);
  });

  it('sends the droplets in different directions around the Pathogen', () => {
    for (const id of [1, 2, 3, 4, 5]) {
      const burst = { id, radius: 10, boss: false };
      const angles = Array.from({ length: burstDropletCount(burst) }, (_, index) => {
        const d = droplet();
        burstDroplet(burst, index, 0.2, d);
        return Math.atan2(d.y, d.x);
      }).sort((a, b) => a - b);
      const gaps = angles.map((angle, i) => (i === 0 ? angle + Math.PI * 2 - angles.at(-1)! : angle - angles[i - 1]!));
      expect(Math.min(...gaps)).toBeGreaterThan(Math.PI / 4);
    }
  });

  it('flashes a faint membrane ring at the start that widens slightly and is gone well before the droplets', () => {
    const start = ring(0);
    const soon = ring(burstSeconds(pathogen) * 0.2);
    expect(start.alpha).toBeGreaterThan(0);
    expect(start.alpha).toBeLessThanOrEqual(0.4);
    expect(start.radius).toBeCloseTo(pathogen.radius);
    expect(soon.radius).toBeGreaterThan(start.radius);
    expect(soon.radius).toBeLessThan(pathogen.radius * 1.5);
    expect(soon.alpha).toBeLessThan(start.alpha);
    expect(ring(burstSeconds(pathogen) * 0.5).alpha).toBe(0);
  });
});

describe('bursts thin out in a dense swarm', () => {
  const at = (id: number) => ({ id, radius: 10, boss: false });

  it('bursts every Pathogen while only a few are destroyed', () => {
    const thinning = new BurstThinning();
    for (let id = 1; id <= 8; id++) expect(thinning.admit(at(id), 1 + id * 0.01, 0)).toBe(true);
  });

  it('skips most bursts when many Pathogens are destroyed within half a second, the same ones every time', () => {
    const admitted = () => {
      const thinning = new BurstThinning();
      return Array.from({ length: 200 }, (_, i) => thinning.admit(at(i + 1), 2 + i * 0.002, 0));
    };
    const first = admitted();
    const count = first.filter(Boolean).length;
    expect(count).toBeGreaterThan(10);
    expect(count).toBeLessThan(60);
    expect(admitted()).toEqual(first);
  });

  it('bursts fully again once the swarm has calmed down', () => {
    const thinning = new BurstThinning();
    for (let i = 0; i < 100; i++) thinning.admit(at(i + 1), 3, 0);
    for (let id = 500; id < 508; id++) expect(thinning.admit(at(id), 3.6, 0)).toBe(true);
  });

  it('never shows more than the cap of bursts at once', () => {
    const thinning = new BurstThinning();
    expect(thinning.admit(at(1), 4, MAX_ACTIVE_BURSTS - 1)).toBe(true);
    expect(thinning.admit(at(2), 4.1, MAX_ACTIVE_BURSTS)).toBe(false);
  });

  it('always bursts a boss', () => {
    const thinning = new BurstThinning();
    for (let i = 0; i < 100; i++) thinning.admit(at(i + 1), 5, 0);
    expect(thinning.admit({ id: 999, radius: 26, boss: true }, 5, MAX_ACTIVE_BURSTS)).toBe(true);
  });
});
