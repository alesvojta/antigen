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

import type { DamageType } from '../sim/damage';

/**
 * Pathogen Types (GLOSSARY: Pathogen Type). Candida Spores only come from
 * destroyed Candida; Schistosoma is the boss of the Boss Waves.
 */
export type PathogenTypeId = 'streptococcus' | 'influenza' | 'candida' | 'candidaSpore' | 'schistosoma';

export const pathogenTypeIds: readonly PathogenTypeId[] = ['streptococcus', 'influenza', 'candida', 'candidaSpore', 'schistosoma'];

/** Immune Cell Types that fight: each attacks with its own Damage Type. */
export type CombatImmuneCellTypeId = 'macrophage' | 'neutrophil' | 'bCell';

/**
 * Support Immune Cell Types (GLOSSARY: Dendritic Cell): no attack and no
 * Damage Type; they act through Antigen Presentation.
 */
export type SupportImmuneCellTypeId = 'dendriticCell';

/** Immune Cell Types (GLOSSARY: Immune Cell Type). */
export type ImmuneCellTypeId = CombatImmuneCellTypeId | SupportImmuneCellTypeId;

export const combatImmuneCellTypeIds: readonly CombatImmuneCellTypeId[] = ['macrophage', 'neutrophil', 'bCell'];

export const supportImmuneCellTypeIds: readonly SupportImmuneCellTypeId[] = ['dendriticCell'];

export const immuneCellTypeIds: readonly ImmuneCellTypeId[] = [...combatImmuneCellTypeIds, ...supportImmuneCellTypeIds];

/** Differentiated Types of the combat Immune Cell Types; they keep its Damage Type. */
export type CombatDifferentiatedTypeId =
  | 'm1Macrophage'
  | 'm2Macrophage'
  | 'netoticNeutrophil'
  | 'degranulatingNeutrophil'
  | 'plasmaCell'
  | 'memoryBCell';

/** Differentiated Types of the Dendritic Cell. */
export type SupportDifferentiatedTypeId = 'conventionalDendriticCell' | 'plasmacytoidDendriticCell';

/** Differentiated Types (GLOSSARY: Differentiated Type), two per Immune Cell Type. */
export type DifferentiatedTypeId = CombatDifferentiatedTypeId | SupportDifferentiatedTypeId;

/** In pairs, in the order of their Immune Cell Types. */
export const combatDifferentiatedTypeIds: readonly CombatDifferentiatedTypeId[] = [
  'm1Macrophage',
  'm2Macrophage',
  'netoticNeutrophil',
  'degranulatingNeutrophil',
  'plasmaCell',
  'memoryBCell',
];

export const supportDifferentiatedTypeIds: readonly SupportDifferentiatedTypeId[] = [
  'conventionalDendriticCell',
  'plasmacytoidDendriticCell',
];

/** In pairs, in the order of their Immune Cell Types. */
export const differentiatedTypeIds: readonly DifferentiatedTypeId[] = [
  ...combatDifferentiatedTypeIds,
  ...supportDifferentiatedTypeIds,
];

/** GLOSSARY: Slot Site. */
export type SlotSiteId = 'bloodVessel' | 'lymphDuct' | 'lymphoidFollicle';

export const slotSiteIds: readonly SlotSiteId[] = ['bloodVessel', 'lymphDuct', 'lymphoidFollicle'];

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

/** Adaptations in the Memory Tree (GLOSSARY: Adaptation). */
export type AdaptationId =
  | 'macrophage'
  | 'neutrophil'
  | 'bCell'
  | 'dendriticCell'
  | 'lymphVessel'
  | 'strongerLymphNode'
  | 'resilience'
  | 'healing'
  | 'atpReserve'
  | 'efficientMetabolism'
  | 'cheaperSynthesis'
  | 'immunologicalMemory'
  | 'acceleration'
  | 'fever'
  | 'inflammation'
  | 'vaccination';

/** Display order of Adaptations within their Memory Tree branch. */
export const adaptationIds: readonly AdaptationId[] = [
  'macrophage',
  'neutrophil',
  'bCell',
  // After B Cell: the greedy headless strategy buys the first affordable unlock in this order.
  'dendriticCell',
  'lymphVessel',
  'strongerLymphNode',
  'resilience',
  'healing',
  'atpReserve',
  'efficientMetabolism',
  'cheaperSynthesis',
  'acceleration',
  'fever',
  'inflammation',
  'immunologicalMemory',
  'vaccination',
];

/** GLOSSARY: Ability. Each is unlocked by the Adaptation of the same id (docs/design/abilities.md). */
export type AbilityId = 'fever' | 'inflammation' | 'vaccination';

