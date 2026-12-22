import {
  abilityIds,
  adaptationIds,
  type AbilityId,
  combatImmuneCellTypeIds,
  immuneCellTypeIds,
  type AdaptationId,
  type GameConfig,
  type ImmuneCellTypeId,
  type LymphNodeConfig,
} from '../data/config';
import type { RunEndSummary } from './run';

/** Purchased level of every Adaptation; 0 = not bought. */
export type AdaptationLevels = Readonly<Record<AdaptationId, number>>;

export const noAdaptations: AdaptationLevels = Object.freeze(
  Object.fromEntries(adaptationIds.map((id) => [id, 0])) as Record<AdaptationId, number>,
);

/**
 * Memory earned at Run End: ⌊(base × waveReached^exponent + Σ bossShare × base
 * × bossWave^exponent) × (1 + Immunological Memory)⌋, the sum over the Boss
 * Waves of the defeated bosses.
 */
export function memoryPayout(
  config: GameConfig,
  waveReached: number,
  adaptations: AdaptationLevels,
  bossWaves: readonly number[] = [],
): number {
  const { base, exponent, bossShare } = config.memoryPayout;
  const bosses = bossWaves.reduce((sum, wave) => sum + bossShare * base * wave ** exponent, 0);
  return Math.floor((base * waveReached ** exponent + bosses) * memoryMultiplier(config, adaptations) + FLOOR_EPSILON);
}

/**
 * Memory one boss defeated in Boss Wave `bossWave` adds to the payout, rounded
 * down on its own (for the notice; the payout rounds the total).
 */
export function bossMemoryBonus(config: GameConfig, bossWave: number, adaptations: AdaptationLevels): number {
  const { base, exponent, bossShare } = config.memoryPayout;
  return Math.floor(bossShare * base * bossWave ** exponent * memoryMultiplier(config, adaptations) + FLOOR_EPSILON);
}

function memoryMultiplier(config: GameConfig, adaptations: AdaptationLevels): number {
  return 1 + adaptationEffect(config, 'immunologicalMemory', adaptations.immunologicalMemory);
}

/** Tolerance for float noise before rounding down (e.g. 16 × 1.2 = 19.199999…). */
const FLOOR_EPSILON = 1e-9;

/**
 * Total effect of an Adaptation at `level`: the flat bonus for Healing and
 * ATP Reserve, the fraction for Efficient Metabolism and Immunological
 * Memory, the compounding fraction ((1 + effect)^level − 1) for the
 * percentage Adaptations Stronger Lymph Node and Resilience, the Run Upgrade
 * cost reduction fraction (1 − (1 − effect)^level) for Cheaper Synthesis,
 * extra speed steps for Acceleration, and unlocked Slots for Macrophage and
 * Lymph Vessel.
 */
export function adaptationEffect(config: GameConfig, id: AdaptationId, level: number): number {
  const { effectPerLevel } = config.adaptations[id];
  if (id === 'cheaperSynthesis') return 1 - Math.max(0, 1 - effectPerLevel) ** level;
  if (id in percentageAdaptationStat) return (1 + effectPerLevel) ** level - 1;
  return effectPerLevel * level;
}

/** Which Lymph Node stat each flat stat Adaptation raises (added to the configured value). */
const flatAdaptationStat = {
  healing: 'regenerationPerSecond',
  efficientMetabolism: 'atpGainMultiplier',
} as const satisfies Partial<Record<AdaptationId, keyof LymphNodeConfig>>;

/**
 * Which Lymph Node stat each percentage Adaptation multiplies. The multiplier
 * applies after Run Upgrades — (base + Run Upgrades) × (1 + effect) — so these
 * Adaptations keep their weight late in a Run, when Run Upgrades dominate.
 */
const percentageAdaptationStat = {
  strongerLymphNode: 'damage',
  resilience: 'maxHp',
} as const satisfies Partial<Record<AdaptationId, keyof LymphNodeConfig>>;

/** Lymph Node stats that percentage Adaptations multiply. */
export type LymphNodeMultipliers = Readonly<Partial<Record<keyof LymphNodeConfig, number>>>;

