import {
  immuneCellTypeIds,
  runUpgradeIds,
  type GameConfig,
  type ImmuneCellTypeId,
  type LymphNodeConfig,
  type PathogenTypeId,
  type RunUpgradeConfig,
  type ImmuneCellTypeConfig,
  type RunUpgradeId,
} from '../data/config';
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
  readonly immuneCellTypeId: ImmuneCellTypeId | null;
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
  /** True once the Pathogen has reached the Lymph Node; it stays and deals contact damage. */
  readonly inContact: boolean;
  /** Slowing in effect (e.g. from a Neutrophil's burst), or null. */
  readonly slow: Slow | null;
  /** Opsonization in effect (from a B Cell's antibodies), or null; the Pathogen is Opsonized while set. */
  readonly opsonization: Opsonization | null;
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
 * Fixed place on the ring around the Lymph Node (GLOSSARY: Slot). Index 0 is
 * the first Slot unlocked; Slots unlock in coverage order N, S, E, W, then the
 * diagonals. Coordinates are screen-like: north is negative y.
 */
export interface Slot {
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly unlocked: boolean;
  readonly immuneCell: ImmuneCell | null;
}

/** An Immune Cell placed in a Slot until the Run ends or its Apoptosis (GLOSSARY: Immune Cell). */
export interface ImmuneCell {
  readonly id: number;
  readonly immuneCellTypeId: ImmuneCellTypeId;
  readonly slotIndex: number;
  /** Same as its Slot's position. */
  readonly x: number;
  readonly y: number;
  readonly level: number;
  /** Current stats at this Level. */
  readonly damage: number;
  /** Product of the milestone Levels reached so far (1 below the first milestone); already part of `damage`. */
  readonly damageMultiplier: number;
  readonly attacksPerSecond: number;
  readonly range: number;
  /** ATP price of the next Level. */
  readonly levelCost: number;
  /** ATP the player has spent on it: placement plus every Level bought (Apoptosis returns a share). */
  readonly investedAtp: number;
  /** Seconds of Digestion left after an Engulf; 0 when ready to attack. */
  readonly digestionSeconds: number;
  /** The latest attack, for rendering (where it struck, whether it was an Engulf, and when). */
  readonly lastStrike: Strike | null;
}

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

export type ApoptosisResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'emptySlot' | 'runEnded' };

export type RunEndReason = 'collapse' | 'retreat';

export interface RunEndSummary {
  readonly reason: RunEndReason;
  readonly waveReached: number;
  readonly pathogensDestroyed: number;
  readonly durationSeconds: number;
  /** Resistance when the Run ended. */
  readonly resistance: ResistanceValues;
}

/** Who dealt damage: an Immune Cell Type (all its Immune Cells, antibodies included) or the Lymph Node. */
export type DamageSource = ImmuneCellTypeId | 'lymphNode';

export const damageSources: readonly DamageSource[] = [...immuneCellTypeIds, 'lymphNode'];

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
}

/**
 * Live, read-only view of a Run. The simulation mutates it in place, so
 * renderers can read it every frame without copying. Re-read collections each
 * frame (the arrays may be replaced between steps); entity `id`s are stable
 * and unique within a Run, for matching sprites. Change it only through
 * `advanceRun`, the player actions (`placeImmuneCell`, `purchaseImmuneCellLevel`,
 * `triggerApoptosis`, `purchaseRunUpgrade`) and `retreat`.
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
  /** Damage dealt so far in this Run, including by Immune Cells since removed by Apoptosis. */
  readonly damageThisRun: DamageRecord;
  /** Damage dealt in the previous (completed) Wave, which the latest Mutation used; null in Wave 1. */
  readonly damageLastWave: DamageRecord | null;
  /** Set once the Run has ended (Collapse or Retreat); the Run no longer advances. */
  readonly runEnd: RunEndSummary | null;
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
}