/** Ability Bar order (keys 1, 2, 3). */
export const abilityIds: readonly AbilityId[] = ['fever', 'inflammation', 'vaccination'];

/** Memory Tree branches (GLOSSARY: Memory Tree), in display order. */
export type MemoryTreeBranch = 'innate' | 'adaptive' | 'body';

export const memoryTreeBranches: readonly MemoryTreeBranch[] = ['innate', 'adaptive', 'body'];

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

export interface SlotConfig {
  /** Number of Slot positions around the Lymph Node (unlocked one by one through Adaptations). */
  readonly count: number;
  /** Slots sit on this circle around the Lymph Node centre. */
  readonly ringRadius: number;
}

/**
 * Passive bonus of a Slot Site to the Immune Cell in its Slot, as fractions
 * (0.2 = +20 %) of its final stats (after Level, milestones and
 * Differentiation). Omitted = no bonus. It never changes Engulf, Slow,
 * Opsonization or splash.
 */
export interface SlotSiteBonusConfig {
  /** Attack range of a combat Immune Cell. */
  readonly rangeBonus?: number;
  /** Attack speed of a combat Immune Cell. */
  readonly attackSpeedBonus?: number;
  /** All damage of a combat Immune Cell: hits, Degranulation and Tissue Repair. */
  readonly damageBonus?: number;
  /** Relative raise of a Dendritic Cell's Antigen Presentation bonus (0.15: +30 % → +34.5 %); its reach stays. */
  readonly antigenPresentationBonus?: number;
}

export interface SlotSiteConfig {
  readonly bonuses: Readonly<Record<SlotSiteId, SlotSiteBonusConfig>>;
  /**
   * The first this many Slots in unlock order hold every Slot Site at least
   * once. All Slots split among the Slot Sites as evenly as possible (8 Slots:
   * 3/3/2), which Slot Sites get fewer is random per Run.
   */
  readonly everySiteWithinFirstSlots: number;
}

/**
 * Level 1 stats and effects of an Immune Cell Type or a Differentiated Type
 * (everything that governs how an Immune Cell fights). Effects marked "does
 * not grow with Level" stay as configured at every Level.
 */
export interface ImmuneCellStatsConfig {
  /** Damage per attack at Level 1. */
  readonly damage: number;
  /** Attacks per second at Level 1. */
  readonly attacksPerSecond: number;
  /** Attack range, measured from the Slot position to the Pathogen centre. */
  readonly range: number;
  /**
   * Engulf: an attack on a Pathogen at or below this fraction of its max HP
   * destroys it outright, unless the normal hit would destroy it anyway
   * (then it is a normal kill, without Digestion). 0 or absent = never Engulfs.
   */
  readonly engulfThreshold?: number;
  /** Engulf threshold against an Opsonized Pathogen (M1 Macrophage); absent = `engulfThreshold`. */
  readonly opsonizedEngulfThreshold?: number;
  /** Digestion after an Engulf: seconds without attacking. */
  readonly digestionSeconds?: number;
  /**
   * Splash (the Neutrophil's Oxidative Burst): an attack also hits every
   * Pathogen within this distance of the target's centre. Does not grow with Level.
   */
  readonly splashRadius?: number;
  /** Every Pathogen an attack hits is slowed. Does not grow with Level. */
  readonly slow?: SlowConfig;
  /**
   * With a projectile speed, attacks are homing projectiles (like the Lymph
   * Node's) instead of direct strikes; the hit lands when the projectile arrives.
   */
  readonly projectileSpeed?: number;
  /**
   * Every Pathogen an attack hits is Opsonized (antibodies), and the Immune
   * Cell prefers targets not yet Opsonized. Does not grow with Level.
   */
  readonly opsonization?: OpsonizationConfig;
  /**
   * Antibodies per attack (Plasma Cell), each at a different Pathogen chosen
   * by the usual target rule; absent = 1.
   */
  readonly antibodiesPerAttack?: number;
  /** 'mostHp': aims at the Pathogen in range with the most current HP (Memory B Cell); absent = the usual rule. */
  readonly targetPriority?: 'mostHp';
  /** Every attack lays a NET at its target (NETotic Neutrophil). Does not grow with Level. */
  readonly net?: NetConfig;
  /** Every Pathogen an attack hits suffers Degranulation (Degranulating Neutrophil). */
  readonly degranulation?: DegranulationConfig;
  /**
   * Tissue Repair (M2 Macrophage): Lymph Node HP healed per second at Level 1,
   * growing with Level like damage (milestones included).
   */
  readonly tissueRepairPerSecond?: number;
}

