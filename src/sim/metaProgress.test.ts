import { describe, expect, it } from 'vitest';
import { adaptationIds, config, type AdaptationConfig, type AdaptationId, type GameConfig } from '../data/config';
import {
  adaptationCost,
  isAdaptationAvailable,
  bossMemoryBonus,
  memoryPayout,
  newMetaProgress,
  nextRevealWave,
  noAdaptations,
  offlineGain,
  purchaseAdaptation,
  recordRunEnd,
  type AdaptationLevels,
  type MetaProgress,
} from './metaProgress';

/** The real config with the meta progression numbers replaced, so tests don't move with balancing. */
function metaConfig(overrides: {
  memoryPayout?: GameConfig['memoryPayout'];
  adaptations?: Partial<Record<AdaptationId, Partial<AdaptationConfig>>>;
}): GameConfig {
  const plain: AdaptationConfig = { branch: 'body', revealWave: 0, baseCost: 10, costGrowth: 2, effectPerLevel: 1, maxLevel: 3 };
  const adaptations = Object.fromEntries(
    adaptationIds.map((id) => [id, { ...plain, ...overrides.adaptations?.[id] }]),
  ) as GameConfig['adaptations'];
  return {
    ...config,
    memoryPayout: overrides.memoryPayout ?? { base: 2, exponent: 1.5, bossShare: 0.3 },
    adaptations,
  };
}

const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });

describe('Memory Payout', () => {
  const cfg = metaConfig({
    memoryPayout: { base: 2, exponent: 1.5, bossShare: 0.3 },
    adaptations: { immunologicalMemory: { effectPerLevel: 0.1 } },
  });

  it('grows super-linearly with the Wave reached, rounded down to whole Memory', () => {
    expect(memoryPayout(cfg, 1, noAdaptations)).toBe(2);
    expect(memoryPayout(cfg, 4, noAdaptations)).toBe(16); // 2 × 4^1.5 = 16
    expect(memoryPayout(cfg, 5, noAdaptations)).toBe(22); // 2 × 11.18 = 22.36
    expect(memoryPayout(cfg, 9, noAdaptations)).toBe(54); // 2 × 27 = 54
  });

  it('is raised by Immunological Memory, a fraction per level', () => {
    expect(memoryPayout(cfg, 4, levels({ immunologicalMemory: 2 }))).toBe(19); // 16 × 1.2 = 19.2
    expect(memoryPayout(cfg, 9, levels({ immunologicalMemory: 5 }))).toBe(81); // 54 × 1.5
  });

  it('adds the boss share of its Boss Wave for each defeated boss, before Immunological Memory and rounding down', () => {
    expect(memoryPayout(cfg, 9, noAdaptations, [4])).toBe(58); // 54 + 0.3 × 2 × 4^1.5 = 58.8
    expect(memoryPayout(cfg, 9, noAdaptations, [4, 9])).toBe(75); // 54 + 4.8 + 16.2
    expect(memoryPayout(cfg, 9, levels({ immunologicalMemory: 5 }), [4])).toBe(88); // 58.8 × 1.5 = 88.2
  });

  it('tells what one defeated boss adds, for the notice', () => {
    expect(bossMemoryBonus(cfg, 4, noAdaptations)).toBe(4); // 4.8
    expect(bossMemoryBonus(cfg, 4, levels({ immunologicalMemory: 5 }))).toBe(7); // 7.2
  });
});

