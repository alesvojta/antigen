import {
  combatDifferentiatedTypeIds,
  combatImmuneCellTypeIds,
  differentiatedTypeIds,
  supportDifferentiatedTypeIds,
  supportImmuneCellTypeIds,
  runUpgradeIds,
  type AntigenPresentationConfig,
  type CombatDifferentiatedTypeId,
  type CombatImmuneCellTypeId,
  type AbilityId,
  type DifferentiatedTypeId,
  type GameConfig,
  type ImmuneCellStatsConfig,
  type ImmuneCellTypeId,
  type SupportDifferentiatedTypeId,
  type SupportImmuneCellTypeId,
  type LymphNodeConfig,
  type NetConfig,
  type PathogenTypeId,
  type RunUpgradeConfig,
  type RunUpgradeId,
  slotSiteIds,
  type SlotSiteBonusConfig,
  type SlotSiteId,
} from '../data/config';
import { advanceAbilities, createAbilityStates, feverSlowStrength, inflammationDamageMultiplier, type AbilityState, type Vaccination } from './abilities';
import { resistedDamageTypes, type DamageType, type ResistanceValues, type ResistedDamageType } from './damage';
import { noAdaptations, runModifiers, type AdaptationLevels, type LymphNodeMultipliers } from './metaProgress';
import { createRng, type Rng } from './rng';

/** Tolerance for comparing accumulated float time against fixed step boundaries. */
const TIME_EPSILON = 1e-9;
/** Tolerance for float drift in positions, in battlefield units. */
const DISTANCE_EPSILON = 1e-6;
/** Tolerance for float noise in exponential costs before rounding up to whole ATP. */
const COST_EPSILON = 1e-9;

/** Current Lymph Node stats: config base values plus Run Upgrades. */
export interface LymphNode {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly hp: number;
  readonly maxHp: number;
  readonly damage: number;
  readonly attacksPerSecond: number;
  readonly range: number;
  readonly regenerationPerSecond: number;
  readonly atpGainMultiplier: number;
}

/**
 * A homing shot: it follows its target and always hits, or vanishes if the
 * target is gone. Fired by the Lymph Node or by an Immune Cell (a B Cell's antibodies).
 */
export interface Projectile {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly targetId: number;
  readonly damage: number;
  readonly damageType: DamageType;
  readonly speed: number;
  /** Immune Cell Type that fired it, or null for the Lymph Node. */
  readonly immuneCellTypeId: CombatImmuneCellTypeId | null;
  /**
   * Who fired it: the Immune Cell's kind at the time (its Differentiated Type
   * once differentiated) or the Lymph Node. Its damage is recorded under it
   * and its hit statuses are that kind's.
   */
  readonly source: DamageSource;
}

/**
 * A Pathogen on the battlefield. Every Pathogen is created by `addPathogen`,
 * moves at `pathogenSpeed` and takes damage through `damageTaken`, so status
 * effects (slowing, Opsonization) can add their fields and hook in there.
 */
export interface Pathogen {
  readonly id: number;
  readonly pathogenTypeId: PathogenTypeId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  /**
   * Wave whose HP scaling the Pathogen has: the Wave it spawned in. Candida
   * Spores take their Candida's, wherever it is destroyed.
   */
  readonly wave: number;
  /** Run time it appeared (`elapsedSeconds`). */
  readonly spawnedAtSeconds: number;
  /** True once the Pathogen has reached the Lymph Node; it stays and deals contact damage. */
  readonly inContact: boolean;
  /** Slowing in effect (e.g. from a Neutrophil's burst), or null. */
  readonly slow: Slow | null;
  /** Opsonization in effect (from a B Cell's antibodies), or null; the Pathogen is Opsonized while set. */
  readonly opsonization: Opsonization | null;
  /** Degranulation in effect (from a Degranulating Neutrophil), or null. */
  readonly degranulation: Degranulation | null;
}

/**
 * A timed Pathogen status. Statuses of one kind do not stack: the strongest
 * one applies, and a repeat hit at least as strong refreshes its duration.
 */
export interface TimedStatus {
  readonly strength: number;
  readonly secondsLeft: number;
}

/** Cuts a Pathogen's movement speed; `strength` is the fraction taken away (0.4 = 40 % slower). */
export type Slow = TimedStatus;

/**
 * GLOSSARY: Opsonization. An Opsonized Pathogen takes more damage from every
 * source; `strength` is the extra fraction (0.3 = +30 %).
 */
export type Opsonization = TimedStatus;

/**
 * GLOSSARY: Degranulation. Chemical damage over time; `strength` is the
 * damage per second (before Resistance and Opsonization), recorded under `source`.
 */
export interface Degranulation extends TimedStatus {
  readonly source: DamageSource;
}

/**
 * GLOSSARY: NET. An area laid by a NETotic Neutrophil's attack: Pathogens
 * whose centre is inside are strongly slowed; it deals no damage. NETs of an
 * Immune Cell removed by Apoptosis stay until they expire.
 */
export interface Net {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly secondsLeft: number;
  /** Its full lifetime, e.g. for fading it out. */
  readonly durationSeconds: number;
  /** The Immune Cell that laid it. */
  readonly immuneCellId: number;
  /** Slow of the Pathogens inside (0.7 = 70 % slower). */
  readonly slowStrength: number;
}

/**
 * Fixed place on the ring around the Lymph Node (GLOSSARY: Slot). Index 0 is
 * the first Slot unlocked; Slots unlock in coverage order N, S, E, W, then the
 * diagonals. Coordinates are screen-like: north is negative y.
 */
export interface Slot {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly unlocked: boolean;
  /** GLOSSARY: Slot Site. Set at `createRun`, locked Slots included; see `slotSiteBonus`. */
  readonly slotSite: SlotSiteId;
  readonly immuneCell: ImmuneCell | null;
}

/** An Immune Cell placed in a Slot until the Run ends or its Apoptosis (GLOSSARY: Immune Cell). */
export interface ImmuneCell {
  readonly id: number;
  readonly immuneCellTypeId: ImmuneCellTypeId;
  /** Its Differentiated Type after Differentiation, else null; its config then governs the Immune Cell. */
  readonly differentiatedTypeId: DifferentiatedTypeId | null;
  readonly slotIndex: number;
  /** Same as its Slot's position. */
  readonly x: number;
  readonly y: number;
  readonly level: number;
  /** Current stats at this Level (0 damage and attack speed for a Dendritic Cell, which never attacks). */
  readonly damage: number;
  /** Product of the milestone Levels reached so far (1 below the first milestone); already part of `damage`. */
  readonly damageMultiplier: number;
  readonly attacksPerSecond: number;
  /** Attack range; for a Dendritic Cell, the reach of its Antigen Presentation (Slot centre to Slot centre). */
  readonly range: number;
  /** Its Antigen Presentation at this Level (Dendritic Cell kinds), else null. */
  readonly antigenPresentation: AntigenPresentation | null;
  /** Tissue Repair it adds to the Lymph Node's regeneration, in HP per second at this Level (0 for all but the M2 Macrophage). */
  readonly tissueRepairPerSecond: number;
  /** ATP price of the next Level. */
  readonly levelCost: number;
  /** ATP the player has spent on it: placement plus every Level bought (Apoptosis returns a share). */
  readonly investedAtp: number;
  /** Seconds of Digestion left after an Engulf; 0 when ready to attack. */
  readonly digestionSeconds: number;
  /** The latest attack, for rendering (where it struck, whether it was an Engulf, and when). */
  readonly lastStrike: Strike | null;
}

/**
 * GLOSSARY: Antigen Presentation of one Dendritic Cell at its Level. See
 * `antigenPresentationBonus` and `mutationSlowdown` for how it applies.
 */
export type AntigenPresentation = AntigenPresentationConfig;

export interface Strike {
  readonly x: number;
  readonly y: number;
  readonly engulf: boolean;
  /** Run time of the strike (`elapsedSeconds`). */
  readonly atSeconds: number;
}

export interface RunUpgradeState {
  readonly level: number;
  /** ATP price of the next level. */
  readonly cost: number;
}

export type PurchaseResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'insufficientAtp' | 'maxLevel' | 'runEnded' };

/** Which Lymph Node stat each Run Upgrade raises (also read by the UI to show the current value). */
export const runUpgradeStat = {
  damage: 'damage',
  attackSpeed: 'attacksPerSecond',
  range: 'range',
  maxHp: 'maxHp',
  regeneration: 'regenerationPerSecond',
  atpGain: 'atpGainMultiplier',
} as const satisfies Record<RunUpgradeId, keyof LymphNodeConfig & keyof LymphNode>;

export type PlacementResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'insufficientAtp' | 'slotLocked' | 'slotOccupied' | 'immuneCellTypeLocked' | 'runEnded';
    };

export type LevelPurchaseResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'insufficientAtp' | 'emptySlot' | 'runEnded' };

export type DifferentiationResult =
  | { readonly ok: true }
  | {
      readonly ok: false;
      readonly reason: 'emptySlot' | 'levelTooLow' | 'alreadyDifferentiated' | 'otherImmuneCellType' | 'runEnded';
    };

export type ApoptosisResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'emptySlot' | 'runEnded' };

export type RunEndReason = 'collapse' | 'contraction';

export interface RunEndSummary {
  readonly reason: RunEndReason;
  readonly waveReached: number;
  readonly pathogensDestroyed: number;
  readonly durationSeconds: number;
  /** Resistance when the Run ended. */
  readonly resistance: ResistanceValues;
  /** The bosses defeated in the Run, in order; their Waves add to the Memory Payout. */
  readonly bossDefeats: readonly BossDefeat[];
}

/** The start of a Boss Wave (GLOSSARY: Boss Wave), for the UI to show. */
export interface BossWaveStart {
  readonly wave: number;
  /** The boss Pathogen Type that spawned. */
  readonly pathogenTypeId: PathogenTypeId;
}