/** GLOSSARY: Immune Cell Type, one that fights. */
export interface CombatImmuneCellTypeConfig extends ImmuneCellStatsConfig {
  /** Its Differentiated Types keep it too. */
  readonly damageType: DamageType;
  /** ATP to place this Immune Cell Type into an empty Slot during a Run. */
  readonly placementCost: number;
}

/**
 * GLOSSARY: Antigen Presentation, at Level 1 of a Dendritic Cell kind. Levels
 * grow only the damage bonus (`antigenPresentationLevels`); several Dendritic
 * Cells never stack: the strongest bonus and the strongest slowdown apply.
 */
export interface AntigenPresentationConfig {
  /**
   * Extra damage of every Immune Cell in a Slot whose centre is at most `range`
   * from the Dendritic Cell's Slot (0.25 = +25 %): all its damage, Degranulation
   * and Tissue Repair included.
   */
  readonly damageBonus: number;
  /** Slot centre to Slot centre. Does not grow with Level. */
  readonly range: number;
  /**
   * Every Resistance increase at a Mutation shrinks by this fraction while a
   * Dendritic Cell is placed (0.3 = 30 % smaller); drops are unchanged. Does not grow with Level.
   */
  readonly mutationSlowdown: number;
}

/** GLOSSARY: Dendritic Cell. A support Immune Cell Type: no attack, no Damage Type. */
export interface SupportImmuneCellTypeConfig {
  readonly placementCost: number;
  readonly antigenPresentation: AntigenPresentationConfig;
}

/** Any Immune Cell Type's config; `placementCost` is shared, the rest depends on the role. */
export type ImmuneCellTypeConfig = CombatImmuneCellTypeConfig | SupportImmuneCellTypeConfig;

/**
 * GLOSSARY: Differentiated Type. Its own Level 1 stats replace those of its
 * Immune Cell Type; the Damage Type stays that of the Immune Cell Type.
 */
export interface CombatDifferentiatedTypeConfig extends ImmuneCellStatsConfig {
  /** The Immune Cell Type that can differentiate into it. */
  readonly from: CombatImmuneCellTypeId;
}

/** A Differentiated Type of the Dendritic Cell: its own Antigen Presentation replaces the Dendritic Cell's. */
export interface SupportDifferentiatedTypeConfig {
  readonly from: SupportImmuneCellTypeId;
  readonly antigenPresentation: AntigenPresentationConfig;
}

export type DifferentiatedTypeConfig = CombatDifferentiatedTypeConfig | SupportDifferentiatedTypeConfig;

/**
 * How the Antigen Presentation damage bonus grows with Level (shared by all
 * Dendritic Cell kinds): bonus(L) = Level 1 bonus × (1 + growthPerLevel × (L − 1)
 * + growthPerMilestone × ⌊L / milestoneInterval⌋). Added, not multiplied like
 * damage: the bonus acts on Immune Cells that grow themselves.
 */
export interface AntigenPresentationLevelConfig {
  readonly growthPerLevel: number;
  readonly growthPerMilestone: number;
}

/** GLOSSARY: NET. A temporary area that strongly slows the Pathogens inside; it deals no damage. */
export interface NetConfig {
  readonly radius: number;
  readonly durationSeconds: number;
  /** Slow of every Pathogen whose centre is inside (0.7 = 70 % slower); the strongest Slow applies. */
  readonly slowStrength: number;
  /**
   * The NET re-applies its Slow every step for this long, so it ends this
   * soon after the Pathogen leaves the NET (or the NET expires).
   */
  readonly slowRefreshSeconds: number;
  /** NETs per Immune Cell; a new one replaces its oldest. */
  readonly maxPerImmuneCell: number;
}

/** GLOSSARY: Degranulation. Damage over time; the strongest applies, a repeat hit refreshes it. */
export interface DegranulationConfig {
  /** Damage per second as a fraction of the hit's damage (the Immune Cell's damage before modifiers). */
  readonly damageFractionPerSecond: number;
  readonly durationSeconds: number;
}

export interface SlowConfig {
  /** Fraction of movement speed taken away (0.4 = 40 % slower). */
  readonly strength: number;
  readonly durationSeconds: number;
}

/** GLOSSARY: Opsonization. An Opsonized Pathogen takes more damage from every source. */
export interface OpsonizationConfig {
  /** Fraction of extra damage taken (0.3 = +30 %). */
  readonly strength: number;
  readonly durationSeconds: number;
}