/** How Adaptations shape a new Run. */
export interface RunModifiers {
  /** Lymph Node base stats for the Run: config values plus flat Adaptations, before multipliers. */
  readonly lymphNodeBase: LymphNodeConfig;
  /** Multipliers from percentage Adaptations, applied to (base + Run Upgrades); a missing stat is × 1. */
  readonly lymphNodeMultipliers: LymphNodeMultipliers;
  readonly startingAtp: number;
  /** Applied to every Run Upgrade and Level cost before rounding up (never below 1 ATP). */
  readonly runUpgradeCostMultiplier: number;
  /** How many Slots are unlocked, in the fixed unlock order (Macrophage's first Slot plus Lymph Vessel). */
  readonly unlockedSlotCount: number;
  /** In `immuneCellTypeIds` order. */
  readonly unlockedImmuneCellTypes: readonly ImmuneCellTypeId[];
  /**
   * Mutation runs only once at least two unlocked Immune Cell Types deal
   * non-Neutral damage, so the player can answer it by switching Damage Types.
   * A Dendritic Cell deals no damage, so it never counts.
   */
  readonly mutationEnabled: boolean;
  /** Abilities the player may cast in this Run (each unlocked by the Adaptation of the same id), in `abilityIds` order. */
  readonly unlockedAbilities: readonly AbilityId[];
}

/** The Adaptation that unlocks each Immune Cell Type. */
const immuneCellTypeUnlockedBy = {
  macrophage: 'macrophage',
  neutrophil: 'neutrophil',
  bCell: 'bCell',
  dendriticCell: 'dendriticCell',
} as const satisfies Record<ImmuneCellTypeId, AdaptationId>;

/** The Immune Cell Type an Adaptation unlocks, if it is an unlocking Adaptation. */
export function unlockedImmuneCellType(id: AdaptationId): ImmuneCellTypeId | undefined {
  return immuneCellTypeIds.find((immuneCellTypeId) => immuneCellTypeUnlockedBy[immuneCellTypeId] === id);
}

/** Adaptations whose effect is a number of unlocked Slots. */
const slotAdaptations = ['macrophage', 'lymphVessel'] as const satisfies readonly AdaptationId[];