/** A defeated boss. */
export interface BossDefeat {
  /** The Boss Wave it spawned in (its HP scaling and its Memory Payout share). */
  readonly wave: number;
  readonly pathogenTypeId: PathogenTypeId;
  /** Run times (`elapsedSeconds`) it spawned and was destroyed. */
  readonly spawnedAtSeconds: number;
  readonly defeatedAtSeconds: number;
}

/** What an Immune Cell currently is: its Immune Cell Type, or its Differentiated Type once differentiated. */
export type ImmuneCellKindId = ImmuneCellTypeId | DifferentiatedTypeId;

/** A kind that fights: a combat Immune Cell Type or one of its Differentiated Types. */
export type CombatImmuneCellKindId = CombatImmuneCellTypeId | CombatDifferentiatedTypeId;

/** A kind that only supports (GLOSSARY: Dendritic Cell and its Differentiated Types). */
export type SupportImmuneCellKindId = SupportImmuneCellTypeId | SupportDifferentiatedTypeId;

const supportImmuneCellKindIds: readonly string[] = [...supportImmuneCellTypeIds, ...supportDifferentiatedTypeIds];

/** True for a Dendritic Cell kind: it never attacks and acts through Antigen Presentation. */
export function isSupportKind(kind: ImmuneCellKindId): kind is SupportImmuneCellKindId {
  return supportImmuneCellKindIds.includes(kind);
}

/**
 * Who dealt damage: a combat Immune Cell kind (all Immune Cells of that kind,
 * antibodies included; a differentiated Immune Cell counts under its
 * Differentiated Type) or the Lymph Node. Dendritic Cells deal none: damage
 * they add through Antigen Presentation counts under the Immune Cell they boost.
 */
export type DamageSource = CombatImmuneCellKindId | 'lymphNode';

export const damageSources: readonly DamageSource[] = [...combatImmuneCellTypeIds, ...combatDifferentiatedTypeIds, 'lymphNode'];

/**
 * Damage dealt over a stretch of the Run (the whole Run or one Wave): HP
 * actually removed per source (no overkill; an Engulf counts the HP left),
 * and the Pathogens destroyed. Mutation reads the previous Wave's.
 */
export interface DamageRecord {
  readonly bySource: Readonly<Record<DamageSource, number>>;
  readonly pathogensDestroyed: number;
}

/** The result of a Mutation (GLOSSARY: Mutation), for the UI to show. */
export interface Mutation {
  /** The Wave it ran at the start of. */
  readonly wave: number;
  /** How much each Resistance changed (0.04 = +4 percentage points; negative for a drop). */
  readonly changes: ResistanceValues;
  /**
   * The fraction by which Antigen Presentation shrank the Resistance increases
   * (0.3 = 30 % smaller); 0 when no increase was slowed (no Dendritic Cell, or nothing grew).
   */
  readonly slowdown: number;
}

/**
 * Live, read-only view of a Run. The simulation mutates it in place, so
 * renderers can read it every frame without copying. Re-read collections each
 * frame (the arrays may be replaced between steps); entity `id`s are stable
 * and unique within a Run, for matching sprites. Change it only through
 * `advanceRun`, the player actions (`placeImmuneCell`, `purchaseImmuneCellLevel`,
 * `differentiate`, `triggerApoptosis`, `purchaseRunUpgrade`, `castAbility`) and `contract`.
 */
export interface Run {
  readonly config: GameConfig;
  readonly seed: number;
  /** Game time simulated so far, in seconds. */
  readonly elapsedSeconds: number;
  /** Current Wave number, starting at 1. */
  readonly wave: number;
  readonly atp: number;
  readonly lymphNode: LymphNode;
  readonly pathogens: readonly Pathogen[];
  readonly projectiles: readonly Projectile[];
  /** NETs on the battlefield, oldest first. */
  readonly nets: readonly Net[];
  /** All Slot positions, locked or not; `slots[i].index === i`. */
  readonly slots: readonly Slot[];
  /** Immune Cell Types the player may place in this Run. */
  readonly unlockedImmuneCellTypes: readonly ImmuneCellTypeId[];
  readonly pathogensDestroyed: number;
  readonly runUpgrades: Readonly<Record<RunUpgradeId, RunUpgradeState>>;
  /** Whether Mutation runs in this Run (fixed at the start, from the unlocked Immune Cell Types). */
  readonly mutationEnabled: boolean;
  /** Resistance per non-Neutral Damage Type, global for all Pathogens (ADR 0003); 0.25 = 25 % less damage. */
  readonly resistance: ResistanceValues;
  /** The latest Mutation, or null before the first one (and always without Mutation). */
  readonly lastMutation: Mutation | null;
  /** Unlocked Abilities in `abilityIds` order (locked ones are left out), with Cooldown and effect left. */
  readonly abilities: readonly AbilityState[];
  /** The latest Vaccination, or null before the first one. */
  readonly lastVaccination: Vaccination | null;
  /** The latest Boss Wave start, or null before the first Boss Wave. */
  readonly lastBossWave: BossWaveStart | null;
  /** Bosses defeated so far, in order; the last one is the latest (for the UI notice). */
  readonly bossDefeats: readonly BossDefeat[];
  /** Damage dealt so far in this Run, including by Immune Cells since removed by Apoptosis. */
  readonly damageThisRun: DamageRecord;
  /** Damage dealt in the previous (completed) Wave, which the latest Mutation used; null in Wave 1. */
  readonly damageLastWave: DamageRecord | null;
  /** What has happened in this Run so far (first occurrences), for layers outside the simulation (the Immunopedia). */
  readonly encounters: RunEncounters;
  /** Set once the Run has ended (Collapse or Contraction); the Run no longer advances. */
  readonly runEnd: RunEndSummary | null;
}

/**
 * What has happened in a Run, published for layers outside the simulation
 * (the Immunopedia discovers Entries from it). Recorded when it happens, so
 * nothing short-lived is missed (a Pathogen destroyed in the step it
 * appeared, an Immune Cell removed by Apoptosis). Lists are in order of first occurrence.
 */
export interface RunEncounters {
  /** Pathogen Types destroyed at least once (Candida Spores included); appearing alone does not count. */
  readonly destroyedPathogenTypes: readonly PathogenTypeId[];
  /** Immune Cell Types the player has placed. */
  readonly placedImmuneCellTypes: readonly ImmuneCellTypeId[];
  /** Immune Cell Types whose Immune Cell went through Differentiation. */
  readonly differentiatedImmuneCellTypes: readonly ImmuneCellTypeId[];
  /** Abilities cast. */
  readonly castAbilities: readonly AbilityId[];
  /** Whether the player triggered Apoptosis. */
  readonly apoptosis: boolean;
  /** Whether a Mutation changed any Resistance. */
  readonly resistanceChanged: boolean;
}

export interface MutableRunEncounters {
  destroyedPathogenTypes: PathogenTypeId[];
  placedImmuneCellTypes: ImmuneCellTypeId[];
  differentiatedImmuneCellTypes: ImmuneCellTypeId[];
  castAbilities: AbilityId[];
  apoptosis: boolean;
  resistanceChanged: boolean;
}

