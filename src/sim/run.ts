import {
  runUpgradeIds,
  type GameConfig,
  type ImmuneCellTypeId,
  type LymphNodeConfig,
  type PathogenTypeId,
  type RunUpgradeConfig,
  type RunUpgradeId,
} from '../data/config';
import type { DamageType } from './damage';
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

/** A homing shot: it follows its target and always hits, or vanishes if the target is gone. */
export interface Projectile {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly targetId: number;
  readonly damage: number;
  readonly damageType: DamageType;
}

export interface Pathogen {
  readonly id: number;
  readonly pathogenTypeId: PathogenTypeId;
  readonly x: number;
  readonly y: number;
  readonly hp: number;
  readonly maxHp: number;
  /** True once the Pathogen has reached the Lymph Node; it stays and deals contact damage. */
  readonly inContact: boolean;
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
  readonly immuneCell: ImmuneCell | null;
}

/** An Immune Cell placed in a Slot for the rest of the Run (GLOSSARY: Immune Cell). */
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

export type RunEndReason = 'collapse' | 'retreat';

export interface RunEndSummary {
  readonly reason: RunEndReason;
  readonly waveReached: number;
  readonly pathogensDestroyed: number;
  readonly durationSeconds: number;
}

/**
 * Live, read-only view of a Run. The simulation mutates it in place, so
 * renderers can read it every frame without copying. Re-read collections each
 * frame (the arrays may be replaced between steps); entity `id`s are stable
 * and unique within a Run, for matching sprites. Change it only through
 * `advanceRun`, `purchaseRunUpgrade` and `retreat`.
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

interface RunState extends Mutable<Run> {
  lymphNode: Mutable<LymphNode>;
  pathogens: Mutable<Pathogen>[];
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
  /** Lymph Node stats before Run Upgrades and multipliers: config plus flat Adaptations. */
  lymphNodeBase: LymphNodeConfig;
  lymphNodeMultipliers: LymphNodeMultipliers;
  runUpgradeCostMultiplier: number;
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
    secondsUntilAttack: 0,
    runEnd: null,
    rng: createRng(seed),
    nextEntityId: 1,
    unsimulatedSeconds: 0,
    // A full interval already "elapsed", so the first Pathogen spawns on the first step.
    secondsSinceSpawn: config.waves.spawnIntervalSeconds,
  };
  return state;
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
 * placement cost. It starts at Level 1 and stays for the rest of the Run.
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
  immuneCell.level++;
  applyLevel(state, immuneCell);
  return { ok: true };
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
  };
}

function step(state: RunState, dt: number): void {
  state.stepCount++;
  state.elapsedSeconds = state.stepCount * dt;
  state.wave = 1 + Math.floor(state.elapsedSeconds / state.config.waves.durationSeconds + TIME_EPSILON);
  dealContactDamage(state, dt);
  if (state.lymphNode.hp <= 0) {
    endRun(state, 'collapse');
    return;
  }
  regenerate(state, dt);
  movePathogens(state, dt);
  lymphNodeAttack(state, dt);
  immuneCellsAttack(state, dt);
  moveProjectiles(state, dt);
  spawnPathogens(state, dt);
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
  });
  state.secondsUntilAttack += 1 / lymphNode.attacksPerSecond;
}

