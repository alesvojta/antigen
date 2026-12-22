import type { GameConfig } from '../data/config';

/**
 * The game config with fixed Antigen Presentation numbers (the M2c-3 design
 * defaults), so tests of the mechanic and its display do not break when the
 * balancing numbers in `src/data/config.ts` move.
 */
export function pinAntigenPresentation(config: GameConfig): GameConfig {
  const { dendriticCell } = config.immuneCellTypes;
  const { conventionalDendriticCell, plasmacytoidDendriticCell } = config.differentiatedTypes;
  return {
    ...config,
    immuneCellTypes: {
      ...config.immuneCellTypes,
      dendriticCell: { ...dendriticCell, antigenPresentation: { damageBonus: 0.25, range: 130, mutationSlowdown: 0.3 } },
    },
    differentiatedTypes: {
      ...config.differentiatedTypes,
      conventionalDendriticCell: {
        ...conventionalDendriticCell,
        antigenPresentation: { damageBonus: 0.4, range: 130, mutationSlowdown: 0 },
      },
      plasmacytoidDendriticCell: {
        ...plasmacytoidDendriticCell,
        antigenPresentation: { damageBonus: 0.1, range: 130, mutationSlowdown: 0.6 },
      },
    },
  };
}