export function runModifiers(config: GameConfig, adaptations: AdaptationLevels): RunModifiers {
  const lymphNodeBase = { ...config.lymphNode };
  for (const [id, stat] of Object.entries(flatAdaptationStat) as [keyof typeof flatAdaptationStat, keyof LymphNodeConfig][]) {
    lymphNodeBase[stat] += adaptationEffect(config, id, adaptations[id]);
  }
  const lymphNodeMultipliers: Partial<Record<keyof LymphNodeConfig, number>> = {};
  for (const [id, stat] of Object.entries(percentageAdaptationStat) as [
    keyof typeof percentageAdaptationStat,
    keyof LymphNodeConfig,
  ][]) {
    lymphNodeMultipliers[stat] = 1 + adaptationEffect(config, id, adaptations[id]);
  }
  const unlockedImmuneCellTypes = immuneCellTypeIds.filter((id) => adaptations[immuneCellTypeUnlockedBy[id]] > 0);
  return {
    lymphNodeBase,
    lymphNodeMultipliers,
    startingAtp: config.startingAtp + adaptationEffect(config, 'atpReserve', adaptations.atpReserve),
    runUpgradeCostMultiplier: 1 - adaptationEffect(config, 'cheaperSynthesis', adaptations.cheaperSynthesis),
    unlockedSlotCount: Math.min(
      config.slots.count,
      slotAdaptations.reduce((sum, id) => sum + adaptationEffect(config, id, adaptations[id]), 0),
    ),
    unlockedImmuneCellTypes,
    mutationEnabled:
      combatImmuneCellTypeIds.filter(
        (id) => unlockedImmuneCellTypes.includes(id) && config.immuneCellTypes[id].damageType !== 'neutral',
      ).length >= 2,
    unlockedAbilities: abilityIds.filter((id) => adaptations[id] > 0),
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
  /** Runs that reached Run End (Collapse or Contraction); the Run in progress is number `runsCompleted + 1`. */
  readonly runsCompleted: number;
  /** Bosses defeated across all completed Runs. */
  readonly bossesDefeated: number;
  /**
   * Highest Memory per minute of any completed Run (docs/design/offline-gain.md):
   * its Memory Payout over its Waves reached, each counted as a whole Wave.
   * 0 before the first Run End. Sets the Offline Gain.
   */
  readonly bestMemoryPerMinute: number;
}

export function newMetaProgress(): MetaProgress {
  return { memory: 0, adaptations: noAdaptations, bestWave: 0, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 };
}

/** Memory price of raising an Adaptation from `level` to `level + 1`: ⌈baseCost × costGrowth^level⌉. */
export function adaptationCost(config: GameConfig, id: AdaptationId, level: number): number {
  const { baseCost, costGrowth } = config.adaptations[id];
  return Math.ceil(baseCost * costGrowth ** level - COST_EPSILON);
}

export type AdaptationPurchaseResult =
  | { readonly ok: true; readonly progress: MetaProgress }
  | { readonly ok: false; readonly reason: 'insufficientMemory' | 'maxLevel' | 'requiresAdaptation' | 'notRevealed' };

/**
 * Whether the Memory Tree shows an Adaptation and it can be bought: Best Wave
 * has reached its Reveal Wave and the Adaptation it `requires` is bought. A
 * bought Adaptation stays available (old saves may predate its Reveal Wave).
 */
export function isAdaptationAvailable(config: GameConfig, progress: MetaProgress, id: AdaptationId): boolean {
  return progress.adaptations[id] > 0 || (isRevealed(config, progress, id) && isRequirementMet(config, progress, id));
}

function isRevealed(config: GameConfig, progress: MetaProgress, id: AdaptationId): boolean {
  return progress.bestWave >= config.adaptations[id].revealWave;
}

function isRequirementMet(config: GameConfig, progress: MetaProgress, id: AdaptationId): boolean {
  const required = config.adaptations[id].requires;
  return required === undefined || progress.adaptations[required] > 0;
}

/**
 * The nearest Reveal Wave above Best Wave that still hides an unbought
 * Adaptation, for the Memory Tree hint; null when none is left.
 */
export function nextRevealWave(config: GameConfig, progress: MetaProgress): number | null {
  const waves = adaptationIds
    .filter((id) => progress.adaptations[id] === 0)
    .map((id) => config.adaptations[id].revealWave)
    .filter((wave) => wave > progress.bestWave);
  return waves.length > 0 ? Math.min(...waves) : null;
}

/** Buys the next level of an Adaptation with Memory. */
export function purchaseAdaptation(
  config: GameConfig,
  progress: MetaProgress,
  id: AdaptationId,
): AdaptationPurchaseResult {
  if (progress.adaptations[id] === 0) {
    if (!isRequirementMet(config, progress, id)) return { ok: false, reason: 'requiresAdaptation' };
    if (!isRevealed(config, progress, id)) return { ok: false, reason: 'notRevealed' };
  }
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

/**
 * Applies a Run End to the meta progression: pays out Memory, updates the Best
 * Wave and the best Memory per minute, and counts the Run and its defeated bosses.
 */
export function recordRunEnd(config: GameConfig, progress: MetaProgress, runEnd: RunEndSummary): RunEndRecord {
  const bossWaves = runEnd.bossDefeats.map((defeat) => defeat.wave);
  const payout = memoryPayout(config, runEnd.waveReached, progress.adaptations, bossWaves);
  const isNewBestWave = runEnd.waveReached > progress.bestWave;
  const waveMinutes = (runEnd.waveReached * config.waves.durationSeconds) / 60;
  const memoryPerMinute = waveMinutes > 0 ? payout / waveMinutes : 0;
  return {
    progress: {
      ...progress,
      memory: progress.memory + payout,
      bestWave: isNewBestWave ? runEnd.waveReached : progress.bestWave,
      runsCompleted: progress.runsCompleted + 1,
      bossesDefeated: progress.bossesDefeated + runEnd.bossDefeats.length,
      bestMemoryPerMinute: Math.max(progress.bestMemoryPerMinute, memoryPerMinute),
    },
    memoryPayout: payout,
    isNewBestWave,
  };
}

export interface OfflineGain {
  /** Memory earned while away (whole Memory, rounded down). */
  readonly memory: number;
  /** Away seconds that counted: at most `maxAwayHours`; 0 when nothing is earned. */
  readonly countedSeconds: number;
  /** True when the away time was longer than `maxAwayHours` and was cut to it. */
  readonly capped: boolean;
}

const noOfflineGain: OfflineGain = { memory: 0, countedSeconds: 0, capped: false };

/**
 * Memory for `awaySeconds` away from the game (docs/design/offline-gain.md):
 * ⌊fraction × bestMemoryPerMinute × counted minutes⌋, counting at most
 * `maxAwayHours`. Nothing below `minAwaySeconds`, for a negative (clock moved
 * back) or unreadable away time, or before the first completed Run. The
 * caller measures the away time; the simulation never reads the clock.
 */
export function offlineGain(config: GameConfig, progress: MetaProgress, awaySeconds: number): OfflineGain {
  const { fraction, maxAwayHours, minAwaySeconds } = config.offlineGain;
  if (!Number.isFinite(awaySeconds) || awaySeconds < minAwaySeconds || progress.bestMemoryPerMinute <= 0) {
    return noOfflineGain;
  }
  const maxSeconds = maxAwayHours * 3600;
  const countedSeconds = Math.min(awaySeconds, maxSeconds);
  const memory = Math.floor(fraction * progress.bestMemoryPerMinute * (countedSeconds / 60) + FLOOR_EPSILON);
  return { memory, countedSeconds, capped: awaySeconds > maxSeconds };
}

/** Adds an Offline Gain's Memory to the meta progression. */
export function applyOfflineGain(progress: MetaProgress, gain: OfflineGain): MetaProgress {
  return gain.memory > 0 ? { ...progress, memory: progress.memory + gain.memory } : progress;
}
