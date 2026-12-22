import type { GameConfig } from '../data/config';

/**
 * The game config with fixed Slot Site numbers (the M2d-2 design defaults),
 * so tests of the mechanic and its display do not break when the balancing
 * numbers in `src/data/config.ts` move.
 */
export function pinSlotSites(config: GameConfig): GameConfig {
  return {
    ...config,
    slotSites: {
      bonuses: {
        bloodVessel: { rangeBonus: 0.2 },
        lymphDuct: { attackSpeedBonus: 0.15 },
        lymphoidFollicle: { damageBonus: 0.15, antigenPresentationBonus: 0.15 },
      },
      everySiteWithinFirstSlots: 5,
    },
  };
}

/**
 * The game config with Slot Sites that give no bonus, for tests of other
 * mechanics whose numbers must not depend on the random Slot Site layout.
 */
export function withoutSlotSiteBonuses(config: GameConfig): GameConfig {
  return {
    ...config,
    slotSites: { ...config.slotSites, bonuses: { bloodVessel: {}, lymphDuct: {}, lymphoidFollicle: {} } },
  };
}
