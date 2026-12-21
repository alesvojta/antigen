import { describe, expect, it } from 'vitest';
import { config, runUpgradeIds } from '../data/config';
import { advanceRun, createRun, purchaseRunUpgrade, type Run } from './run';
import { simulateRun, type Strategy } from './headless';

const noPurchases: Strategy = { decisionIntervalSeconds: 1, decide: () => {} };

/** Each second, buy the cheapest affordable Run Upgrade (repeatedly, while any is affordable). */
const greedy: Strategy = {
  decisionIntervalSeconds: 1,
  decide: (run: Run) => {
    for (;;) {
      const affordable = runUpgradeIds
        .filter((id) => run.runUpgrades[id].level < config.runUpgrades[id].maxLevel)
        .filter((id) => run.runUpgrades[id].cost <= run.atp)
        .sort((a, b) => run.runUpgrades[a].cost - run.runUpgrades[b].cost);
      const cheapest = affordable[0];
      if (!cheapest || !purchaseRunUpgrade(run, cheapest).ok) return;
    }
  },
};

const TEN_MINUTES = 600;

describe('headless Run (smoke)', () => {
  it('the first Pathogen is destroyed within 3 s, without purchases', () => {
    const run = createRun(config, 1);
    advanceRun(run, 3);
    expect(run.pathogensDestroyed).toBeGreaterThanOrEqual(1);
  });

  it('a Run without purchases Collapses around Wave 3–5 within about 1–2 minutes', () => {
    const summary = simulateRun(config, 1, noPurchases, TEN_MINUTES);
    expect(summary.reason).toBe('collapse');
    expect(summary.waveReached).toBeGreaterThanOrEqual(3);
    expect(summary.waveReached).toBeLessThanOrEqual(5);
    expect(summary.durationSeconds).toBeGreaterThanOrEqual(60);
    expect(summary.durationSeconds).toBeLessThanOrEqual(150);
  });

  it('a greedy Run gets noticeably further, and still Collapses', () => {
    const baseline = simulateRun(config, 1, noPurchases, TEN_MINUTES);
    const summary = simulateRun(config, 1, greedy, TEN_MINUTES);
    expect(summary.reason).toBe('collapse');
    expect(summary.waveReached).toBeGreaterThanOrEqual(baseline.waveReached + 2);
  });

  it('is deterministic: the same seed gives the same Run End', () => {
    expect(simulateRun(config, 7, greedy, TEN_MINUTES)).toEqual(simulateRun(config, 7, greedy, TEN_MINUTES));
  });

  it('Collapses no-purchase Runs in the same Wave range across seeds', () => {
    for (const seed of [2, 3, 4, 5]) {
      const summary = simulateRun(config, seed, noPurchases, TEN_MINUTES);
      expect(summary.reason).toBe('collapse');
      expect(summary.waveReached).toBeGreaterThanOrEqual(3);
      expect(summary.waveReached).toBeLessThanOrEqual(5);
    }
  });
});
