import { adaptationIds, type AdaptationId, type GameConfig, type LymphNodeConfig } from '../data/config';
import type { RunEndSummary } from './run';

/** Purchased level of every Adaptation; 0 = not bought. */
export type AdaptationLevels = Readonly<Record<AdaptationId, number>>;

export const noAdaptations: AdaptationLevels = Object.freeze(
  Object.fromEntries(adaptationIds.map((id) => [id, 0])) as Record<AdaptationId, number>,
);

/** Memory earned at Run End: ⌊base × waveReached^exponent × (1 + Immunological Memory)⌋. */
export function memoryPayout(config: GameConfig, waveReached: number, adaptations: AdaptationLevels): number {
  const { base, exponent } = config.memoryPayout;
  const multiplier = 1 + adaptationEffect(config, 'immunologicalMemory', adaptations.immunologicalMemory);
  return Math.floor(base * waveReached ** exponent * multiplier + FLOOR_EPSILON);
}

/** Tolerance for float noise before rounding down (e.g. 16 × 1.2 = 19.199999…). */
const FLOOR_EPSILON = 1e-9;

/**
 * Total effect of an Adaptation at `level`: the flat bonus for stat and ATP
 * Adaptations, the fraction for Efficient Metabolism and Immunological
 * Memory, the Run Upgrade cost reduction fraction (1 − (1 − effect)^level)
 * for Cheaper Synthesis, and extra speed steps for Acceleration.
 */
export function adaptationEffect(config: GameConfig, id: AdaptationId, level: number): number {
  const { effectPerLevel } = config.adaptations[id];
  if (id === 'cheaperSynthesis') return 1 - Math.max(0, 1 - effectPerLevel) ** level;
  return effectPerLevel * level;
}

/** Which starting Lymph Node stat each stat Adaptation raises (added to the configured value). */
export const adaptationStat = {
  strongerLymphNode: 'damage',
  resilience: 'maxHp',
  healing: 'regenerationPerSecond',
  efficientMetabolism: 'atpGainMultiplier',
} as const satisfies Partial<Record<AdaptationId, keyof LymphNodeConfig>>;

/** How Adaptations shape a new Run. */
export interface RunModifiers {
  /** Lymph Node stats at the start of the Run (config values plus Adaptations). */
  readonly lymphNode: LymphNodeConfig;
  readonly startingAtp: number;
  /** Applied to every Run Upgrade cost before rounding up (never below 1 ATP). */
  readonly runUpgradeCostMultiplier: number;
}

export function runModifiers(config: GameConfig, adaptations: AdaptationLevels): RunModifiers {
  const lymphNode = { ...config.lymphNode };
  for (const [id, stat] of Object.entries(adaptationStat) as [keyof typeof adaptationStat, keyof LymphNodeConfig][]) {
    lymphNode[stat] += adaptationEffect(config, id, adaptations[id]);
  }
  return {
    lymphNode,
    startingAtp: config.startingAtp + adaptationEffect(config, 'atpReserve', adaptations.atpReserve),
    runUpgradeCostMultiplier: 1 - adaptationEffect(config, 'cheaperSynthesis', adaptations.cheaperSynthesis),
  };
}

/** Highest game speed the player may pick: 1× plus Acceleration. */
export function maxGameSpeed(config: GameConfig, adaptations: AdaptationLevels): number {
  return 1 + adaptationEffect(config, 'acceleration', adaptations.acceleration);
}

/** Tolerance for float noise in exponential costs before rounding up to whole Memory. */
const COST_EPSILON = 1e-9;

/** Everything that persists between Runs (DESIGN: meta progrese). Immutable: operations return a new value. */
export interface MetaProgress {
  readonly memory: number;
  readonly adaptations: AdaptationLevels;
  /** Highest Wave reached in any Run; 0 before the first Run End. */
  readonly bestWave: number;
}

export function newMetaProgress(): MetaProgress {
  return { memory: 0, adaptations: noAdaptations, bestWave: 0 };
}

/** Memory price of raising an Adaptation from `level` to `level + 1`: ⌈baseCost × costGrowth^level⌉. */
export function adaptationCost(config: GameConfig, id: AdaptationId, level: number): number {
  const { baseCost, costGrowth } = config.adaptations[id];
  return Math.ceil(baseCost * costGrowth ** level - COST_EPSILON);
}

export type AdaptationPurchaseResult =
  | { readonly ok: true; readonly progress: MetaProgress }
  | { readonly ok: false; readonly reason: 'insufficientMemory' | 'maxLevel' };

/** Buys the next level of an Adaptation with Memory. */
export function purchaseAdaptation(
  config: GameConfig,
  progress: MetaProgress,
  id: AdaptationId,
): AdaptationPurchaseResult {
  const level = progress.adaptations[id];
  if (level >= config.adaptations[id].maxLevel) return { ok: false, reason: 'maxLevel' };
  const cost = adaptationCost(config, id, level);
  if (progress.memory < cost) return { ok: false, reason: 'insufficientMemory' };
  return {
    ok: true,
    progress: {
      ...progress,
      memory: progress.memory - cost,
      adaptations: { ...progress.adaptations, [id]: level + 1 },
    },
  };
}

export interface RunEndRecord {
  readonly progress: MetaProgress;
  readonly memoryPayout: number;
  /** True when this Run beat the previous Best Wave. */
  readonly isNewBestWave: boolean;
}

/** Applies a Run End to the meta progression: pays out Memory and updates the Best Wave. */
export function recordRunEnd(config: GameConfig, progress: MetaProgress, runEnd: RunEndSummary): RunEndRecord {
  const payout = memoryPayout(config, runEnd.waveReached, progress.adaptations);
  const isNewBestWave = runEnd.waveReached > progress.bestWave;
  return {
    progress: {
      ...progress,
      memory: progress.memory + payout,
      bestWave: isNewBestWave ? runEnd.waveReached : progress.bestWave,
    },
    memoryPayout: payout,
    isNewBestWave,
  };
}