describe('purchasing Adaptations', () => {
  const cfg = metaConfig({
    adaptations: { resilience: { baseCost: 5, costGrowth: 1.5, maxLevel: 2 } },
  });
  const withMemory = (memory: number): MetaProgress => ({ ...newMetaProgress(), memory });

  it('starts with no Memory, no Adaptations, no Best Wave and no Runs completed', () => {
    expect(newMetaProgress()).toEqual({ memory: 0, adaptations: noAdaptations, bestWave: 0, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 });
  });

  it('costs whole Memory, rounded up, growing per level', () => {
    expect(adaptationCost(cfg, 'resilience', 0)).toBe(5);
    expect(adaptationCost(cfg, 'resilience', 1)).toBe(8); // 7.5 → 8
    expect(adaptationCost(cfg, 'resilience', 2)).toBe(12); // 11.25 → 12
  });

  it('spends Memory and raises the level, leaving the previous progress untouched', () => {
    const before = withMemory(20);
    const first = purchaseAdaptation(cfg, before, 'resilience');
    expect(first).toEqual({ ok: true, progress: { ...before, memory: 15, adaptations: { ...noAdaptations, resilience: 1 } } });
    expect(before.memory).toBe(20);
    expect(before.adaptations.resilience).toBe(0);

    const second = purchaseAdaptation(cfg, first.ok ? first.progress : before, 'resilience');
    expect(second.ok && second.progress.memory).toBe(7);
    expect(second.ok && second.progress.adaptations.resilience).toBe(2);
  });

  it('fails cleanly without enough Memory', () => {
    expect(purchaseAdaptation(cfg, withMemory(4), 'resilience')).toEqual({ ok: false, reason: 'insufficientMemory' });
  });

  it('fails at the max level', () => {
    const maxed: MetaProgress = { ...withMemory(1000), adaptations: { ...noAdaptations, resilience: 2 } };
    expect(purchaseAdaptation(cfg, maxed, 'resilience')).toEqual({ ok: false, reason: 'maxLevel' });
  });
});

describe('Adaptations that require another one', () => {
  const cfg = metaConfig({
    adaptations: {
      macrophage: { baseCost: 5, maxLevel: 1 },
      lymphVessel: { baseCost: 10, requires: 'macrophage' },
    },
  });

  it('cannot be bought before the required Adaptation, and can afterwards', () => {
    const progress: MetaProgress = { ...newMetaProgress(), memory: 100 };
    expect(purchaseAdaptation(cfg, progress, 'lymphVessel')).toEqual({ ok: false, reason: 'requiresAdaptation' });

    const withMacrophage = purchaseAdaptation(cfg, progress, 'macrophage');
    expect(withMacrophage.ok).toBe(true);
    const lymphVessel = purchaseAdaptation(cfg, withMacrophage.ok ? withMacrophage.progress : progress, 'lymphVessel');
    expect(lymphVessel.ok && lymphVessel.progress.adaptations.lymphVessel).toBe(1);
    expect(lymphVessel.ok && lymphVessel.progress.memory).toBe(85);
  });

  it('isAdaptationAvailable tells whether the requirement is met', () => {
    const progress = (adaptations: AdaptationLevels): MetaProgress => ({ ...newMetaProgress(), adaptations });
    expect(isAdaptationAvailable(cfg, progress(noAdaptations), 'lymphVessel')).toBe(false);
    expect(isAdaptationAvailable(cfg, progress(levels({ macrophage: 1 })), 'lymphVessel')).toBe(true);
    expect(isAdaptationAvailable(cfg, progress(noAdaptations), 'macrophage')).toBe(true);
  });
});