/** One formula for the Levels of every Immune Cell Type (GLOSSARY: Level). */
export interface ImmuneCellLevelConfig {
  /** ATP to go from Level L to L + 1: ⌈baseCost × costGrowth^(L − 1) × Cheaper Synthesis⌉ */
  readonly baseCost: number;
  readonly costGrowth: number;
  /** Each Level above 1 adds this fraction of the Level 1 damage (0.25 = +25 %). */
  readonly damagePerLevel: number;
  /** Each Level above 1 adds this fraction of the Level 1 attack speed. */
  readonly attackSpeedPerLevel: number;
  /** Every this many Levels (10, 20, 30, … for 10) is a milestone Level. */
  readonly milestoneInterval: number;
  /**
   * Each milestone Level reached multiplies damage by this, on top of the
   * per-Level gains: damage × milestoneDamageMultiplier^⌊Level / milestoneInterval⌋.
   */
  readonly milestoneDamageMultiplier: number;
}

/** GLOSSARY: Apoptosis. The player removes an Immune Cell during a Run to free its Slot. */
export interface ApoptosisConfig {
  /** Fraction of the ATP invested in the Immune Cell (placement and Levels) given back, rounded down. */
  readonly refundFraction: number;
}

export interface PathogenTypeConfig {
  readonly radius: number;
  /** HP in Wave 1; scaled by `waves.hpGrowth` per Wave. */
  readonly hp: number;
  readonly speed: number;
  /** Damage per second dealt to the Lymph Node while in contact. */
  readonly contactDamagePerSecond: number;
  readonly atpReward: number;
  /**
   * Spawn budget one spawn (a whole group) uses, counted in Streptococcus
   * spawns: the Wave spawn schedule yields one unit per spawn interval.
   */
  readonly spawnWeight: number;
  /** Pathogens per spawn, appearing together around one point of the battlefield edge. */
  readonly spawnGroup?: SpawnGroupConfig;
  /** On destruction (by any means), the Pathogen splits into Pathogens of another Pathogen Type. */
  readonly split?: SplitConfig;
  /** Marks a boss (docs/design/boss-wave.md): spawned only at the start of a Boss Wave, see `bossWave`. */
  readonly boss?: BossConfig;
}

/** What sets a boss Pathogen Type apart from the others. */
export interface BossConfig {
  /** Fraction of its max HP it regenerates per second, except while Opsonized (0.02 = 2 %). */
  readonly regenerationFractionPerSecond: number;
  /** Slow and NET act on it at this fraction of their strength (0.5 = half as strong). */
  readonly slowFactor: number;
  /** True: Engulf never works on it; the attack is a normal hit instead. */
  readonly engulfImmune: boolean;
  /**
   * Its HP is multiplied by this for every Boss Wave before its own, on top of
   * `waves.hpGrowth`, so later bosses keep up with the player's Milestones.
   */
  readonly hpGrowthPerBossWave: number;
  /**
   * While in contact it also deals this fraction of the Lymph Node's max HP per
   * second (0.05 = 5 %), so it stays dangerous however much max HP the player has.
   */
  readonly contactMaxHpFractionPerSecond: number;
}

/** GLOSSARY: Boss Wave. Every `interval`-th Wave starts with one boss on the battlefield edge. */
export interface BossWaveConfig {
  /** Waves interval, 2 × interval, … are Boss Waves. */
  readonly interval: number;
  /** The boss Pathogen Type (it must have `boss`). */
  readonly pathogenTypeId: PathogenTypeId;
  /** The usual spawn rate in a Boss Wave is multiplied by this (0.6 = 60 %). */
  readonly spawnRateFactor: number;
}

export interface SpawnGroupConfig {
  readonly size: number;
  /** Each member spawns within this distance of the group's point on the battlefield edge. */
  readonly spread: number;
}

export interface SplitConfig {
  readonly pathogenTypeId: PathogenTypeId;
  readonly count: number;
  /** The new Pathogens appear evenly around the destroyed one, this far from its centre. */
  readonly distance: number;
}

