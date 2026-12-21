/**
 * Game configuration: the single home for every balancing number
 * (HP, damage, speeds, costs, growth rates, wave scaling, payouts…).
 *
 * Simulation code reads values from here and never hardcodes them, so the
 * game can be rebalanced — and run headless with alternative configs —
 * without touching logic. Sections are added as features land (M1+).
 *
 * Units: distances in battlefield units (Lymph Node at the origin), time in
 * seconds, rates per second.
 */

export type PathogenTypeId = 'streptococcus';

export type RunUpgradeId =
  | 'damage'
  | 'attackSpeed'
  | 'range'
  | 'maxHp'
  | 'regeneration'
  | 'atpGain';

export const runUpgradeIds: readonly RunUpgradeId[] = [
  'damage',
  'attackSpeed',
  'range',
  'maxHp',
  'regeneration',
  'atpGain',
];

export interface BattlefieldConfig {
  /** Pathogens spawn on this circle around the Lymph Node. */
  readonly radius: number;
}

export interface LymphNodeConfig {
  /** Body radius; Pathogens stop when their body touches it. */
  readonly radius: number;
  /** Neutral damage per attack. */
  readonly damage: number;
  readonly attacksPerSecond: number;
  /** Attack range, measured from the Lymph Node centre to the Pathogen centre. */
  readonly range: number;
  readonly maxHp: number;
  /** HP healed per second, up to max HP. */
  readonly regenerationPerSecond: number;
  /** Multiplies the ATP reward of every destroyed Pathogen. */
  readonly atpGainMultiplier: number;
  /** Speed of the homing projectiles fired by the Lymph Node. */
  readonly projectileSpeed: number;
}

export interface PathogenTypeConfig {
  readonly radius: number;
  /** HP in Wave 1; scaled by `waves.hpGrowth` per Wave. */
  readonly hp: number;
  readonly speed: number;
  /** Damage per second dealt to the Lymph Node while in contact. */
  readonly contactDamagePerSecond: number;
  readonly atpReward: number;
}

export interface WaveConfig {
  /** A new Wave starts every this many seconds, regardless of remaining Pathogens. */
  readonly durationSeconds: number;
  /** Pathogen Type spawned in every Wave (M1 has only one). */
  readonly pathogenTypeId: PathogenTypeId;
  /** Seconds between spawns in Wave 1. */
  readonly spawnIntervalSeconds: number;
  /** Spawn rate multiplier per Wave: rate(w) = rate(1) × spawnRateGrowth^(w−1). */
  readonly spawnRateGrowth: number;
  /** Pathogen HP multiplier per Wave: hp(w) = hp × hpGrowth^(w−1). */
  readonly hpGrowth: number;
}

export interface RunUpgradeConfig {
  /** cost(level) = ⌈baseCost × costGrowth^level⌉ (whole ATP) */
  readonly baseCost: number;
  readonly costGrowth: number;
  /** Added to the matching Lymph Node stat per level. */
  readonly effectPerLevel: number;
  /** Highest purchasable level (`Infinity` for no cap). */
  readonly maxLevel: number;
}

export interface GameConfig {
  /** Fixed simulation step in seconds (ADR 0001: speed-ups add steps, never lengthen them). */
  readonly simStepSeconds: number;
  /** ATP at the start of a Run. */
  readonly startingAtp: number;
  readonly battlefield: BattlefieldConfig;
  readonly lymphNode: LymphNodeConfig;
  readonly pathogenTypes: Readonly<Record<PathogenTypeId, PathogenTypeConfig>>;
  readonly waves: WaveConfig;
  /** Each Run Upgrade raises the Lymph Node stat of the same name. */
  readonly runUpgrades: Readonly<Record<RunUpgradeId, RunUpgradeConfig>>;
}

export const config: GameConfig = {
  simStepSeconds: 1 / 60,
  startingAtp: 0,
  battlefield: {
    radius: 260,
  },
  lymphNode: {
    radius: 40,
    damage: 10,
    attacksPerSecond: 1,
    range: 200,
    maxHp: 100,
    regenerationPerSecond: 0,
    atpGainMultiplier: 1,
    projectileSpeed: 500,
  },
  pathogenTypes: {
    streptococcus: {
      radius: 10,
      hp: 15,
      speed: 40,
      contactDamagePerSecond: 1.5,
      atpReward: 2,
    },
  },
  waves: {
    durationSeconds: 25,
    pathogenTypeId: 'streptococcus',
    spawnIntervalSeconds: 2.5,
    spawnRateGrowth: 1.15,
    hpGrowth: 1.25,
  },
  runUpgrades: {
    damage: { baseCost: 5, costGrowth: 1.15, effectPerLevel: 3, maxLevel: Infinity },
    attackSpeed: { baseCost: 8, costGrowth: 1.15, effectPerLevel: 0.1, maxLevel: Infinity },
    range: { baseCost: 10, costGrowth: 1.15, effectPerLevel: 10, maxLevel: 10 },
    maxHp: { baseCost: 5, costGrowth: 1.12, effectPerLevel: 20, maxLevel: Infinity },
    regeneration: { baseCost: 8, costGrowth: 1.12, effectPerLevel: 0.5, maxLevel: Infinity },
    atpGain: { baseCost: 15, costGrowth: 1.15, effectPerLevel: 0.1, maxLevel: Infinity },
  },
};
