import type { GameConfig } from '../data/config';

/**
 * The game config with fixed Ability numbers (the M4-1 design defaults), so
 * tests of the mechanic do not break when the balancing numbers in
 * `src/data/config.ts` move.
 */
export function pinAbilities(config: GameConfig): GameConfig {
  return {
    ...config,
    abilities: {
      fever: { cooldownSeconds: 60, durationSeconds: 8, slowStrength: 0.4 },
      inflammation: { cooldownSeconds: 75, durationSeconds: 10, damageBonus: 0.5 },
      vaccination: { cooldownSeconds: 100, resistanceDrop: 0.12 },
    },
  };
}
