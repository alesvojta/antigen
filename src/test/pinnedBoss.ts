import type { GameConfig } from '../data/config';

/**
 * The game config with fixed boss numbers (the M2d-1 design defaults), so
 * tests of the Boss Wave mechanic do not break when the balancing numbers of
 * the boss in `src/data/config.ts` move.
 */
export function pinBoss(config: GameConfig): GameConfig {
  return {
    ...config,
    pathogenTypes: {
      ...config.pathogenTypes,
      schistosoma: {
        radius: 26,
        hp: 80,
        speed: 14,
        contactDamagePerSecond: 10,
        atpReward: 40,
        spawnWeight: 1,
        boss: { regenerationFractionPerSecond: 0.02, slowFactor: 0.5, engulfImmune: true, hpGrowthPerBossWave: 1, contactMaxHpFractionPerSecond: 0 },
      },
    },
    bossWave: { interval: 10, pathogenTypeId: 'schistosoma', spawnRateFactor: 0.6 },
    memoryPayout: { ...config.memoryPayout, bossShare: 0.3 },
  };
}