interface RunState extends Mutable<Run> {
  lymphNode: Mutable<LymphNode>;
  pathogens: PathogenState[];
  projectiles: Mutable<Projectile>[];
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
  damageThisRun: MutableDamageRecord;
  damageLastWave: MutableDamageRecord | null;
  /** Damage dealt in the current Wave, for the next Mutation. */
  damageThisWave: MutableDamageRecord;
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
    slots: createSlots(config, modifiers.unlockedSlotCount),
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
    damageThisRun: noDamage(),
    damageLastWave: null,
    damageThisWave: noDamage(),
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

/** The Damage Type a source deals: its Immune Cell Type's, or Neutral for the Lymph Node. */
function sourceDamageType(config: GameConfig, source: DamageSource): DamageType {
  return source === 'lymphNode' ? 'neutral' : config.immuneCellTypes[source].damageType;
}

/** Records `hp` removed from a Pathogen by `source`, in the Run and the current Wave. */
function recordDamage(state: RunState, source: DamageSource, hp: number): void {
  state.damageThisRun.bySource[source] += hp;
  state.damageThisWave.bySource[source] += hp;
}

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

function createSlots(config: GameConfig, unlockedCount: number): SlotState[] {
  const { count, ringRadius } = config.slots;
  return Array.from({ length: count }, (_, index) => {
    const [dx, dy] = SLOT_DIRECTIONS[index % SLOT_DIRECTIONS.length]!;
    return { index, x: dx * ringRadius, y: dy * ringRadius, unlocked: index < unlockedCount, immuneCell: null };
  });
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
  const { placementCost } = state.config.immuneCellTypes[immuneCellTypeId];
  if (state.atp < placementCost) return { ok: false, reason: 'insufficientAtp' };

  state.atp -= placementCost;
  const immuneCell: ImmuneCellState = {
    id: state.nextEntityId++,
    immuneCellTypeId,
    slotIndex,
    x: slot.x,
    y: slot.y,
    level: 1,
    damage: 0,
    damageMultiplier: 1,
    attacksPerSecond: 0,
    range: 0,
    levelCost: 0,
    investedAtp: placementCost,
    digestionSeconds: 0,
    lastStrike: null,
    secondsUntilAttack: 0,
  };
  applyLevel(state, immuneCell);
  slot.immuneCell = immuneCell;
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

/** Stats of an Immune Cell Type at a Level, before any other modifier. */
export interface ImmuneCellLevelStats {
  readonly damage: number;
  /** Milestone multiplier included in `damage`. */
  readonly damageMultiplier: number;
  readonly attacksPerSecond: number;
  readonly range: number;
}

/**
 * Stats at `level`: each Level above 1 adds a share of the Level 1 damage and
 * attack speed; each milestone Level reached then multiplies the damage.
 * The UI uses it to preview the next Level.
 */
export function immuneCellLevelStats(config: GameConfig, immuneCellTypeId: ImmuneCellTypeId, level: number): ImmuneCellLevelStats {
  const typeConfig = config.immuneCellTypes[immuneCellTypeId];
  const levels = config.immuneCellLevels;
  const levelsAbove1 = level - 1;
  const damageMultiplier = levels.milestoneDamageMultiplier ** Math.floor(level / levels.milestoneInterval);
  return {
    damage: typeConfig.damage * (1 + levels.damagePerLevel * levelsAbove1) * damageMultiplier,
    damageMultiplier,
    attacksPerSecond: typeConfig.attacksPerSecond * (1 + levels.attackSpeedPerLevel * levelsAbove1),
    range: typeConfig.range,
  };
}

/** The first milestone Level above `level` (GLOSSARY: Level). */
export function nextMilestoneLevel(config: GameConfig, level: number): number {
  const interval = config.immuneCellLevels.milestoneInterval;
  return (Math.floor(level / interval) + 1) * interval;
}

/** Sets an Immune Cell's stats and next Level cost from its Immune Cell Type and Level. */
function applyLevel(state: RunState, immuneCell: ImmuneCellState): void {
  const levels = state.config.immuneCellLevels;
  Object.assign(immuneCell, immuneCellLevelStats(state.config, immuneCell.immuneCellTypeId, immuneCell.level));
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
export function retreat(run: Run): void {
  const state = internal(run);
  if (!state.runEnd) endRun(state, 'retreat');
}

function endRun(state: RunState, reason: RunEndReason): void {
  state.runEnd = {
    reason,
    waveReached: state.wave,
    pathogensDestroyed: state.pathogensDestroyed,
    durationSeconds: state.elapsedSeconds,
    resistance: { ...state.resistance },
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
  }
  dealContactDamage(state, dt);
  if (state.lymphNode.hp <= 0) {
    endRun(state, 'collapse');
    return;
  }
  regenerate(state, dt);
  movePathogens(state, dt);
  expireStatuses(state, dt);
  lymphNodeAttack(state, dt);
  immuneCellsAttack(state, dt);
  moveProjectiles(state, dt);
  spawnPathogens(state, dt);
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
  const changes = {} as Record<ResistedDamageType, number>;
  for (const damageType of resistedDamageTypes) {
    if (!shares) {
      changes[damageType] = 0;
      continue;
    }
    const share = shares[damageType];
    const previous = state.resistance[damageType];
    const next = resistanceGrows(state.config, share) ? previous + resistancePerShare * share : previous - decay;
    state.resistance[damageType] = Math.min(maxResistance, Math.max(0, next));
    changes[damageType] = state.resistance[damageType] - previous;
  }
  state.lastMutation = { wave: state.wave, changes };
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
  for (const source of damageSources) byDamageType[sourceDamageType(config, source)] += record.bySource[source];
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
  });
  state.secondsUntilAttack += 1 / lymphNode.attacksPerSecond;
}

/**
 * Most Immune Cells strike directly: a Macrophage reaches out with
 * pseudopods, a Neutrophil releases an oxidative burst. An Immune Cell Type
 * with a projectile speed (the B Cell) fires a homing projectile instead,
 * whose hit lands on arrival (`moveProjectiles`). The target is the nearest
 * Pathogen in range; an Immune Cell Type that Opsonizes prefers the nearest
 * one not yet Opsonized and without an Opsonizing projectile on its way.
 * A direct strike deals the Immune Cell's damage to the target through
 * `damagePathogen`, plus, with a splash radius, to every Pathogen within it
 * around the target (Pathogens split off by this attack are not hit), and
 * applies its hit statuses (slowing, Opsonization) to every Pathogen it hits.
 * A target at or below the Engulf threshold that the hit would not destroy is
 * Engulfed instead (destroyed outright) and Digestion starts; a hit that
 * destroys the Pathogen anyway is a normal kill, without Digestion.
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

    const typeConfig = state.config.immuneCellTypes[immuneCell.immuneCellTypeId];
    const target = typeConfig.opsonization
      ? (nearestPathogenInRange(state, immuneCell, immuneCell.range, (pathogen) => !opsonizedOrAbout(state, pathogen)) ??
        nearestPathogenInRange(state, immuneCell, immuneCell.range))
      : nearestPathogenInRange(state, immuneCell, immuneCell.range);
    if (!target) continue;
    immuneCell.secondsUntilAttack += 1 / immuneCell.attacksPerSecond;
    if (typeConfig.projectileSpeed !== undefined) {
      state.projectiles.push({
        id: state.nextEntityId++,
        x: immuneCell.x,
        y: immuneCell.y,
        targetId: target.id,
        damage: immuneCell.damage,
        damageType: typeConfig.damageType,
        speed: typeConfig.projectileSpeed,
        immuneCellTypeId: immuneCell.immuneCellTypeId,
      });
      immuneCell.lastStrike = { x: target.x, y: target.y, engulf: false, atSeconds: state.elapsedSeconds };
      continue;
    }
    const { x, y } = target;
    const splash = typeConfig.splashRadius === undefined ? [] : pathogensWithin(state, target, typeConfig.splashRadius);
    const hitDestroys = damageTaken(state, target, immuneCell.damage, typeConfig.damageType) >= target.hp;
    const engulf = !hitDestroys && target.hp <= target.maxHp * (typeConfig.engulfThreshold ?? 0);
    const source = immuneCell.immuneCellTypeId;
    if (engulf) {
      recordDamage(state, source, target.hp);
      destroyPathogen(state, target);
      immuneCell.digestionSeconds = typeConfig.digestionSeconds ?? 0;
    } else {
      damagePathogen(state, target, immuneCell.damage, source);
    }
    for (const pathogen of splash) damagePathogen(state, pathogen, immuneCell.damage, source);
    for (const pathogen of [target, ...splash]) applyHitStatuses(pathogen, typeConfig);
    immuneCell.lastStrike = { x, y, engulf, atSeconds: state.elapsedSeconds };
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
      projectile.immuneCellTypeId !== null &&
      state.config.immuneCellTypes[projectile.immuneCellTypeId].opsonization !== undefined,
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
      damagePathogen(state, target, projectile.damage, projectile.immuneCellTypeId ?? 'lymphNode');
      if (projectile.immuneCellTypeId) applyHitStatuses(target, state.config.immuneCellTypes[projectile.immuneCellTypeId]);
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
 * Single entry point for damage to Pathogens; modifiers (Resistance,
 * Opsonization) apply in `damageTaken` for the source's Damage Type. Records
 * the HP actually removed (without overkill) for the source.
 */
function damagePathogen(state: RunState, pathogen: PathogenState, amount: number, source: DamageSource): void {
  if (pathogen.hp <= 0) return;
  const taken = damageTaken(state, pathogen, amount, sourceDamageType(state.config, source));
  recordDamage(state, source, Math.min(taken, pathogen.hp));
  pathogen.hp -= taken;
  if (pathogen.hp <= 0) destroyPathogen(state, pathogen);
}

/**
 * HP a Pathogen loses from a hit of `amount` of `damageType`, after every
 * damage modifier: Resistance to the Damage Type first (never to Neutral),
 * then Opsonization adds its share whatever the source; both multiply.
 * Engulf asks it whether a hit would destroy the Pathogen anyway.
 */
function damageTaken(state: RunState, pathogen: Pathogen, amount: number, damageType: DamageType): number {
  const resistance = damageType === 'neutral' ? 0 : state.resistance[damageType];
  return amount * (1 - resistance) * (1 + (pathogen.opsonization?.strength ?? 0));
}

/**
 * Removes a Pathogen (at the end of the step), pays its ATP reward and, for a
 * Pathogen Type that splits (Candida), adds the Pathogens it splits into.
 * Every way of destroying a Pathogen (hits, Engulf) goes through here.
 */
function destroyPathogen(state: RunState, pathogen: PathogenState): void {
  pathogen.hp = 0;
  const typeConfig = state.config.pathogenTypes[pathogen.pathogenTypeId];
  state.atp += typeConfig.atpReward * state.lymphNode.atpGainMultiplier;
  state.pathogensDestroyed++;
  state.damageThisRun.pathogensDestroyed++;
  state.damageThisWave.pathogensDestroyed++;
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

/** Creates a Pathogen at full HP for its Pathogen Type, scaled to `wave`. */
function addPathogen(state: RunState, pathogenTypeId: PathogenTypeId, x: number, y: number, wave: number): void {
  const { pathogenTypes, waves } = state.config;
  const hp = pathogenTypes[pathogenTypeId].hp * waves.hpGrowth ** (wave - 1);
  state.pathogens.push({
    id: state.nextEntityId++,
    pathogenTypeId,
    x,
    y,
    hp,
    maxHp: hp,
    wave,
    inContact: false,
    slow: null,
    opsonization: null,
  });
}

/** Current movement speed of a Pathogen, after slowing. */
function pathogenSpeed(state: RunState, pathogen: Pathogen): number {
  const speed = state.config.pathogenTypes[pathogen.pathogenTypeId].speed;
  return pathogen.slow ? speed * (1 - pathogen.slow.strength) : speed;
}

/** The timed Pathogen statuses, by field. */
const timedStatusKeys = ['slow', 'opsonization'] as const satisfies readonly (keyof Pathogen)[];

/** Applies the statuses an Immune Cell Type's hit inflicts (slowing, Opsonization) to a Pathogen it hit. */
function applyHitStatuses(pathogen: PathogenState, typeConfig: ImmuneCellTypeConfig): void {
  if (pathogen.hp <= 0) return;
  for (const key of timedStatusKeys) {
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

function dealContactDamage(state: RunState, dt: number): void {
  const { pathogenTypes } = state.config;
  for (const pathogen of state.pathogens) {
    if (!pathogen.inContact) continue;
    const damage = pathogenTypes[pathogen.pathogenTypeId].contactDamagePerSecond * dt;
    state.lymphNode.hp = Math.max(0, state.lymphNode.hp - damage);
  }
}

function regenerate(state: RunState, dt: number): void {
  const lymphNode = state.lymphNode;
  lymphNode.hp = Math.min(lymphNode.maxHp, lymphNode.hp + lymphNode.regenerationPerSecond * dt);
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
 */
function spawnPathogens(state: RunState, dt: number): void {
  const { waves, pathogenTypes } = state.config;
  const spawnIntervalSeconds = waves.spawnIntervalSeconds / waves.spawnRateGrowth ** (state.wave - 1);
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

/** A Wave's main Pathogen Type (GLOSSARY: Wave): the base type before the themed Waves. */
function mainPathogenTypeId(waves: GameConfig['waves'], wave: number): PathogenTypeId {
  const { basePathogenTypeId, firstThemedWave, themeCycle } = waves;
  if (wave < firstThemedWave || themeCycle.length === 0) return basePathogenTypeId;
  return themeCycle[(wave - firstThemedWave) % themeCycle.length]!;
}

/**
 * The Pathogen Types that appear in a Wave, for display (the Pathogen
 * legend): its main type first, the type a Pathogen splits into right after
 * it (Candida → Candida Spore), then the base type making up the rest of a
 * themed Wave.
 */
export function wavePathogenTypes(config: GameConfig, wave: number): PathogenTypeId[] {
  const { basePathogenTypeId, themeShare } = config.waves;
  const mainTypeId = mainPathogenTypeId(config.waves, wave);
  const spawned = mainTypeId === basePathogenTypeId || themeShare >= 1 ? [mainTypeId] : [mainTypeId, basePathogenTypeId];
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
  const { firstThemedWave, themeCycle } = config.waves;
  // Waves after the first full theme cycle only repeat earlier ones.
  const lastDistinctWave = Math.max(firstThemedWave + themeCycle.length - 1, 1);
  const seen = new Set<PathogenTypeId>();
  for (let earlier = 1; earlier < Math.min(wave, lastDistinctWave + 1); earlier++) {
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