/** Adds an item to an encounter list unless it is already there. */
function recordEncounter<T>(list: T[], item: T): void {
  if (!list.includes(item)) list.push(item);
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface ImmuneCellState extends Mutable<ImmuneCell> {
  secondsUntilAttack: number;
}

interface SlotState extends Mutable<Slot> {
  immuneCell: ImmuneCellState | null;
}

interface PathogenState extends Mutable<Pathogen> {
  slow: Mutable<TimedStatus> | null;
  opsonization: Mutable<TimedStatus> | null;
  degranulation: Mutable<Degranulation> | null;
}

interface NetState extends Mutable<Net> {
  slowRefreshSeconds: number;
}

interface RunState extends Mutable<Run> {
  lymphNode: Mutable<LymphNode>;
  bossDefeats: BossDefeat[];
  pathogens: PathogenState[];
  projectiles: Mutable<Projectile>[];
  nets: NetState[];
  slots: SlotState[];
  runUpgrades: Record<RunUpgradeId, Mutable<RunUpgradeState>>;
  secondsUntilAttack: number;
  rng: Rng;
  /** Fixed steps simulated; elapsed time derives from it to avoid float drift. */
  stepCount: number;
  nextEntityId: number;
  /** Real time handed to `advanceRun` not yet consumed by a fixed step. */
  unsimulatedSeconds: number;
  secondsSinceSpawn: number;
  /**
   * The spawn waiting for enough spawn budget (heavier Pathogen Types need
   * several spawn intervals), chosen in `wave`; a new Wave chooses again.
   */
  pendingSpawn: { readonly pathogenTypeId: PathogenTypeId; readonly wave: number } | null;
  /** Lymph Node stats before Run Upgrades and multipliers: config plus flat Adaptations. */
  lymphNodeBase: LymphNodeConfig;
  lymphNodeMultipliers: LymphNodeMultipliers;
  runUpgradeCostMultiplier: number;
  resistance: Record<ResistedDamageType, number>;
  abilities: Mutable<AbilityState>[];
  damageThisRun: MutableDamageRecord;
  damageLastWave: MutableDamageRecord | null;
  /** Damage dealt in the current Wave, for the next Mutation. */
  damageThisWave: MutableDamageRecord;
  encounters: MutableRunEncounters;
}

interface MutableDamageRecord {
  bySource: Record<DamageSource, number>;
  pathogensDestroyed: number;
}

const internal = (run: Run) => run as RunState;

/** Starts a Run shaped by the player's Adaptations (none by default). */
export function createRun(config: GameConfig, seed: number, adaptations: AdaptationLevels = noAdaptations): Run {
  const modifiers = runModifiers(config, adaptations);
  const start = modifiers.lymphNodeBase;
  const multiplied = (stat: keyof LymphNodeConfig) => start[stat] * (modifiers.lymphNodeMultipliers[stat] ?? 1);
  const state: RunState = {
    config,
    seed,
    elapsedSeconds: 0,
    stepCount: 0,
    wave: 1,
    atp: modifiers.startingAtp,
    lymphNode: {
      x: 0,
      y: 0,
      radius: start.radius,
      hp: multiplied('maxHp'),
      maxHp: multiplied('maxHp'),
      damage: multiplied('damage'),
      attacksPerSecond: multiplied('attacksPerSecond'),
      range: multiplied('range'),
      regenerationPerSecond: multiplied('regenerationPerSecond'),
      atpGainMultiplier: multiplied('atpGainMultiplier'),
    },
    pathogens: [],
    projectiles: [],
    nets: [],
    slots: createSlots(config, modifiers.unlockedSlotCount, slotSiteLayout(config, createRng(seed ^ SLOT_SITE_SEED_SALT))),
    unlockedImmuneCellTypes: modifiers.unlockedImmuneCellTypes,
    pathogensDestroyed: 0,
    runUpgrades: Object.fromEntries(
      runUpgradeIds.map((id) => [
        id,
        { level: 0, cost: runUpgradeCost(config.runUpgrades[id], 0, modifiers.runUpgradeCostMultiplier) },
      ]),
    ) as RunState['runUpgrades'],
    lymphNodeBase: start,
    lymphNodeMultipliers: modifiers.lymphNodeMultipliers,
    runUpgradeCostMultiplier: modifiers.runUpgradeCostMultiplier,
    mutationEnabled: modifiers.mutationEnabled,
    resistance: { phagocytosis: 0, chemical: 0, targeted: 0 },
    lastMutation: null,
    abilities: createAbilityStates(modifiers.unlockedAbilities),
    lastVaccination: null,
    lastBossWave: null,
    bossDefeats: [],
    damageThisRun: noDamage(),
    damageLastWave: null,
    damageThisWave: noDamage(),
    encounters: {
      destroyedPathogenTypes: [],
      placedImmuneCellTypes: [],
      differentiatedImmuneCellTypes: [],
      castAbilities: [],
      apoptosis: false,
      resistanceChanged: false,
    },
    secondsUntilAttack: 0,
    runEnd: null,
    rng: createRng(seed),
    nextEntityId: 1,
    unsimulatedSeconds: 0,
    // A full interval already "elapsed", so the first Pathogen spawns on the first step.
    secondsSinceSpawn: config.waves.spawnIntervalSeconds,
    pendingSpawn: null,
  };
  return state;
}

function noDamage(): MutableDamageRecord {
  const bySource = Object.fromEntries(damageSources.map((source) => [source, 0])) as Record<DamageSource, number>;
  return { bySource, pathogensDestroyed: 0 };
}

/** The Immune Cell Type of an Immune Cell kind (a Differentiated Type's is the one it came from). */
export function immuneCellTypeOf(config: GameConfig, kind: CombatImmuneCellKindId): CombatImmuneCellTypeId;
export function immuneCellTypeOf(config: GameConfig, kind: ImmuneCellKindId): ImmuneCellTypeId;
export function immuneCellTypeOf(config: GameConfig, kind: ImmuneCellKindId): ImmuneCellTypeId {
  return isDifferentiatedTypeId(kind) ? config.differentiatedTypes[kind].from : kind;
}

function isDifferentiatedTypeId(kind: ImmuneCellKindId): kind is DifferentiatedTypeId {
  return (differentiatedTypeIds as readonly string[]).includes(kind);
}

/**
 * The Damage Type a source deals: its Immune Cell Type's (Differentiated
 * Types keep it), or Neutral for the Lymph Node.
 */
export function damageSourceDamageType(config: GameConfig, source: DamageSource): DamageType {
  return source === 'lymphNode' ? 'neutral' : config.immuneCellTypes[immuneCellTypeOf(config, source)].damageType;
}

/** The kind an Immune Cell currently is, which its damage is recorded under. */
export function immuneCellKind(immuneCell: Pick<ImmuneCell, 'immuneCellTypeId' | 'differentiatedTypeId'>): ImmuneCellKindId {
  return immuneCell.differentiatedTypeId ?? immuneCell.immuneCellTypeId;
}

/** Level 1 stats and effects of a combat Immune Cell kind. */
export function immuneCellKindConfig(config: GameConfig, kind: CombatImmuneCellKindId): ImmuneCellStatsConfig {
  return isDifferentiatedTypeId(kind) ? config.differentiatedTypes[kind] : config.immuneCellTypes[kind];
}

/** Level 1 Antigen Presentation of a Dendritic Cell kind. */
export function antigenPresentationConfig(config: GameConfig, kind: SupportImmuneCellKindId): AntigenPresentationConfig {
  return isDifferentiatedTypeId(kind)
    ? config.differentiatedTypes[kind].antigenPresentation
    : config.immuneCellTypes[kind].antigenPresentation;
}

/**
 * The config that governs how an Immune Cell fights now: its Differentiated
 * Type's once differentiated, else its Immune Cell Type's; null for a
 * Dendritic Cell, which never attacks.
 */
export function governingConfig(
  config: GameConfig,
  immuneCell: Pick<ImmuneCell, 'immuneCellTypeId' | 'differentiatedTypeId'>,
): ImmuneCellStatsConfig | null {
  const kind = immuneCellKind(immuneCell);
  return isSupportKind(kind) ? null : immuneCellKindConfig(config, kind);
}

/** The Differentiated Types an Immune Cell Type can differentiate into, in config order. */
export function differentiatedTypesOf(config: GameConfig, immuneCellTypeId: ImmuneCellTypeId): DifferentiatedTypeId[] {
  return differentiatedTypeIds.filter((id) => config.differentiatedTypes[id].from === immuneCellTypeId);
}

/** Records `hp` removed from a Pathogen by `source`, in the Run and the current Wave. */
function recordDamage(state: RunState, source: DamageSource, hp: number): void {
  state.damageThisRun.bySource[source] += hp;
  state.damageThisWave.bySource[source] += hp;
}

/**
 * The Slot Site layout draws from its own stream of the Run's seed, so it
 * does not shift the Pathogen spawns of the main stream.
 */
const SLOT_SITE_SEED_SALT = 0x5107_5173;

/** Unit directions of the Slots in unlock (coverage) order: N, S, E, W, NE, SW, NW, SE. */
const SLOT_DIRECTIONS: readonly (readonly [number, number])[] = [
  [0, -1],
  [0, 1],
  [1, 0],
  [-1, 0],
  [Math.SQRT1_2, -Math.SQRT1_2],
  [-Math.SQRT1_2, Math.SQRT1_2],
  [-Math.SQRT1_2, -Math.SQRT1_2],
  [Math.SQRT1_2, Math.SQRT1_2],
];

function createSlots(config: GameConfig, unlockedCount: number, slotSites: readonly SlotSiteId[]): SlotState[] {
  const { count, ringRadius } = config.slots;
  return Array.from({ length: count }, (_, index) => {
    const [dx, dy] = SLOT_DIRECTIONS[index % SLOT_DIRECTIONS.length]!;
    return { index, x: dx * ringRadius, y: dy * ringRadius, unlocked: index < unlockedCount, slotSite: slotSites[index]!, immuneCell: null };
  });
}

/**
 * docs/design/slot-sites.md: a random Slot Site for every Slot, in unlock
 * order. The Slot Sites split the Slots as evenly as possible (which ones get
 * fewer is random), and the first `everySiteWithinFirstSlots` Slots hold each
 * Slot Site at least once.
 */
function slotSiteLayout(config: GameConfig, rng: Rng): SlotSiteId[] {
  const count = config.slots.count;
  const firstCount = Math.min(count, Math.max(slotSiteIds.length, config.slotSites.everySiteWithinFirstSlots));
  const siteOrder = shuffled(slotSiteIds, rng);
  // Every Slot Site once, then the rest of the even split; the extra Slots go to the first of `siteOrder`.
  const rest = siteOrder.flatMap((site, i) => {
    const share = Math.floor(count / slotSiteIds.length) + (i < count % slotSiteIds.length ? 1 : 0);
    return Array<SlotSiteId>(Math.max(0, share - 1)).fill(site);
  });
  const shuffledRest = shuffled(rest, rng);
  const firstSlots = shuffled([...siteOrder, ...shuffledRest.slice(0, firstCount - siteOrder.length)], rng);
  return [...firstSlots, ...shuffledRest.slice(firstCount - siteOrder.length)].slice(0, count);
}

/** A Fisher–Yates shuffled copy. */
function shuffled<T>(items: readonly T[], rng: Rng): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

/**
 * Whole ATP, rounded up, so the cost shown (and the ATP shown, rounded down)
 * match what is purchasable. `multiplier` comes from Cheaper Synthesis; a cost
 * never drops below 1 ATP.
 */
function runUpgradeCost(upgradeConfig: RunUpgradeConfig, level: number, multiplier: number): number {
  return wholeAtpCost(upgradeConfig.baseCost * upgradeConfig.costGrowth ** level * multiplier);
}

function wholeAtpCost(exactCost: number): number {
  // The epsilon keeps float noise (e.g. 20.000000000000004) from adding a whole ATP.
  return Math.max(1, Math.ceil(exactCost - COST_EPSILON));
}

/**
 * Places an unlocked Immune Cell Type into an empty unlocked Slot for its
 * placement cost. It starts at Level 1 and stays until the Run ends or its Apoptosis.
 */
export function placeImmuneCell(run: Run, slotIndex: number, immuneCellTypeId: ImmuneCellTypeId): PlacementResult {
  const state = internal(run);
  const slot = state.slots[slotIndex];
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  if (!slot?.unlocked) return { ok: false, reason: 'slotLocked' };
  if (slot.immuneCell) return { ok: false, reason: 'slotOccupied' };
  if (!state.unlockedImmuneCellTypes.includes(immuneCellTypeId)) return { ok: false, reason: 'immuneCellTypeLocked' };
  const placementCost = state.config.immuneCellTypes[immuneCellTypeId].placementCost;
  if (state.atp < placementCost) return { ok: false, reason: 'insufficientAtp' };

  state.atp -= placementCost;
  const immuneCell: ImmuneCellState = {
    id: state.nextEntityId++,
    immuneCellTypeId,
    differentiatedTypeId: null,
    slotIndex,
    x: slot.x,
    y: slot.y,
    level: 1,
    damage: 0,
    damageMultiplier: 1,
    attacksPerSecond: 0,
    range: 0,
    antigenPresentation: null,
    tissueRepairPerSecond: 0,
    levelCost: 0,
    investedAtp: placementCost,
    digestionSeconds: 0,
    lastStrike: null,
    secondsUntilAttack: 0,
  };
  applyLevel(state, immuneCell);
  slot.immuneCell = immuneCell;
  recordEncounter(state.encounters.placedImmuneCellTypes, immuneCellTypeId);
  return { ok: true };
}

/** Buys the next Level of the Immune Cell in a Slot. */
export function purchaseImmuneCellLevel(run: Run, slotIndex: number): LevelPurchaseResult {
  const state = internal(run);
  const immuneCell = state.slots[slotIndex]?.immuneCell;
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  if (!immuneCell) return { ok: false, reason: 'emptySlot' };
  if (state.atp < immuneCell.levelCost) return { ok: false, reason: 'insufficientAtp' };

  state.atp -= immuneCell.levelCost;
  immuneCell.investedAtp += immuneCell.levelCost;
  immuneCell.level++;
  applyLevel(state, immuneCell);
  return { ok: true };
}

/**
 * Whether the Differentiation choice is open for an Immune Cell: it has
 * reached the Differentiation Level and is not differentiated yet. The choice
 * is optional and stays open at every later Level; it never blocks Levels.
 */
export function canDifferentiate(
  immuneCell: Pick<ImmuneCell, 'level' | 'differentiatedTypeId'>,
  config: Pick<GameConfig, 'differentiationLevel'>,
): boolean {
  return immuneCell.differentiatedTypeId === null && immuneCell.level >= config.differentiationLevel;
}

/**
 * GLOSSARY: Differentiation. At any Level from the Differentiation Level
 * on, the Immune Cell in a Slot may become one of its Immune Cell Type's
 * Differentiated Types, once and for free. Its stats are recomputed from the new type's Level 1
 * stats at its current Level; Level, invested ATP and next Level cost stay.
 */
export function differentiate(run: Run, slotIndex: number, differentiatedTypeId: DifferentiatedTypeId): DifferentiationResult {
  const state = internal(run);
  const immuneCell = state.slots[slotIndex]?.immuneCell;
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  if (!immuneCell) return { ok: false, reason: 'emptySlot' };
  if (immuneCell.differentiatedTypeId !== null) return { ok: false, reason: 'alreadyDifferentiated' };
  if (immuneCell.level < state.config.differentiationLevel) return { ok: false, reason: 'levelTooLow' };
  if (state.config.differentiatedTypes[differentiatedTypeId].from !== immuneCell.immuneCellTypeId) {
    return { ok: false, reason: 'otherImmuneCellType' };
  }
  immuneCell.differentiatedTypeId = differentiatedTypeId;
  applyLevel(state, immuneCell);
  recordEncounter(state.encounters.differentiatedImmuneCellTypes, immuneCell.immuneCellTypeId);
  return { ok: true };
}

/**
 * GLOSSARY: Apoptosis. The Immune Cell in a Slot dies at once: the Slot is
 * empty and can take another Immune Cell, and the player gets back
 * `apoptosisRefund`. Its antibodies already in flight still land; everything
 * else it had (Digestion, attack timer) goes with it.
 */
export function triggerApoptosis(run: Run, slotIndex: number): ApoptosisResult {
  const state = internal(run);
  const slot = state.slots[slotIndex];
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  if (!slot?.immuneCell) return { ok: false, reason: 'emptySlot' };
  state.atp += apoptosisRefund(run, slotIndex);
  slot.immuneCell = null;
  state.encounters.apoptosis = true;
  return { ok: true };
}

/**
 * ATP that Apoptosis of the Immune Cell in a Slot would return (0 for an empty
 * Slot): the refund fraction of all ATP invested in it, rounded down to whole
 * ATP like the ATP shown.
 */
export function apoptosisRefund(run: Run, slotIndex: number): number {
  const immuneCell = run.slots[slotIndex]?.immuneCell;
  if (!immuneCell) return 0;
  return Math.floor(immuneCell.investedAtp * run.config.apoptosis.refundFraction + COST_EPSILON);
}

/** Stats of an Immune Cell kind at a Level, before any other modifier. */
export interface ImmuneCellLevelStats {
  readonly damage: number;
  /** Milestone multiplier included in `damage`. */
  readonly damageMultiplier: number;
  readonly attacksPerSecond: number;
  readonly range: number;
}

/**
 * Stats at `level` of an Immune Cell Type or a Differentiated Type: each
 * Level above 1 adds a share of the Level 1 damage and attack speed; each
 * milestone Level reached then multiplies the damage. The UI uses it to
 * preview the next Level. A Dendritic Cell kind has no damage or attack
 * speed; its range is the reach of its Antigen Presentation.
 */
export function immuneCellLevelStats(config: GameConfig, kind: ImmuneCellKindId, level: number): ImmuneCellLevelStats {
  if (isSupportKind(kind)) {
    return { damage: 0, damageMultiplier: 1, attacksPerSecond: 0, range: antigenPresentationConfig(config, kind).range };
  }
  const kindConfig = immuneCellKindConfig(config, kind);
  const levels = config.immuneCellLevels;
  const damageMultiplier = milestoneMultiplier(config, level);
  return {
    damage: kindConfig.damage * damageLevelFactor(config, level),
    damageMultiplier,
    attacksPerSecond: kindConfig.attacksPerSecond * (1 + levels.attackSpeedPerLevel * (level - 1)),
    range: kindConfig.range,
  };
}

/**
 * Tissue Repair (HP per second added to the Lymph Node's regeneration) of an
 * Immune Cell kind at `level`: it grows like damage, milestones included.
 * 0 for kinds without Tissue Repair.
 */
export function tissueRepairAtLevel(config: GameConfig, kind: ImmuneCellKindId, level: number): number {
  if (isSupportKind(kind)) return 0;
  return (immuneCellKindConfig(config, kind).tissueRepairPerSecond ?? 0) * damageLevelFactor(config, level);
}

/**
 * Antigen Presentation of a Dendritic Cell kind at `level`: the damage bonus
 * grows by `growthPerLevel` of its Level 1 value per Level and
 * `growthPerMilestone` per milestone Level reached (added, not multiplied);
 * reach and Mutation slowdown stay. Null for a combat kind.
 */
export function antigenPresentationAtLevel(config: GameConfig, kind: ImmuneCellKindId, level: number): AntigenPresentation | null {
  if (!isSupportKind(kind)) return null;
  const levelOne = antigenPresentationConfig(config, kind);
  const { growthPerLevel, growthPerMilestone } = config.antigenPresentationLevels;
  const milestones = Math.floor(level / config.immuneCellLevels.milestoneInterval);
  return { ...levelOne, damageBonus: levelOne.damageBonus * (1 + growthPerLevel * (level - 1) + growthPerMilestone * milestones) };
}

function milestoneMultiplier(config: GameConfig, level: number): number {
  const levels = config.immuneCellLevels;
  return levels.milestoneDamageMultiplier ** Math.floor(level / levels.milestoneInterval);
}

/** How much a Level 1 damage value is multiplied at `level`: per-Level gains, then milestones. */
function damageLevelFactor(config: GameConfig, level: number): number {
  return (1 + config.immuneCellLevels.damagePerLevel * (level - 1)) * milestoneMultiplier(config, level);
}

/** The first milestone Level above `level` (GLOSSARY: Level). */
export function nextMilestoneLevel(config: GameConfig, level: number): number {
  const interval = config.immuneCellLevels.milestoneInterval;
  return (Math.floor(level / interval) + 1) * interval;
}

/**
 * The Slot Site bonuses (fractions, 0.15 = +15 %) that apply to an Immune Cell
 * kind in a Slot of `slotSite`; 0 where it has no effect. Range, attack speed
 * and damage apply to combat kinds only; Antigen Presentation to Dendritic
 * Cell kinds only. For the UI too ("no effect" when all are 0).
 */
export interface SlotSiteBonus {
  readonly range: number;
  readonly attackSpeed: number;
  /** All damage: hits, Degranulation and Tissue Repair. */
  readonly damage: number;
  /** Relative raise of the Antigen Presentation bonus. */
  readonly antigenPresentation: number;
}

/** GLOSSARY: Slot Site. The bonus `slotSite` gives an Immune Cell of `kind` (see `SlotSiteBonus`). */
export function slotSiteBonus(config: GameConfig, slotSite: SlotSiteId, kind: ImmuneCellKindId): SlotSiteBonus {
  const bonus: SlotSiteBonusConfig = config.slotSites.bonuses[slotSite];
  if (isSupportKind(kind)) return { range: 0, attackSpeed: 0, damage: 0, antigenPresentation: bonus.antigenPresentationBonus ?? 0 };
  return { range: bonus.rangeBonus ?? 0, attackSpeed: bonus.attackSpeedBonus ?? 0, damage: bonus.damageBonus ?? 0, antigenPresentation: 0 };
}

/** All stats of an Immune Cell (see `ImmuneCell`), as they come from its kind, Level and Slot Site. */
export interface ImmuneCellStats extends ImmuneCellLevelStats {
  readonly tissueRepairPerSecond: number;
  readonly antigenPresentation: AntigenPresentation | null;
}

/**
 * Stats of an Immune Cell of `kind` at `level` in a Slot of `slotSite`: the
 * Level stats, Tissue Repair and Antigen Presentation, with the Slot Site
 * bonus on top (`damageMultiplier` stays the milestone multiplier alone).
 * The only place Slot Site bonuses enter; the UI uses it to show stats in a
 * Slot, also before placing or levelling. The Antigen Presentation bonus of a
 * neighbouring Dendritic Cell is not included (see `antigenPresentationBonus`).
 */
export function immuneCellStatsInSlot(config: GameConfig, kind: ImmuneCellKindId, level: number, slotSite: SlotSiteId): ImmuneCellStats {
  const bonus = slotSiteBonus(config, slotSite, kind);
  const stats = immuneCellLevelStats(config, kind, level);
  const presentation = antigenPresentationAtLevel(config, kind, level);
  return {
    damage: stats.damage * (1 + bonus.damage),
    damageMultiplier: stats.damageMultiplier,
    attacksPerSecond: stats.attacksPerSecond * (1 + bonus.attackSpeed),
    range: stats.range * (1 + bonus.range),
    tissueRepairPerSecond: tissueRepairAtLevel(config, kind, level) * (1 + bonus.damage),
    antigenPresentation: presentation && { ...presentation, damageBonus: presentation.damageBonus * (1 + bonus.antigenPresentation) },
  };
}

/** Sets an Immune Cell's stats and next Level cost from its kind and Level. */
function applyLevel(state: RunState, immuneCell: ImmuneCellState): void {
  const levels = state.config.immuneCellLevels;
  const slotSite = state.slots[immuneCell.slotIndex]!.slotSite;
  Object.assign(immuneCell, immuneCellStatsInSlot(state.config, immuneCellKind(immuneCell), immuneCell.level, slotSite));
  immuneCell.levelCost = wholeAtpCost(levels.baseCost * levels.costGrowth ** (immuneCell.level - 1) * state.runUpgradeCostMultiplier);
}

/** Buys the next level of a Run Upgrade if the Run has enough ATP. */
export function purchaseRunUpgrade(run: Run, upgradeId: RunUpgradeId): PurchaseResult {
  const state = internal(run);
  const upgradeConfig = state.config.runUpgrades[upgradeId];
  const upgrade = state.runUpgrades[upgradeId];
  if (state.runEnd) return { ok: false, reason: 'runEnded' };
  if (upgrade.level >= upgradeConfig.maxLevel) return { ok: false, reason: 'maxLevel' };
  if (state.atp < upgrade.cost) return { ok: false, reason: 'insufficientAtp' };

  state.atp -= upgrade.cost;
  upgrade.level++;
  upgrade.cost = runUpgradeCost(upgradeConfig, upgrade.level, state.runUpgradeCostMultiplier);

  const stat = runUpgradeStat[upgradeId];
  const previous = state.lymphNode[stat];
  state.lymphNode[stat] =
    (state.lymphNodeBase[stat] + upgradeConfig.effectPerLevel * upgrade.level) * (state.lymphNodeMultipliers[stat] ?? 1);
  if (stat === 'maxHp') state.lymphNode.hp += state.lymphNode.maxHp - previous;
  return { ok: true };
}

/**
 * Advances the Run by `seconds` of game time in fixed steps (ADR 0001).
 * Leftover time below one step is kept for the next call. A 2× speed-up is
 * simply `advanceRun(run, frameSeconds * 2)`.
 */
export function advanceRun(run: Run, seconds: number): void {
  const state = internal(run);
  if (state.runEnd) return;
  const stepSeconds = state.config.simStepSeconds;
  state.unsimulatedSeconds += seconds;
  while (!state.runEnd && state.unsimulatedSeconds >= stepSeconds - TIME_EPSILON) {
    state.unsimulatedSeconds -= stepSeconds;
    step(state, stepSeconds);
  }
}

/** The player ends the Run voluntarily. No effect on a Run that has already ended. */
export function contract(run: Run): void {
  const state = internal(run);
  if (!state.runEnd) endRun(state, 'contraction');
}

function endRun(state: RunState, reason: RunEndReason): void {
  state.runEnd = {
    reason,
    waveReached: state.wave,
    pathogensDestroyed: state.pathogensDestroyed,
    durationSeconds: state.elapsedSeconds,
    resistance: { ...state.resistance },
    bossDefeats: [...state.bossDefeats],
  };
}

function step(state: RunState, dt: number): void {
  state.stepCount++;
  state.elapsedSeconds = state.stepCount * dt;
  const wave = 1 + Math.floor(state.elapsedSeconds / state.config.waves.durationSeconds + TIME_EPSILON);
  if (wave > state.wave) {
    state.wave = wave;
    const lastWave = state.damageThisWave;
    state.damageLastWave = lastWave;
    state.damageThisWave = noDamage();
    if (state.mutationEnabled) mutate(state, lastWave);
    if (isBossWave(state.config, wave)) spawnBoss(state);
  }
  dealContactDamage(state, dt);
  if (state.lymphNode.hp <= 0) {
    endRun(state, 'collapse');
    return;
  }
  regenerate(state, dt);
  movePathogens(state, dt);
  degranulate(state, dt);
  expireStatuses(state, dt);
  regenerateBosses(state, dt);
  trapInNets(state, dt);
  lymphNodeAttack(state, dt);
  immuneCellsAttack(state, dt);
  moveProjectiles(state, dt);
  spawnPathogens(state, dt);
  // Last, so an Ability cast before this step acts for its whole duration.
  advanceAbilities(state, dt);
}

/**
 * GLOSSARY: Mutation. Each non-Neutral Damage Type's share of the non-Neutral
 * HP removed in the previous Wave raises its Resistance by
 * `resistancePerShare` × share; a share below `decayBelowShare` lowers it by
 * `decay` instead. Resistance stays within 0 and `maxResistance`. A Wave
 * without non-Neutral damage changes nothing.
 */
function mutate(state: RunState, lastWave: DamageRecord): void {
  const { resistancePerShare, decay, maxResistance } = state.config.mutation;
  const shares = mutationShares(state.config, lastWave);
  const slowdown = mutationSlowdown(state);
  const changes = {} as Record<ResistedDamageType, number>;
  let slowed = false;
  for (const damageType of resistedDamageTypes) {
    if (!shares) {
      changes[damageType] = 0;
      continue;
    }
    const share = shares[damageType];
    const previous = state.resistance[damageType];
    const grows = resistanceGrows(state.config, share);
    const next = grows ? previous + resistancePerShare * share * (1 - slowdown) : previous - decay;
    state.resistance[damageType] = Math.min(maxResistance, Math.max(0, next));
    changes[damageType] = state.resistance[damageType] - previous;
    if (grows && changes[damageType] > 0) slowed = true;
    if (changes[damageType] !== 0) state.encounters.resistanceChanged = true;
  }
  state.lastMutation = { wave: state.wave, changes, slowdown: slowed ? slowdown : 0 };
}

/**
 * Each non-Neutral Damage Type's share of the non-Neutral HP removed in a
 * damage record, as Mutation weighs it; null when there was none.
 */
export function mutationShares(config: GameConfig, record: DamageRecord): ResistanceValues | null {
  const byDamageType = damageByDamageType(config, record);
  const total = resistedDamageTypes.reduce((sum, damageType) => sum + byDamageType[damageType], 0);
  if (total <= 0) return null;
  const shares = {} as Record<ResistedDamageType, number>;
  for (const damageType of resistedDamageTypes) shares[damageType] = byDamageType[damageType] / total;
  return shares;
}

/** Whether a Damage Type with this share makes its Resistance grow at a Mutation (below `decayBelowShare` it drops). */
export function resistanceGrows(config: GameConfig, share: number): boolean {
  return share >= config.mutation.decayBelowShare;
}

/** A damage record summed per Damage Type of its sources. */
export function damageByDamageType(config: GameConfig, record: DamageRecord): Record<DamageType, number> {
  const byDamageType: Record<DamageType, number> = { phagocytosis: 0, chemical: 0, targeted: 0, neutral: 0 };
  for (const source of damageSources) byDamageType[damageSourceDamageType(config, source)] += record.bySource[source];
  return byDamageType;
}

function lymphNodeAttack(state: RunState, dt: number): void {
  const lymphNode = state.lymphNode;
  state.secondsUntilAttack = Math.max(0, state.secondsUntilAttack - dt);
  if (state.secondsUntilAttack > TIME_EPSILON) return;

  const target = nearestPathogenInRange(state, lymphNode, lymphNode.range);
  if (!target) return;
  state.projectiles.push({
    id: state.nextEntityId++,
    x: lymphNode.x,
    y: lymphNode.y,
    targetId: target.id,
    damage: lymphNode.damage,
    damageType: 'neutral',
    speed: state.config.lymphNode.projectileSpeed,
    immuneCellTypeId: null,
    source: 'lymphNode',
  });
  state.secondsUntilAttack += 1 / lymphNode.attacksPerSecond;
}

/**
 * Every Immune Cell fights as its governing config says (its Differentiated
 * Type's once differentiated). Most strike directly: a Macrophage reaches out
 * with pseudopods, a Neutrophil releases an Oxidative Burst. A kind with a
 * projectile speed (B Cell, Plasma Cell, Memory B Cell) fires homing
 * antibodies instead, whose hits land on arrival (`moveProjectiles`); targets
 * come from `chooseTargets`.
 * A direct strike deals the Immune Cell's damage to the target through
 * `damagePathogen`, plus, with a splash radius, to every Pathogen within it
 * around the target (Pathogens split off by this attack are not hit), and
 * applies its hit statuses (Slow, Opsonization, Degranulation) to every
 * Pathogen it hits; a NETotic Neutrophil also lays a NET at the target.
 * A target at or below the Engulf threshold (a higher one against an
 * Opsonized Pathogen for the M1 Macrophage) that the hit would not destroy is
 * Engulfed instead (destroyed outright) and Digestion starts; a hit that
 * destroys the Pathogen anyway is a normal kill, without Digestion. A boss
 * that is `engulfImmune` always takes a normal hit.
 */
function immuneCellsAttack(state: RunState, dt: number): void {
  for (const slot of state.slots) {
    const immuneCell = slot.immuneCell;
    if (!immuneCell) continue;
    immuneCell.secondsUntilAttack = Math.max(0, immuneCell.secondsUntilAttack - dt);
    if (immuneCell.digestionSeconds > 0) {
      immuneCell.digestionSeconds = Math.max(0, immuneCell.digestionSeconds - dt);
      if (immuneCell.digestionSeconds > TIME_EPSILON) continue;
      immuneCell.digestionSeconds = 0;
    }
    if (immuneCell.secondsUntilAttack > TIME_EPSILON) continue;

    const source = immuneCellKind(immuneCell);
    if (isSupportKind(source)) continue;
    const typeConfig = immuneCellKindConfig(state.config, source);
    const damageType = damageSourceDamageType(state.config, source);
    const targets = chooseTargets(state, immuneCell, typeConfig);
    const target = targets[0];
    if (!target) continue;
    immuneCell.secondsUntilAttack += 1 / immuneCell.attacksPerSecond;
    // Antigen Presentation raises every bit of damage of this attack, Degranulation included.
    const damage = immuneCell.damage * (1 + antigenPresentationBonus(state, slot.index));
    if (typeConfig.projectileSpeed !== undefined) {
      for (const projectileTarget of targets) {
        state.projectiles.push({
          id: state.nextEntityId++,
          x: immuneCell.x,
          y: immuneCell.y,
          targetId: projectileTarget.id,
          damage,
          damageType,
          speed: typeConfig.projectileSpeed,
          immuneCellTypeId: immuneCellTypeOf(state.config, source),
          source,
        });
      }
      immuneCell.lastStrike = { x: target.x, y: target.y, engulf: false, atSeconds: state.elapsedSeconds };
      continue;
    }
    const { x, y } = target;
    const splash = typeConfig.splashRadius === undefined ? [] : pathogensWithin(state, target, typeConfig.splashRadius);
    const hitDestroys = damageTaken(state, target, damage, damageType) >= target.hp;
    const engulfThreshold = (target.opsonization ? typeConfig.opsonizedEngulfThreshold : undefined) ?? typeConfig.engulfThreshold ?? 0;
    const engulfImmune = state.config.pathogenTypes[target.pathogenTypeId].boss?.engulfImmune ?? false;
    const engulf = !hitDestroys && !engulfImmune && target.hp <= target.maxHp * engulfThreshold;
    if (engulf) {
      recordDamage(state, source, target.hp);
      destroyPathogen(state, target);
      immuneCell.digestionSeconds = typeConfig.digestionSeconds ?? 0;
    } else {
      damagePathogen(state, target, damage, source);
    }
    for (const pathogen of splash) damagePathogen(state, pathogen, damage, source);
    for (const pathogen of [target, ...splash]) {
      applyHitStatuses(pathogen, typeConfig);
      applyDegranulation(pathogen, typeConfig, damage, source);
    }
    if (typeConfig.net) layNet(state, immuneCell, typeConfig.net, x, y);
    immuneCell.lastStrike = { x, y, engulf, atSeconds: state.elapsedSeconds };
  }
}

/**
 * The Pathogens an Immune Cell's attack aims at, main target first: the
 * nearest in range; for a kind that Opsonizes, the nearest not yet Opsonized
 * and without an Opsonizing projectile on its way, else the nearest; for the
 * Memory B Cell, the one with the most HP. A kind with several antibodies
 * per attack (Plasma Cell) applies its rule again for each, never choosing a
 * Pathogen twice, and fires fewer with fewer Pathogens in range.
 */
function chooseTargets(state: RunState, immuneCell: ImmuneCellState, typeConfig: ImmuneCellStatsConfig): PathogenState[] {
  const targets: PathogenState[] = [];
  const count = typeConfig.antibodiesPerAttack ?? 1;
  const notChosen = (pathogen: PathogenState) => !targets.includes(pathogen);
  for (let i = 0; i < count; i++) {
    let target: PathogenState | undefined;
    if (typeConfig.targetPriority === 'mostHp') {
      target = mostHpPathogenInRange(state, immuneCell, immuneCell.range, notChosen);
    } else if (typeConfig.opsonization) {
      target =
        nearestPathogenInRange(state, immuneCell, immuneCell.range, (p) => notChosen(p) && !opsonizedOrAbout(state, p)) ??
        nearestPathogenInRange(state, immuneCell, immuneCell.range, notChosen);
    } else {
      target = nearestPathogenInRange(state, immuneCell, immuneCell.range, notChosen);
    }
    if (!target) break;
    targets.push(target);
  }
  return targets;
}

/** The living Pathogen within `range` of `origin` with the most current HP (ties: the earliest spawned). */
function mostHpPathogenInRange(
  state: RunState,
  origin: { readonly x: number; readonly y: number },
  range: number,
  filter: (pathogen: PathogenState) => boolean,
): PathogenState | undefined {
  let best: PathogenState | undefined;
  for (const pathogen of state.pathogens) {
    if (pathogen.hp <= 0 || !filter(pathogen)) continue;
    if (Math.hypot(pathogen.x - origin.x, pathogen.y - origin.y) > range) continue;
    if (!best || pathogen.hp > best.hp) best = pathogen;
  }
  return best;
}

/** Lays a NET at (x, y) for an Immune Cell; at its NET limit, its oldest NET goes. */
function layNet(state: RunState, immuneCell: ImmuneCell, net: NetConfig, x: number, y: number): void {
  const own = state.nets.filter((existing) => existing.immuneCellId === immuneCell.id);
  if (own.length >= net.maxPerImmuneCell) {
    const removed = new Set(own.slice(0, own.length - net.maxPerImmuneCell + 1));
    state.nets = state.nets.filter((existing) => !removed.has(existing));
  }
  state.nets.push({
    id: state.nextEntityId++,
    x,
    y,
    radius: net.radius,
    secondsLeft: net.durationSeconds,
    durationSeconds: net.durationSeconds,
    immuneCellId: immuneCell.id,
    slowStrength: net.slowStrength,
    slowRefreshSeconds: net.slowRefreshSeconds,
  });
}

/**
 * Ages the NETs and removes expired ones, then slows every Pathogen whose
 * centre is inside a NET. The NET's Slow is short and renewed every step, so
 * it ends soon after the Pathogen leaves; the strongest Slow applies as usual.
 */
function trapInNets(state: RunState, dt: number): void {
  for (const net of state.nets) net.secondsLeft -= dt;
  state.nets = state.nets.filter((net) => net.secondsLeft > TIME_EPSILON);
  if (state.nets.length === 0) return;
  for (const pathogen of state.pathogens) {
    if (pathogen.hp <= 0) continue;
    for (const net of state.nets) {
      if (Math.hypot(pathogen.x - net.x, pathogen.y - net.y) > net.radius) continue;
      pathogen.slow = strongestStatus(pathogen.slow, net.slowStrength, net.slowRefreshSeconds);
    }
  }
}

/** Living Pathogens other than `centre` within `radius` of its centre, in spawn order (deterministic). */
function pathogensWithin(state: RunState, centre: Pathogen, radius: number): PathogenState[] {
  return state.pathogens.filter(
    (pathogen) =>
      pathogen !== centre && pathogen.hp > 0 && Math.hypot(pathogen.x - centre.x, pathogen.y - centre.y) <= radius,
  );
}

/**
 * True for an Opsonized Pathogen, or one that an Opsonizing projectile is
 * already flying at: a B Cell leaves it to the shot under way and spreads its
 * antibodies (and those of other B Cells) over more Pathogens.
 */
function opsonizedOrAbout(state: RunState, pathogen: Pathogen): boolean {
  if (pathogen.opsonization) return true;
  return state.projectiles.some(
    (projectile) =>
      projectile.targetId === pathogen.id &&
      projectile.source !== 'lymphNode' &&
      immuneCellKindConfig(state.config, projectile.source).opsonization !== undefined,
  );
}

/** The nearest living Pathogen within `range` of `origin`, optionally only among those that pass `filter`. */
function nearestPathogenInRange(
  state: RunState,
  origin: { readonly x: number; readonly y: number },
  range: number,
  filter?: (pathogen: PathogenState) => boolean,
): PathogenState | undefined {
  // Ties (e.g. several Pathogens in contact) go to the earliest spawned one.
  // Pathogens destroyed earlier in this step are skipped until they are removed.
  let nearest: PathogenState | undefined;
  let nearestDistance = Infinity;
  for (const pathogen of state.pathogens) {
    if (pathogen.hp <= 0 || (filter && !filter(pathogen))) continue;
    const distance = Math.hypot(pathogen.x - origin.x, pathogen.y - origin.y);
    if (distance <= range && distance < nearestDistance) {
      nearest = pathogen;
      nearestDistance = distance;
    }
  }
  return nearest;
}

/**
 * Moves every projectile toward its target at its own speed. On arrival it
 * deals its damage (the Opsonization bonus counts as the target has it then)
 * and, if an Immune Cell fired it, applies that Immune Cell Type's hit
 * statuses, so an antibody Opsonizes after its own hit.
 */
function moveProjectiles(state: RunState, dt: number): void {
  const remaining: Mutable<Projectile>[] = [];
  for (const projectile of state.projectiles) {
    const target = state.pathogens.find((p) => p.id === projectile.targetId);
    if (!target) continue; // target already destroyed: the projectile fizzles
    const dx = target.x - projectile.x;
    const dy = target.y - projectile.y;
    const distance = Math.hypot(dx, dy);
    const travel = projectile.speed * dt;
    if (distance <= travel) {
      damagePathogen(state, target, projectile.damage, projectile.source);
      if (projectile.source !== 'lymphNode') applyHitStatuses(target, immuneCellKindConfig(state.config, projectile.source));
      continue;
    }
    projectile.x += (dx / distance) * travel;
    projectile.y += (dy / distance) * travel;
    remaining.push(projectile);
  }
  state.projectiles = remaining;
  state.pathogens = state.pathogens.filter((p) => p.hp > 0);
}

/**
 * Single entry point for damage to Pathogens (hits, antibodies, Degranulation); modifiers (Resistance,
 * Opsonization) apply in `damageTaken` for the source's Damage Type. Records
 * the HP actually removed (without overkill) for the source.
 */
function damagePathogen(state: RunState, pathogen: PathogenState, amount: number, source: DamageSource): void {
  if (pathogen.hp <= 0) return;
  const taken = damageTaken(state, pathogen, amount, damageSourceDamageType(state.config, source));
  recordDamage(state, source, Math.min(taken, pathogen.hp));
  pathogen.hp -= taken;
  if (pathogen.hp <= 0) destroyPathogen(state, pathogen);
}

/**
 * HP a Pathogen loses from a hit of `amount` of `damageType`, after every
 * damage modifier: Resistance to the Damage Type first (never to Neutral),
 * then Opsonization adds its share whatever the source, then Inflammation;
 * all multiply. Engulf asks it whether a hit would destroy the Pathogen anyway.
 */
function damageTaken(state: RunState, pathogen: Pathogen, amount: number, damageType: DamageType): number {
  const resistance = damageType === 'neutral' ? 0 : state.resistance[damageType];
  return amount * (1 - resistance) * (1 + (pathogen.opsonization?.strength ?? 0)) * inflammationDamageMultiplier(state);
}

/**
 * Removes a Pathogen (at the end of the step), pays its ATP reward, records a
 * defeated boss and, for a Pathogen Type that splits (Candida), adds the
 * Pathogens it splits into. Every way of destroying a Pathogen (hits, Engulf)
 * goes through here.
 */
function destroyPathogen(state: RunState, pathogen: PathogenState): void {
  pathogen.hp = 0;
  const typeConfig = state.config.pathogenTypes[pathogen.pathogenTypeId];
  state.atp += typeConfig.atpReward * state.lymphNode.atpGainMultiplier;
  state.pathogensDestroyed++;
  recordEncounter(state.encounters.destroyedPathogenTypes, pathogen.pathogenTypeId);
  state.damageThisRun.pathogensDestroyed++;
  state.damageThisWave.pathogensDestroyed++;
  if (typeConfig.boss) {
    state.bossDefeats.push({
      wave: pathogen.wave,
      pathogenTypeId: pathogen.pathogenTypeId,
      spawnedAtSeconds: pathogen.spawnedAtSeconds,
      defeatedAtSeconds: state.elapsedSeconds,
    });
  }
  const split = typeConfig.split;
  if (!split) return;
  const startAngle = state.rng.next() * 2 * Math.PI;
  for (let i = 0; i < split.count; i++) {
    const angle = startAngle + (i / split.count) * 2 * Math.PI;
    const x = pathogen.x + Math.cos(angle) * split.distance;
    const y = pathogen.y + Math.sin(angle) * split.distance;
    addPathogen(state, split.pathogenTypeId, x, y, pathogen.wave);
  }
}

/** Creates a Pathogen at full HP for its Pathogen Type, scaled to `wave` (a boss also by `hpGrowthPerBossWave`). */
function addPathogen(state: RunState, pathogenTypeId: PathogenTypeId, x: number, y: number, wave: number): void {
  const { pathogenTypes, waves, bossWave } = state.config;
  const { hp: baseHp, boss } = pathogenTypes[pathogenTypeId];
  const bossGrowth = boss ? boss.hpGrowthPerBossWave ** (wave / bossWave.interval - 1) : 1;
  const hp = baseHp * waves.hpGrowth ** (wave - 1) * bossGrowth;
  state.pathogens.push({
    id: state.nextEntityId++,
    pathogenTypeId,
    x,
    y,
    hp,
    maxHp: hp,
    wave,
    spawnedAtSeconds: state.elapsedSeconds,
    inContact: false,
    slow: null,
    opsonization: null,
    degranulation: null,
  });
}

/**
 * Current movement speed of a Pathogen, after slowing (Slow and NET) and
 * Fever, each weakened by a boss's `slowFactor`; they multiply.
 */
function pathogenSpeed(state: RunState, pathogen: Pathogen): number {
  const { speed, boss } = state.config.pathogenTypes[pathogen.pathogenTypeId];
  const slowFactor = boss?.slowFactor ?? 1;
  const slow = pathogen.slow ? pathogen.slow.strength * slowFactor : 0;
  return speed * (1 - slow) * (1 - feverSlowStrength(state) * slowFactor);
}

/** The Pathogen statuses a hit applies as configured, by field. */
const hitStatusKeys = ['slow', 'opsonization'] as const satisfies readonly (keyof Pathogen)[];

/** The timed Pathogen statuses, by field. */
const timedStatusKeys = [...hitStatusKeys, 'degranulation'] as const satisfies readonly (keyof Pathogen)[];

/** Applies the statuses an Immune Cell kind's hit inflicts (slowing, Opsonization) to a Pathogen it hit. */
function applyHitStatuses(pathogen: PathogenState, typeConfig: ImmuneCellStatsConfig): void {
  if (pathogen.hp <= 0) return;
  for (const key of hitStatusKeys) {
    const status = typeConfig[key];
    if (status) pathogen[key] = strongestStatus(pathogen[key], status.strength, status.durationSeconds);
  }
}

/**
 * DESIGN: statuses do not stack. A stronger status replaces the current one;
 * an equally strong one refreshes its duration; a weaker one is ignored while
 * the stronger one lasts.
 */
function strongestStatus(current: TimedStatus | null, strength: number, durationSeconds: number): Mutable<TimedStatus> {
  if (current && current.strength > strength) return { ...current };
  const secondsLeft = current && current.strength === strength ? Math.max(current.secondsLeft, durationSeconds) : durationSeconds;
  return { strength, secondsLeft };
}

/**
 * GLOSSARY: Degranulation. A hit of `damage` by a kind with Degranulation
 * makes the Pathogen take a share of it per second. The strongest applies
 * (a stronger hit takes over, with its source); an equally strong one refreshes it.
 */
function applyDegranulation(pathogen: PathogenState, typeConfig: ImmuneCellStatsConfig, damage: number, source: DamageSource): void {
  const degranulation = typeConfig.degranulation;
  if (!degranulation || pathogen.hp <= 0) return;
  const strength = damage * degranulation.damageFractionPerSecond;
  const current = pathogen.degranulation;
  if (current && current.strength > strength) return;
  const { secondsLeft } = strongestStatus(current, strength, degranulation.durationSeconds);
  pathogen.degranulation = { strength, secondsLeft, source };
}

/**
 * Deals each step's share of Degranulation damage through `damagePathogen`
 * (Resistance and Opsonization apply), which may destroy the Pathogen.
 * Pathogens split off in this step are left for the next.
 */
function degranulate(state: RunState, dt: number): void {
  for (const pathogen of [...state.pathogens]) {
    const degranulation = pathogen.degranulation;
    if (degranulation) damagePathogen(state, pathogen, degranulation.strength * dt, degranulation.source);
  }
}

/** Counts down timed Pathogen statuses after the Pathogens moved. */
function expireStatuses(state: RunState, dt: number): void {
  for (const pathogen of state.pathogens) {
    for (const key of timedStatusKeys) {
      const status = pathogen[key];
      if (!status) continue;
      status.secondsLeft -= dt;
      if (status.secondsLeft <= TIME_EPSILON) pathogen[key] = null;
    }
  }
}

/** Every Pathogen in contact damages the Lymph Node; a boss also takes a share of its max HP. */
function dealContactDamage(state: RunState, dt: number): void {
  const { pathogenTypes } = state.config;
  for (const pathogen of state.pathogens) {
    if (!pathogen.inContact) continue;
    const { contactDamagePerSecond, boss } = pathogenTypes[pathogen.pathogenTypeId];
    const maxHpShare = (boss?.contactMaxHpFractionPerSecond ?? 0) * state.lymphNode.maxHp;
    const damage = (contactDamagePerSecond + maxHpShare) * dt;
    state.lymphNode.hp = Math.max(0, state.lymphNode.hp - damage);
  }
}

/**
 * A boss heals its `regenerationFractionPerSecond` of max HP per second, up
 * to max HP, except while Opsonized (docs/design/boss-wave.md).
 */
function regenerateBosses(state: RunState, dt: number): void {
  for (const pathogen of state.pathogens) {
    const boss = state.config.pathogenTypes[pathogen.pathogenTypeId].boss;
    if (!boss || pathogen.opsonization || pathogen.hp <= 0) continue;
    pathogen.hp = Math.min(pathogen.maxHp, pathogen.hp + boss.regenerationFractionPerSecond * pathogen.maxHp * dt);
  }
}

/** Regeneration (Run Upgrade and Adaptations) plus Tissue Repair, up to max HP. */
function regenerate(state: RunState, dt: number): void {
  const lymphNode = state.lymphNode;
  const healing = lymphNode.regenerationPerSecond + tissueRepair(state);
  lymphNode.hp = Math.min(lymphNode.maxHp, lymphNode.hp + healing * dt);
}

/**
 * GLOSSARY: Tissue Repair. HP per second all placed Immune Cells (M2
 * Macrophages) add to the Lymph Node's regeneration now.
 */
export function tissueRepair(run: Pick<Run, 'slots'>): number {
  return run.slots.reduce(
    (sum, slot) => sum + (slot.immuneCell?.tissueRepairPerSecond ?? 0) * (1 + antigenPresentationBonus(run, slot.index)),
    0,
  );
}

/** Whether the centres of two Slots are within `range` of each other. */
function slotsWithin(a: Slot, b: Slot, range: number): boolean {
  return Math.hypot(a.x - b.x, a.y - b.y) <= range + DISTANCE_EPSILON;
}

/**
 * GLOSSARY: Antigen Presentation. The damage bonus (0.25 = +25 %) of an
 * Immune Cell in Slot `slotIndex`: the strongest of the Dendritic Cells in
 * other Slots whose centres are within their reach of it (they never stack);
 * 0 without any. It raises all its damage and Tissue Repair, not its Engulf
 * threshold, Slow or Opsonization.
 */
export function antigenPresentationBonus(run: Pick<Run, 'slots'>, slotIndex: number): number {
  const slot = run.slots[slotIndex];
  if (!slot) return 0;
  let bonus = 0;
  for (const other of run.slots) {
    const presentation = other.immuneCell?.antigenPresentation;
    if (!presentation || other === slot || !slotsWithin(other, slot, presentation.range)) continue;
    bonus = Math.max(bonus, presentation.damageBonus);
  }
  return bonus;
}

/**
 * The Slots whose Immune Cells the Dendritic Cell in Slot `slotIndex` boosts
 * (or would boost, once one is placed): every other unlocked Slot whose centre
 * is within its reach, in Slot order; empty when there is no Dendritic Cell there.
 */
export function presentedSlotIndices(run: Pick<Run, 'slots'>, slotIndex: number): number[] {
  const presentation = run.slots[slotIndex]?.immuneCell?.antigenPresentation;
  return presentation ? slotIndicesInReach(run, slotIndex, presentation.range) : [];
}

/**
 * The other unlocked Slots whose centres are within `range` of Slot
 * `slotIndex`, in Slot order: those a Dendritic Cell with that reach would
 * boost from there (for previewing a placement); empty for an unknown Slot.
 */
export function slotIndicesInReach(run: Pick<Run, 'slots'>, slotIndex: number, range: number): number[] {
  const slot = run.slots[slotIndex];
  if (!slot) return [];
  return run.slots
    .filter((other) => other !== slot && other.unlocked && slotsWithin(other, slot, range))
    .map((other) => other.index);
}

/**
 * How much smaller Antigen Presentation makes each Resistance increase at a
 * Mutation now (0.3 = 30 %): the strongest slowdown of the placed Dendritic
 * Cells (they never stack); 0 without any.
 */
export function mutationSlowdown(run: Pick<Run, 'slots'>): number {
  return run.slots.reduce((strongest, slot) => Math.max(strongest, slot.immuneCell?.antigenPresentation?.mutationSlowdown ?? 0), 0);
}

function movePathogens(state: RunState, dt: number): void {
  const { pathogenTypes, lymphNode } = state.config;
  for (const pathogen of state.pathogens) {
    if (pathogen.inContact) continue;
    const pathogenType = pathogenTypes[pathogen.pathogenTypeId];
    const distance = Math.hypot(pathogen.x, pathogen.y);
    const contactDistance = lymphNode.radius + pathogenType.radius;
    const nextDistance = distance - pathogenSpeed(state, pathogen) * dt;
    if (nextDistance <= contactDistance + DISTANCE_EPSILON) {
      pathogen.inContact = true;
    }
    const scale = Math.max(nextDistance, contactDistance) / distance;
    pathogen.x *= scale;
    pathogen.y *= scale;
  }
}

/**
 * The Wave spawn schedule yields one unit of spawn budget per spawn interval
 * (the interval shrinks each Wave). Each spawn is chosen once the first unit
 * is there and waits until it has its Pathogen Type's spawn weight in budget,
 * so heavier spawns come less often and the pressure per Wave stays comparable.
 * A Boss Wave's schedule runs at `bossWave.spawnRateFactor` of the usual rate.
 */
function spawnPathogens(state: RunState, dt: number): void {
  const { waves, pathogenTypes } = state.config;
  const bossWaveFactor = isBossWave(state.config, state.wave) ? state.config.bossWave.spawnRateFactor : 1;
  const spawnIntervalSeconds = waves.spawnIntervalSeconds / (waves.spawnRateGrowth ** (state.wave - 1) * bossWaveFactor);
  state.secondsSinceSpawn += dt;
  if (state.secondsSinceSpawn < spawnIntervalSeconds - TIME_EPSILON) return;
  if (state.pendingSpawn?.wave !== state.wave) {
    state.pendingSpawn = { pathogenTypeId: choosePathogenType(state), wave: state.wave };
  }
  const pathogenTypeId = state.pendingSpawn.pathogenTypeId;
  const budgetSeconds = spawnIntervalSeconds * pathogenTypes[pathogenTypeId].spawnWeight;
  if (state.secondsSinceSpawn < budgetSeconds - TIME_EPSILON) return;
  state.secondsSinceSpawn -= budgetSeconds;
  state.pendingSpawn = null;
  spawnGroup(state, pathogenTypeId);
}

/** GLOSSARY: Boss Wave. Every `bossWave.interval`-th Wave. */
export function isBossWave(config: GameConfig, wave: number): boolean {
  return wave % config.bossWave.interval === 0;
}

/** The boss of a Boss Wave, at a seeded point of the battlefield edge. */
function spawnBoss(state: RunState): void {
  const angle = state.rng.next() * 2 * Math.PI;
  const { radius } = state.config.battlefield;
  const pathogenTypeId = state.config.bossWave.pathogenTypeId;
  addPathogen(state, pathogenTypeId, Math.cos(angle) * radius, Math.sin(angle) * radius, state.wave);
  state.lastBossWave = { wave: state.wave, pathogenTypeId };
}

/** A Wave's main Pathogen Type (GLOSSARY: Wave): the base type before the themed Waves. */
function mainPathogenTypeId(waves: GameConfig['waves'], wave: number): PathogenTypeId {
  const { basePathogenTypeId, firstThemedWave, themeCycle } = waves;
  if (wave < firstThemedWave || themeCycle.length === 0) return basePathogenTypeId;
  return themeCycle[(wave - firstThemedWave) % themeCycle.length]!;
}

/**
 * The Pathogen Types that appear in a Wave, for display (the Pathogen
 * legend): the boss of a Boss Wave first, then its main type, the type a
 * Pathogen splits into right after it (Candida → Candida Spore), then the
 * base type making up the rest of a themed Wave.
 */
export function wavePathogenTypes(config: GameConfig, wave: number): PathogenTypeId[] {
  const { basePathogenTypeId, themeShare } = config.waves;
  const mainTypeId = mainPathogenTypeId(config.waves, wave);
  const regular = mainTypeId === basePathogenTypeId || themeShare >= 1 ? [mainTypeId] : [mainTypeId, basePathogenTypeId];
  const spawned = isBossWave(config, wave) ? [config.bossWave.pathogenTypeId, ...regular] : regular;
  const types: PathogenTypeId[] = [];
  for (const typeId of spawned) {
    for (let id: PathogenTypeId | undefined = typeId; id && !types.includes(id); id = config.pathogenTypes[id].split?.pathogenTypeId) {
      types.push(id);
    }
  }
  return types;
}

/**
 * The Pathogen Types of a Wave that appear in no earlier Wave, i.e. for the
 * first time in a Run (Wave composition depends only on the Wave number).
 */
export function newPathogenTypes(config: GameConfig, wave: number): PathogenTypeId[] {
  const seen = new Set<PathogenTypeId>();
  for (let earlier = 1; earlier < wave; earlier++) {
    for (const id of wavePathogenTypes(config, earlier)) seen.add(id);
  }
  return wavePathogenTypes(config, wave).filter((id) => !seen.has(id));
}

/** Game seconds since the current Wave started. */
export function secondsIntoWave(run: Pick<Run, 'config' | 'wave' | 'elapsedSeconds'>): number {
  return Math.max(run.elapsedSeconds - (run.wave - 1) * run.config.waves.durationSeconds, 0);
}

/** A themed Wave's main type with the theme share, otherwise the base type (seeded RNG). */
function choosePathogenType(state: RunState): PathogenTypeId {
  const { basePathogenTypeId, themeShare } = state.config.waves;
  const mainTypeId = mainPathogenTypeId(state.config.waves, state.wave);
  // Draw only in themed Waves, so the base-type Waves keep their spawn positions.
  if (mainTypeId === basePathogenTypeId) return basePathogenTypeId;
  return state.rng.next() < themeShare ? mainTypeId : basePathogenTypeId;
}

/** Spawns one Pathogen, or a whole group, at a seeded point of the battlefield edge. */
function spawnGroup(state: RunState, pathogenTypeId: PathogenTypeId): void {
  const { battlefield, pathogenTypes } = state.config;
  const angle = state.rng.next() * 2 * Math.PI;
  const x = Math.cos(angle) * battlefield.radius;
  const y = Math.sin(angle) * battlefield.radius;
  const group = pathogenTypes[pathogenTypeId].spawnGroup;
  if (!group) {
    addPathogen(state, pathogenTypeId, x, y, state.wave);
    return;
  }
  for (let i = 0; i < group.size; i++) {
    // Uniform within a disc of radius `spread` around the edge point.
    const offsetAngle = state.rng.next() * 2 * Math.PI;
    const offset = group.spread * Math.sqrt(state.rng.next());
    addPathogen(state, pathogenTypeId, x + Math.cos(offsetAngle) * offset, y + Math.sin(offsetAngle) * offset, state.wave);
  }
}
