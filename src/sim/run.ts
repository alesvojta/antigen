import {
  runUpgradeIds,
  type GameConfig,
  type LymphNodeConfig,
  type PathogenTypeId,
  type RunUpgradeConfig,
  type RunUpgradeId,
} from '../data/config';
import type { DamageType } from './damage';
import { noAdaptations, runModifiers, type AdaptationLevels } from './metaProgress';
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
  readonly pathogensDestroyed: number;
  readonly runUpgrades: Readonly<Record<RunUpgradeId, RunUpgradeState>>;
  /** Set once the Run has ended (Collapse or Retreat); the Run no longer advances. */
  readonly runEnd: RunEndSummary | null;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface RunState extends Mutable<Run> {
  lymphNode: Mutable<LymphNode>;
  pathogens: Mutable<Pathogen>[];
  projectiles: Mutable<Projectile>[];
  runUpgrades: Record<RunUpgradeId, Mutable<RunUpgradeState>>;
  secondsUntilAttack: number;
  rng: Rng;
  /** Fixed steps simulated; elapsed time derives from it to avoid float drift. */
  stepCount: number;
  nextEntityId: number;
  /** Real time handed to `advanceRun` not yet consumed by a fixed step. */
  unsimulatedSeconds: number;
  secondsSinceSpawn: number;
  /** Lymph Node stats before Run Upgrades: config plus Adaptations. */
  startingLymphNode: LymphNodeConfig;
  runUpgradeCostMultiplier: number;
}

const internal = (run: Run) => run as RunState;

/** Starts a Run shaped by the player's Adaptations (none by default). */
export function createRun(config: GameConfig, seed: number, adaptations: AdaptationLevels = noAdaptations): Run {
  const modifiers = runModifiers(config, adaptations);
  const start = modifiers.lymphNode;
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
      hp: start.maxHp,
      maxHp: start.maxHp,
      damage: start.damage,
      attacksPerSecond: start.attacksPerSecond,
      range: start.range,
      regenerationPerSecond: start.regenerationPerSecond,
      atpGainMultiplier: start.atpGainMultiplier,
    },
    pathogens: [],
    projectiles: [],
    pathogensDestroyed: 0,
    runUpgrades: Object.fromEntries(
      runUpgradeIds.map((id) => [
        id,
        { level: 0, cost: runUpgradeCost(config.runUpgrades[id], 0, modifiers.runUpgradeCostMultiplier) },
      ]),
    ) as RunState['runUpgrades'],
    startingLymphNode: start,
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

/**
 * Whole ATP, rounded up, so the cost shown (and the ATP shown, rounded down)
 * match what is purchasable. `multiplier` comes from Cheaper Synthesis; a cost
 * never drops below 1 ATP.
 */
function runUpgradeCost(upgradeConfig: RunUpgradeConfig, level: number, multiplier: number): number {
  // The epsilon keeps float noise (e.g. 20.000000000000004) from adding a whole ATP.
  const cost = Math.ceil(upgradeConfig.baseCost * upgradeConfig.costGrowth ** level * multiplier - COST_EPSILON);
  return Math.max(1, cost);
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
  state.lymphNode[stat] = state.startingLymphNode[stat] + upgradeConfig.effectPerLevel * upgrade.level;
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
  moveProjectiles(state, dt);
  spawnPathogens(state, dt);
}

function lymphNodeAttack(state: RunState, dt: number): void {
  const lymphNode = state.lymphNode;
  state.secondsUntilAttack = Math.max(0, state.secondsUntilAttack - dt);
  if (state.secondsUntilAttack > TIME_EPSILON) return;

  const target = nearestPathogenInRange(state, lymphNode.range);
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

function nearestPathogenInRange(state: RunState, range: number): Pathogen | undefined {
  // Ties (e.g. several Pathogens in contact) go to the earliest spawned one.
  let nearest: Pathogen | undefined;
  let nearestDistance = Infinity;
  for (const pathogen of state.pathogens) {
    const distance = Math.hypot(pathogen.x - state.lymphNode.x, pathogen.y - state.lymphNode.y);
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
  _damageType: DamageType,
): void {
  if (pathogen.hp <= 0) return;
  pathogen.hp -= amount;
  if (pathogen.hp > 0) return;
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