describe('Adaptations revealed by Best Wave', () => {
  const cfg = metaConfig({
    adaptations: {
      macrophage: { revealWave: 1, baseCost: 5, maxLevel: 1 },
      lymphVessel: { revealWave: 1, requires: 'macrophage' },
      healing: { revealWave: 6 },
      neutrophil: { revealWave: 9, requires: 'macrophage' },
      dendriticCell: { revealWave: 14, requires: 'neutrophil' },
    },
  });
  const progress = (bestWave: number, adaptations: Partial<AdaptationLevels> = {}): MetaProgress => ({
    ...newMetaProgress(),
    memory: 100,
    bestWave,
    adaptations: levels(adaptations),
  });

  it('is available once Best Wave reaches its Reveal Wave', () => {
    expect(isAdaptationAvailable(cfg, progress(5), 'healing')).toBe(false);
    expect(isAdaptationAvailable(cfg, progress(6), 'healing')).toBe(true);
  });

  it('needs both the Reveal Wave and the required Adaptation', () => {
    expect(isAdaptationAvailable(cfg, progress(9), 'neutrophil')).toBe(false);
    expect(isAdaptationAvailable(cfg, progress(8, { macrophage: 1 }), 'neutrophil')).toBe(false);
    expect(isAdaptationAvailable(cfg, progress(9, { macrophage: 1 }), 'neutrophil')).toBe(true);
  });

  it('keeps a bought Adaptation available below its Reveal Wave (old saves)', () => {
    expect(isAdaptationAvailable(cfg, progress(2, { healing: 1 }), 'healing')).toBe(true);
  });

  it('cannot be bought before it is revealed', () => {
    expect(purchaseAdaptation(cfg, progress(5), 'healing')).toEqual({ ok: false, reason: 'notRevealed' });
    const bought = purchaseAdaptation(cfg, progress(6), 'healing');
    expect(bought.ok && bought.progress.adaptations.healing).toBe(1);
  });

  it('nextRevealWave names the nearest Reveal Wave above Best Wave still hiding an Adaptation', () => {
    expect(nextRevealWave(cfg, progress(1))).toBe(6);
    expect(nextRevealWave(cfg, progress(6))).toBe(9);
    expect(nextRevealWave(cfg, progress(9))).toBe(14);
    expect(nextRevealWave(cfg, progress(14))).toBeNull();
  });

  it('nextRevealWave skips a Reveal Wave whose Adaptations are all bought already', () => {
    expect(nextRevealWave(cfg, progress(1, { healing: 1 }))).toBe(9);
  });
});

describe('recording a Run End', () => {
  const cfg = metaConfig({
    memoryPayout: { base: 2, exponent: 1.5, bossShare: 0.3 },
    adaptations: { immunologicalMemory: { effectPerLevel: 0.5 } },
  });
  const runEnd = (waveReached: number) => ({ reason: 'collapse' as const, waveReached, pathogensDestroyed: 0, durationSeconds: 0, resistance: { phagocytosis: 0, chemical: 0, targeted: 0 }, bossDefeats: [] });

  it('adds the Memory Payout to Memory and sets a new Best Wave', () => {
    const progress: MetaProgress = { memory: 3, adaptations: noAdaptations, bestWave: 0, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 };
    expect(recordRunEnd(cfg, progress, runEnd(4))).toEqual({
      progress: { memory: 19, adaptations: noAdaptations, bestWave: 4, runsCompleted: 1, bossesDefeated: 0, bestMemoryPerMinute: 9.6 },
      memoryPayout: 16,
      isNewBestWave: true,
    });
  });

  it('keeps the Best Wave when the Run fell short of it, and applies Immunological Memory', () => {
    const adaptations = levels({ immunologicalMemory: 1 });
    const progress: MetaProgress = { memory: 0, adaptations, bestWave: 9, runsCompleted: 7, bossesDefeated: 3, bestMemoryPerMinute: 0 };
    expect(recordRunEnd(cfg, progress, runEnd(4))).toEqual({
      progress: { memory: 24, adaptations, bestWave: 9, runsCompleted: 8, bossesDefeated: 3, bestMemoryPerMinute: expect.closeTo(14.4, 9) },
      memoryPayout: 24, // 16 × 1.5
      isNewBestWave: false,
    });
  });

  it('pays the share of every defeated boss', () => {
    const progress: MetaProgress = { memory: 0, adaptations: noAdaptations, bestWave: 0, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 };
    const defeat = { wave: 4, pathogenTypeId: 'schistosoma' as const, spawnedAtSeconds: 0, defeatedAtSeconds: 5 };
    expect(recordRunEnd(cfg, progress, { ...runEnd(9), bossDefeats: [defeat] }).memoryPayout).toBe(58); // 54 + 4.8
  });

  it('does not count equalling the Best Wave as a new one', () => {
    const progress: MetaProgress = { memory: 0, adaptations: noAdaptations, bestWave: 4, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 };
    expect(recordRunEnd(cfg, progress, runEnd(4)).isNewBestWave).toBe(false);
  });

  it('adds the Run\'s defeated bosses to the total', () => {
    const defeat = (wave: number) => ({ wave, pathogenTypeId: 'schistosoma' as const, spawnedAtSeconds: 0, defeatedAtSeconds: 5 });
    const progress = { ...newMetaProgress(), bossesDefeated: 3 };
    expect(recordRunEnd(cfg, progress, { ...runEnd(21), bossDefeats: [defeat(10), defeat(20)] }).progress.bossesDefeated).toBe(5);
  });

  it('records the Run\'s Memory per minute, counting every Wave reached as a whole Wave', () => {
    // 16 Memory over 4 Waves × 25 s = 100 s of Waves: 9.6 Memory per minute.
    const waveCfg = { ...cfg, waves: { ...cfg.waves, durationSeconds: 25 } };
    expect(recordRunEnd(waveCfg, newMetaProgress(), runEnd(4)).progress.bestMemoryPerMinute).toBeCloseTo(9.6, 9);
  });

  it('keeps the best Memory per minute when the Run was slower', () => {
    const waveCfg = { ...cfg, waves: { ...cfg.waves, durationSeconds: 25 } };
    const progress = { ...newMetaProgress(), bestMemoryPerMinute: 50 };
    expect(recordRunEnd(waveCfg, progress, runEnd(4)).progress.bestMemoryPerMinute).toBe(50);
  });

  it('counts a Contraction as a completed Run just like a Collapse', () => {
    const contraction = { ...runEnd(1), reason: 'contraction' as const };
    expect(recordRunEnd(cfg, { ...newMetaProgress(), runsCompleted: 2 }, contraction).progress.runsCompleted).toBe(3);
  });
});