export interface WaveConfig {
  /** A new Wave starts every this many seconds, regardless of remaining Pathogens. */
  readonly durationSeconds: number;
  /** Pathogen Type of every Wave before `firstThemedWave`, and the rest of each themed Wave. */
  readonly basePathogenTypeId: PathogenTypeId;
  /** From this Wave on, Waves take their main Pathogen Type from `themeCycle`. */
  readonly firstThemedWave: number;
  /** Main Pathogen Types of consecutive Waves from `firstThemedWave`, repeating. */
  readonly themeCycle: readonly PathogenTypeId[];
  /** Share of spawns (a group counts once) that are the Wave's main Pathogen Type; the rest are the base type. */
  readonly themeShare: number;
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

export interface AdaptationConfig {
  readonly branch: MemoryTreeBranch;
  /**
   * Reveal Wave: the Memory Tree shows the Adaptation, and it can be bought,
   * once Best Wave reaches this (docs/design/progressive-reveal.md).
   */
  readonly revealWave: number;
  /** Adaptation that must be bought (level ≥ 1) before this one can be. */
  readonly requires?: AdaptationId;
  /** cost(level) = ⌈baseCost × costGrowth^level⌉ (whole Memory) */
  readonly baseCost: number;
  readonly costGrowth: number;
  /**
   * Effect of each level; its meaning depends on the Adaptation:
   * a flat bonus to a starting Lymph Node stat or starting ATP, a fraction
   * (0.1 = +10 %) for ATP gain and Memory Payout, a compounding fraction
   * per level for Stronger Lymph Node and Resilience (Lymph Node damage and
   * max HP × (1 + effect)^level, applied after Run Upgrades), a per-level cost factor
   * reduction for Cheaper Synthesis (cost × (1 − effect)^level), extra
   * game speed steps for Acceleration, or unlocked Slots for Macrophage
   * (which also unlocks the Macrophage Immune Cell Type) and Lymph Vessel.
   * Unused for Neutrophil, B Cell and Dendritic Cell, which only unlock their Immune Cell Type,
   * and for Fever, Inflammation and Vaccination, which only unlock their Ability (see `abilities`).
   */
  readonly effectPerLevel: number;
  /** Highest purchasable level (`Infinity` for no cap). */
  readonly maxLevel: number;
}

/**
 * GLOSSARY: Mutation. At the start of every Wave from the 2nd on, Resistance
 * changes by the share of HP each Damage Type removed in the previous Wave
 * (Neutral counts in the total, overkill does not).
 */
export interface MutationConfig {
  /** Resistance gained per unit of share: + resistancePerShare × share (0.06 = 6 percentage points for a share of 1). */
  readonly resistancePerShare: number;
  /** A Damage Type with a share below `decayBelowShare` loses this much Resistance instead (never below 0). */
  readonly decay: number;
  readonly decayBelowShare: number;
  /** Highest Resistance of any Damage Type (0.6 = 60 %). */
  readonly maxResistance: number;
}

export interface MemoryPayoutConfig {
  /**
   * payout = ⌊(base × waveReached^exponent + Σ bossShare × base × bossWave^exponent)
   * × Immunological Memory multiplier⌋, the sum over the bosses defeated (by the Wave they spawned in).
   */
  readonly base: number;
  readonly exponent: number;
  /** Share of a Boss Wave's payout each defeated boss adds (0.3 = 30 %). */
  readonly bossShare: number;
}

/** Memory granted for time away from the game (docs/design/offline-gain.md). */
export interface OfflineGainConfig {
  /** Share of the best Run's Memory per minute paid for each minute away. */
  readonly fraction: number;
  /** Away time beyond this many hours is not counted. */
  readonly maxAwayHours: number;
  /** Shorter absences give nothing (and show nothing). */
  readonly minAwaySeconds: number;
}

/** GLOSSARY: Ability, Cooldown. Every Ability's Cooldown starts when it is cast. */
export interface AbilityConfig {
  /** Game time before the Ability can be cast again. */
  readonly cooldownSeconds: number;
}

/** Fever: every Pathogen moves slower for a while. */
export interface FeverConfig extends AbilityConfig {
  readonly durationSeconds: number;
  /**
   * Fraction of speed taken away (0.4 = 40 % slower), weakened on a boss by
   * its `slowFactor` like Slow; multiplies with Slow and NET.
   */
  readonly slowStrength: number;
}

/** Inflammation: all damage to Pathogens is higher for a while. */
export interface InflammationConfig extends AbilityConfig {
  readonly durationSeconds: number;
  /** Extra damage from every source (0.5 = +50 %), after Resistance and Opsonization. */
  readonly damageBonus: number;
}

/** Vaccination: lowers the highest Resistance at once. */
export interface VaccinationConfig extends AbilityConfig {
  /** Resistance taken off (0.12 = 12 percentage points), never below 0. */
  readonly resistanceDrop: number;
}

export interface AbilitiesConfig {
  readonly fever: FeverConfig;
  readonly inflammation: InflammationConfig;
  readonly vaccination: VaccinationConfig;
}

export interface GameConfig {
  /** Fixed simulation step in seconds (ADR 0001: speed-ups add steps, never lengthen them). */
  readonly simStepSeconds: number;
  /** ATP at the start of a Run. */
  readonly startingAtp: number;
  readonly battlefield: BattlefieldConfig;
  readonly lymphNode: LymphNodeConfig;
  readonly slots: SlotConfig;
  /** GLOSSARY: Slot Site. Laid out randomly per Run (docs/design/slot-sites.md). */
  readonly slotSites: SlotSiteConfig;
  readonly immuneCellTypes: Readonly<Record<CombatImmuneCellTypeId, CombatImmuneCellTypeConfig>> &
    Readonly<Record<SupportImmuneCellTypeId, SupportImmuneCellTypeConfig>>;
  readonly immuneCellLevels: ImmuneCellLevelConfig;
  /** Level from which an Immune Cell may choose its Differentiated Type (optional, stays open). */
  readonly differentiationLevel: number;
  readonly differentiatedTypes: Readonly<Record<CombatDifferentiatedTypeId, CombatDifferentiatedTypeConfig>> &
    Readonly<Record<SupportDifferentiatedTypeId, SupportDifferentiatedTypeConfig>>;
  readonly antigenPresentationLevels: AntigenPresentationLevelConfig;
  readonly apoptosis: ApoptosisConfig;
  readonly pathogenTypes: Readonly<Record<PathogenTypeId, PathogenTypeConfig>>;
  readonly waves: WaveConfig;
  readonly bossWave: BossWaveConfig;
  /** Each Run Upgrade raises the Lymph Node stat of the same name. */
  readonly runUpgrades: Readonly<Record<RunUpgradeId, RunUpgradeConfig>>;
  /** Resistance changes at Wave starts; on only with two non-Neutral Immune Cell Types unlocked. */
  readonly mutation: MutationConfig;
  /** Memory earned at Run End. */
  readonly memoryPayout: MemoryPayoutConfig;
  /** Permanent Memory Tree purchases that shape every new Run. */
  readonly adaptations: Readonly<Record<AdaptationId, AdaptationConfig>>;
  /** Memory for time away from the game. */
  readonly offlineGain: OfflineGainConfig;
  /** Abilities the player casts during a Run (docs/design/abilities.md). */
  readonly abilities: AbilitiesConfig;
}

export const config: GameConfig = {
  simStepSeconds: 1 / 60,
  startingAtp: 0,
  battlefield: {
    radius: 300,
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
  slots: {
    count: 8,
    // Between the Lymph Node body (40) and the battlefield edge (300); with the
    // Macrophage range it reaches the Lymph Node, so Pathogens in contact are covered too.
    ringRadius: 90,
  },
  slotSites: {
    bonuses: {
      bloodVessel: { rangeBonus: 0.2 },
      lymphDuct: { attackSpeedBonus: 0.15 },
      lymphoidFollicle: { damageBonus: 0.15, antigenPresentationBonus: 0.15 },
    },
    everySiteWithinFirstSlots: 5,
  },
  immuneCellTypes: {
    macrophage: {
      damageType: 'phagocytosis',
      placementCost: 20,
      damage: 25,
      attacksPerSecond: 0.8,
      range: 90,
      engulfThreshold: 0.5,
      digestionSeconds: 1,
    },
    // M2b (docs/design/immune-cells.md): an oxidative burst that hits a small area and slows.
    neutrophil: {
      damageType: 'chemical',
      placementCost: 30,
      damage: 10,
      attacksPerSecond: 1,
      range: 80,
      splashRadius: 35,
      slow: { strength: 0.4, durationSeconds: 1.5 },
    },
    // M2b: long-range antibodies that Opsonize, so every source deals more damage.
    bCell: {
      damageType: 'targeted',
      placementCost: 35,
      damage: 5,
      attacksPerSecond: 1.25,
      range: 170,
      projectileSpeed: 400,
      // Balanced up from +30 % (docs/design/immune-cells.md).
      opsonization: { strength: 0.75, durationSeconds: 4 },
    },
    // M2c-3 (docs/design/dendritic-cell.md): support only; 130 reaches the Slots 45° and 90° away.
    dendriticCell: {
      placementCost: 40,
      antigenPresentation: { damageBonus: 0.3, range: 130, mutationSlowdown: 0.3 },
    },
  },
  immuneCellLevels: {
    baseCost: 10,
    // Gentler than Run Upgrades (1.15), so the Level 10 milestone is within reach of a mid-game Run.
    costGrowth: 1.1,
    damagePerLevel: 0.25,
    attackSpeedPerLevel: 0.05,
    milestoneInterval: 10,
    milestoneDamageMultiplier: 2,
  },
  // docs/design/differentiation.md.
  differentiationLevel: 5,
  differentiatedTypes: {
    // Kills: less damage per hit than Macrophage, but Engulfs earlier and digests faster, Opsonized Pathogens earlier still.
    m1Macrophage: {
      from: 'macrophage',
      damage: 19,
      attacksPerSecond: 0.8,
      range: 90,
      engulfThreshold: 0.6,
      opsonizedEngulfThreshold: 0.8,
      digestionSeconds: 0.5,
    },
    // Repairs tissue: half the damage, no Engulf, heals the Lymph Node.
    m2Macrophage: {
      from: 'macrophage',
      damage: 12.5,
      attacksPerSecond: 0.8,
      range: 90,
      tissueRepairPerSecond: 0.5,
    },
    // Crowd control: slower bursts, each laying a NET.
    netoticNeutrophil: {
      from: 'neutrophil',
      damage: 10,
      attacksPerSecond: 0.7,
      range: 80,
      splashRadius: 35,
      slow: { strength: 0.4, durationSeconds: 1.5 },
      net: { radius: 40, durationSeconds: 4, slowStrength: 0.7, slowRefreshSeconds: 0.1, maxPerImmuneCell: 2 },
    },
    // Damage over time instead of the Slow.
    degranulatingNeutrophil: {
      from: 'neutrophil',
      damage: 10,
      attacksPerSecond: 1,
      range: 80,
      splashRadius: 35,
      degranulation: { damageFractionPerSecond: 0.6, durationSeconds: 3 },
    },
    // Antibody factory: three weak antibodies at three Pathogens per attack.
    plasmaCell: {
      from: 'bCell',
      damage: 2,
      attacksPerSecond: 1.25,
      range: 170,
      projectileSpeed: 400,
      opsonization: { strength: 0.75, durationSeconds: 4 },
      antibodiesPerAttack: 3,
    },
    // High affinity: strong, long Opsonization of the toughest Pathogen in range.
    memoryBCell: {
      from: 'bCell',
      damage: 12,
      attacksPerSecond: 0.6,
      range: 200,
      projectileSpeed: 400,
      opsonization: { strength: 1, durationSeconds: 8 },
      targetPriority: 'mostHp',
    },
    // Presents: a stronger bonus for its neighbours, but Mutation is not slowed.
    conventionalDendriticCell: {
      from: 'dendriticCell',
      antigenPresentation: { damageBonus: 0.46, range: 130, mutationSlowdown: 0 },
    },
    // Interferon: slows Mutation strongly, its neighbours gain only a little.
    plasmacytoidDendriticCell: {
      from: 'dendriticCell',
      antigenPresentation: { damageBonus: 0.13, range: 130, mutationSlowdown: 0.7 },
    },
  },
  // The Dendritic Cell (+25 % at Level 1) presents +67 % at Level 10 and +112 % at Level 20.
  antigenPresentationLevels: { growthPerLevel: 0.12, growthPerMilestone: 0.6 },
  // docs/design/immune-cells.md: losing half the investment keeps a lineup change a decision.
  apoptosis: { refundFraction: 0.5 },
  pathogenTypes: {
    streptococcus: {
      radius: 10,
      hp: 10,
      speed: 40,
      contactDamagePerSecond: 1.5,
      atpReward: 2,
      spawnWeight: 1,
    },
    // M2b (docs/design/pathogens.md): a swarm of small, fast, fragile Pathogens.
    influenza: {
      radius: 6,
      hp: 3,
      speed: 65,
      contactDamagePerSecond: 0.5,
      atpReward: 1,
      spawnWeight: 2,
      spawnGroup: { size: 5, spread: 18 },
    },
    // M2b: slow and tough; splits into Candida Spores when destroyed.
    candida: {
      radius: 16,
      hp: 40,
      speed: 22,
      contactDamagePerSecond: 3,
      atpReward: 5,
      spawnWeight: 4,
      split: { pathogenTypeId: 'candidaSpore', count: 3, distance: 12 },
    },
    // Only from destroyed Candida, never spawned by a Wave (its spawn weight is unused).
    candidaSpore: {
      radius: 5,
      hp: 6,
      speed: 50,
      contactDamagePerSecond: 0.5,
      atpReward: 1,
      spawnWeight: 1,
    },
    // M2d-1 (docs/design/boss-wave.md): the boss, a big slow larva that regenerates.
    // Only spawned at the start of a Boss Wave (its spawn weight is unused).
    schistosoma: {
      radius: 26,
      hp: 100,
      speed: 14,
      contactDamagePerSecond: 10,
      atpReward: 40,
      spawnWeight: 1,
      boss: { regenerationFractionPerSecond: 0.02, slowFactor: 0.5, engulfImmune: true, hpGrowthPerBossWave: 1.8, contactMaxHpFractionPerSecond: 0.04 },
    },
  },
  waves: {
    durationSeconds: 25,
    basePathogenTypeId: 'streptococcus',
    firstThemedWave: 6,
    themeCycle: ['influenza', 'streptococcus', 'candida'],
    themeShare: 0.7,
    spawnIntervalSeconds: 2.5,
    spawnRateGrowth: 1.15,
    hpGrowth: 1.25,
  },
  bossWave: {
    interval: 10,
    pathogenTypeId: 'schistosoma',
    spawnRateFactor: 0.6,
  },
  runUpgrades: {
    damage: { baseCost: 5, costGrowth: 1.15, effectPerLevel: 3, maxLevel: Infinity },
    attackSpeed: { baseCost: 8, costGrowth: 1.15, effectPerLevel: 0.1, maxLevel: Infinity },
    range: { baseCost: 10, costGrowth: 1.15, effectPerLevel: 10, maxLevel: 9 },
    maxHp: { baseCost: 5, costGrowth: 1.12, effectPerLevel: 20, maxLevel: Infinity },
    regeneration: { baseCost: 8, costGrowth: 1.12, effectPerLevel: 0.5, maxLevel: Infinity },
    atpGain: { baseCost: 15, costGrowth: 1.15, effectPerLevel: 0.1, maxLevel: Infinity },
  },
  mutation: {
    resistancePerShare: 0.06,
    decay: 0.02,
    decayBelowShare: 1 / 3,
    maxResistance: 0.6,
  },
  memoryPayout: {
    base: 1.5,
    exponent: 1.5,
    bossShare: 0.3,
  },
  adaptations: {
    macrophage: { branch: 'innate', revealWave: 1, baseCost: 12, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    // Unlocks the Neutrophil Immune Cell Type only, no Slot (effectPerLevel is unused).
    neutrophil: { branch: 'innate', revealWave: 9, requires: 'macrophage', baseCost: 60, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    // Unlocks the B Cell Immune Cell Type only, no Slot (effectPerLevel is unused).
    bCell: { branch: 'adaptive', revealWave: 12, requires: 'macrophage', baseCost: 90, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    // Unlocks the Dendritic Cell Immune Cell Type only, no Slot (effectPerLevel is unused).
    dendriticCell: { branch: 'innate', revealWave: 14, requires: 'neutrophil', baseCost: 120, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    // Up to 7 more Slots: with the Macrophage's first Slot, all 8.
    lymphVessel: { branch: 'body', revealWave: 1, requires: 'macrophage', baseCost: 15, costGrowth: 1.5, effectPerLevel: 1, maxLevel: 7 },
    // Percentage Adaptations: × 1.25 per level, compounding, on (base + Run Upgrades).
    strongerLymphNode: { branch: 'body', revealWave: 1, baseCost: 8, costGrowth: 1.45, effectPerLevel: 0.25, maxLevel: Infinity },
    resilience: { branch: 'body', revealWave: 1, baseCost: 8, costGrowth: 1.45, effectPerLevel: 0.25, maxLevel: Infinity },
    healing: { branch: 'body', revealWave: 6, baseCost: 12, costGrowth: 1.45, effectPerLevel: 0.3, maxLevel: Infinity },
    atpReserve: { branch: 'body', revealWave: 6, baseCost: 10, costGrowth: 1.45, effectPerLevel: 10, maxLevel: Infinity },
    efficientMetabolism: { branch: 'body', revealWave: 9, baseCost: 15, costGrowth: 1.6, effectPerLevel: 0.1, maxLevel: Infinity },
    cheaperSynthesis: { branch: 'body', revealWave: 12, baseCost: 20, costGrowth: 1.7, effectPerLevel: 0.05, maxLevel: 10 },
    acceleration: { branch: 'body', revealWave: 12, baseCost: 30, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    immunologicalMemory: { branch: 'adaptive', revealWave: 9, baseCost: 25, costGrowth: 1.6, effectPerLevel: 0.1, maxLevel: Infinity },
    // Unlock their Ability only (effectPerLevel is unused). Vaccination needs Mutation, so Neutrophil first.
    fever: { branch: 'body', revealWave: 12, baseCost: 40, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    inflammation: { branch: 'body', revealWave: 12, baseCost: 60, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
    vaccination: { branch: 'adaptive', revealWave: 14, requires: 'neutrophil', baseCost: 100, costGrowth: 1, effectPerLevel: 1, maxLevel: 1 },
  },
  // 5 %: 8 h away pays as much as 24 minutes of the best Run, about two good Runs (docs/design/offline-gain.md).
  offlineGain: { fraction: 0.05, maxAwayHours: 8, minAwaySeconds: 60 },
  // docs/design/abilities.md (M4-1). Inflammation lasts 12 s (design 10 s) and Vaccination takes off
  // 15 percentage points (design 12), so casting gains Run 10 a clear 0.5–2 Waves, not just the bare 0.5.
  abilities: {
    fever: { cooldownSeconds: 60, durationSeconds: 8, slowStrength: 0.4 },
    inflammation: { cooldownSeconds: 75, durationSeconds: 12, damageBonus: 0.5 },
    vaccination: { cooldownSeconds: 100, resistanceDrop: 0.15 },
  },
};