/**
 * Immune Cells strike directly, with no projectile: a Macrophage reaches out
 * with pseudopods at short range. An attack deals the Immune Cell's damage
 * through `damagePathogen`, except on a Pathogen at or below the Engulf
 * threshold that the hit would not destroy: that one is Engulfed (destroyed
 * outright) and Digestion starts. A hit that destroys the Pathogen anyway is
 * a normal kill, without Digestion.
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

    const target = nearestPathogenInRange(state, immuneCell, immuneCell.range);
    if (!target) continue;
    const typeConfig = state.config.immuneCellTypes[immuneCell.immuneCellTypeId];
    const hitDestroys = damageTaken(state, target, immuneCell.damage, typeConfig.damageType) >= target.hp;
    const engulf = !hitDestroys && target.hp <= target.maxHp * typeConfig.engulfThreshold;
    if (engulf) {
      destroyPathogen(state, target);
      immuneCell.digestionSeconds = typeConfig.digestionSeconds;
    } else {
      damagePathogen(state, target, immuneCell.damage, typeConfig.damageType);
    }
    immuneCell.lastStrike = { x: target.x, y: target.y, engulf, atSeconds: state.elapsedSeconds };
    immuneCell.secondsUntilAttack += 1 / immuneCell.attacksPerSecond;
  }
}

function nearestPathogenInRange(
  state: RunState,
  origin: { readonly x: number; readonly y: number },
  range: number,
): Mutable<Pathogen> | undefined {
  // Ties (e.g. several Pathogens in contact) go to the earliest spawned one.
  // Pathogens destroyed earlier in this step are skipped until they are removed.
  let nearest: Mutable<Pathogen> | undefined;
  let nearestDistance = Infinity;
  for (const pathogen of state.pathogens) {
    if (pathogen.hp <= 0) continue;
    const distance = Math.hypot(pathogen.x - origin.x, pathogen.y - origin.y);
    if (distance <= range && distance < nearestDistance) {
      nearest = pathogen;
      nearestDistance = distance;
    }
  }
  return nearest;
}

function moveProjectiles(state: RunState, dt: number): void {
  const speed = state.config.lymphNode.projectileSpeed;
  const remaining: Mutable<Projectile>[] = [];
  for (const projectile of state.projectiles) {
    const target = state.pathogens.find((p) => p.id === projectile.targetId);
    if (!target) continue; // target already destroyed: the projectile fizzles
    const dx = target.x - projectile.x;
    const dy = target.y - projectile.y;
    const distance = Math.hypot(dx, dy);
    const travel = speed * dt;
    if (distance <= travel) {
      damagePathogen(state, target, projectile.damage, projectile.damageType);
      continue;
    }
    projectile.x += (dx / distance) * travel;
    projectile.y += (dy / distance) * travel;
    remaining.push(projectile);
  }
  state.projectiles = remaining;
  state.pathogens = state.pathogens.filter((p) => p.hp > 0);
}

/** Single entry point for damage to Pathogens, so Resistance and Opsonization can hook in later. */
function damagePathogen(
  state: RunState,
  pathogen: Mutable<Pathogen>,
  amount: number,
  damageType: DamageType,
): void {
  if (pathogen.hp <= 0) return;
  pathogen.hp -= damageTaken(state, pathogen, amount, damageType);
  if (pathogen.hp <= 0) destroyPathogen(state, pathogen);
}

/**
 * HP a Pathogen loses from a hit of `amount` of `damageType`, after every
 * damage modifier (Resistance and Opsonization hook in here). Engulf asks it
 * whether a hit would destroy the Pathogen anyway.
 */
function damageTaken(_state: RunState, _pathogen: Pathogen, amount: number, _damageType: DamageType): number {
  return amount;
}

/** Removes a Pathogen (at the end of the step) and pays its ATP reward. */
function destroyPathogen(state: RunState, pathogen: Mutable<Pathogen>): void {
  pathogen.hp = 0;
  const reward = state.config.pathogenTypes[pathogen.pathogenTypeId].atpReward;
  state.atp += reward * state.lymphNode.atpGainMultiplier;
  state.pathogensDestroyed++;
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
    const nextDistance = distance - pathogenType.speed * dt;
    if (nextDistance <= contactDistance + DISTANCE_EPSILON) {
      pathogen.inContact = true;
    }
    const scale = Math.max(nextDistance, contactDistance) / distance;
    pathogen.x *= scale;
    pathogen.y *= scale;
  }
}

function spawnPathogens(state: RunState, dt: number): void {
  const { waves, battlefield, pathogenTypes } = state.config;
  const waveIndex = state.wave - 1;
  const spawnIntervalSeconds = waves.spawnIntervalSeconds / waves.spawnRateGrowth ** waveIndex;
  state.secondsSinceSpawn += dt;
  if (state.secondsSinceSpawn < spawnIntervalSeconds - TIME_EPSILON) return;
  state.secondsSinceSpawn -= spawnIntervalSeconds;

  const hp = pathogenTypes[waves.pathogenTypeId].hp * waves.hpGrowth ** waveIndex;
  const angle = state.rng.next() * 2 * Math.PI;
  state.pathogens.push({
    id: state.nextEntityId++,
    pathogenTypeId: waves.pathogenTypeId,
    x: Math.cos(angle) * battlefield.radius,
    y: Math.sin(angle) * battlefield.radius,
    hp,
    maxHp: hp,
    inContact: false,
  });
}