describe('Offline Gain', () => {
  const cfg: GameConfig = { ...config, offlineGain: { fraction: 0.1, maxAwayHours: 8, minAwaySeconds: 60 } };
  const progress: MetaProgress = { ...newMetaProgress(), bestMemoryPerMinute: 15 };

  it('pays the fraction of the best Memory per minute for every minute away, rounded down', () => {
    // 0.1 × 15 × 90 min = 135; 0.1 × 15 × 2.5 min = 3.75 → 3.
    expect(offlineGain(cfg, progress, 90 * 60)).toEqual({ memory: 135, countedSeconds: 5400, capped: false });
    expect(offlineGain(cfg, progress, 150)).toEqual({ memory: 3, countedSeconds: 150, capped: false });
  });

  it('counts at most the longest away time and says so', () => {
    // 8 h = 480 min: 0.1 × 15 × 480 = 720.
    expect(offlineGain(cfg, progress, 30 * 3600)).toEqual({ memory: 720, countedSeconds: 8 * 3600, capped: true });
    expect(offlineGain(cfg, progress, 8 * 3600)).toEqual({ memory: 720, countedSeconds: 8 * 3600, capped: false });
  });

  it('gives nothing for a short absence', () => {
    expect(offlineGain(cfg, progress, 59).memory).toBe(0);
    expect(offlineGain(cfg, progress, 60).memory).toBe(1); // 0.1 × 15 × 1 = 1.5 → 1
  });

  it('gives nothing for a clock moved back or an unreadable away time', () => {
    expect(offlineGain(cfg, progress, -3600).memory).toBe(0);
    expect(offlineGain(cfg, progress, Number.NaN).memory).toBe(0);
    expect(offlineGain(cfg, progress, Number.POSITIVE_INFINITY).memory).toBe(0);
  });

  it('gives nothing before the first completed Run', () => {
    expect(offlineGain(cfg, newMetaProgress(), 3600).memory).toBe(0);
  });
});
