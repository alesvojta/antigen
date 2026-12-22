import {
  adaptationIds,
  runUpgradeIds,
  type AdaptationId,
  type DifferentiatedTypeId,
  type GameConfig,
  type ImmuneCellTypeId,
} from '../data/config';
import {
  adaptationCost,
  isAdaptationAvailable,
  newMetaProgress,
  noAdaptations,
  purchaseAdaptation,
  recordRunEnd,
  runModifiers,
  unlockedImmuneCellType,
  type AdaptationLevels,
  type MetaProgress,
} from './metaProgress';
import {
  advanceRun,
  createRun,
  differentiate,
  canDifferentiate,
  placeImmuneCell,
  purchaseImmuneCellLevel,
  purchaseRunUpgrade,
  retreat,
  type BossDefeat,
  type Run,
  type RunEndSummary,
} from './run';

/** A scripted player for headless Runs (balancing, smoke checks). */
export interface Strategy {
  /** Game time between decisions. */
  readonly decisionIntervalSeconds: number;
  /** Called at the start and then every interval; may purchase Run Upgrades or Retreat. */
  decide(run: Run): void;
}

/** A purchase the greedy strategy can make, with its ATP cost. */
interface Purchase {
  readonly cost: number;
  readonly buy: () => boolean;
}

/** The Differentiated Type the greedy strategy chooses for each Immune Cell Type; null = never differentiates. */
export type DifferentiationChoices = Readonly<Record<ImmuneCellTypeId, DifferentiatedTypeId | null>>;

/** DESIGN.md "Rozhodnutí M2c-2" and "M2c-3": the bot's default Differentiations. */
export const defaultDifferentiationChoices: DifferentiationChoices = {
  macrophage: 'm1Macrophage',
  neutrophil: 'degranulatingNeutrophil',
  bCell: 'plasmaCell',
  dendriticCell: 'conventionalDendriticCell',
};

/**
 * Each second: while a Slot is empty, save ATP to place an Immune Cell there
 * (Slots in unlock order, Immune Cell Type from `immuneCellTypeForSlot`).
 * With every unlocked Slot filled, repeatedly buy the cheapest affordable Run
 * Upgrade or Level. An Immune Cell differentiates as soon as it can, into
 * `choices[its Immune Cell Type]`.
 */
export function greedyStrategyWith(choices: DifferentiationChoices): Strategy {
  return {
    decisionIntervalSeconds: 1,
    decide: (run: Run) => {
      const types = run.unlockedImmuneCellTypes;
      if (types.length > 0) {
        for (const slot of run.slots) {
          if (!slot.unlocked || slot.immuneCell) continue;
          if (!placeImmuneCell(run, slot.index, immuneCellTypeForSlot(slot.index, types)).ok) return;
        }
      }
      differentiateReady(run, choices);
      for (;;) {
        const cheapest = purchases(run)
          .filter((purchase) => purchase.cost <= run.atp)
          .reduce<Purchase | undefined>((best, next) => (!best || next.cost < best.cost ? next : best), undefined);
        if (!cheapest || !cheapest.buy()) return;
        differentiateReady(run, choices);
      }
    },
  };
}

/** The greedy strategy with the default Differentiations. */
export const greedyStrategy: Strategy = greedyStrategyWith(defaultDifferentiationChoices);

/** Differentiates every Immune Cell whose Differentiation choice is open, as soon as it opens (unless its choice is null). */
function differentiateReady(run: Run, choices: DifferentiationChoices): void {
  for (const { index, immuneCell } of run.slots) {
    const choice = immuneCell && choices[immuneCell.immuneCellTypeId];
    if (immuneCell && choice && canDifferentiate(immuneCell, run.config)) differentiate(run, index, choice);
  }
}

/** Placement order of the first Slots; B Cell and Dendritic Cell are left out so both Neutrophils keep their splash. */
const openingSlotOrder: readonly ImmuneCellTypeId[] = ['macrophage', 'neutrophil', 'neutrophil'];
/** Placement order from the 4th Slot on, repeated (DESIGN.md "Rozhodnutí M2c-3"). */
const laterSlotOrder: readonly ImmuneCellTypeId[] = ['bCell', 'dendriticCell', 'macrophage', 'neutrophil'];

/**
 * Greedy strategy's Immune Cell Type for Slot `slotIndex` (0-based). The first
 * three Slots cycle Macrophage, Neutrophil, Neutrophil; from the 4th Slot on
 * they cycle B Cell, Dendritic Cell, Macrophage, Neutrophil. Locked types are
 * left out of both cycles, so Macrophage alone fills every Slot, Macrophage +
 * Neutrophil gives Macrophage, Neutrophil, Neutrophil and then alternates, and
 * neither B Cell nor Dendritic Cell comes before the 4th Slot.
 */
export function immuneCellTypeForSlot(slotIndex: number, unlocked: readonly ImmuneCellTypeId[]): ImmuneCellTypeId {
  const opening = slotIndex < openingSlotOrder.length;
  const order = (opening ? openingSlotOrder : laterSlotOrder).filter((id) => unlocked.includes(id));
  const cycle = order.length > 0 ? order : unlocked;
  const position = opening ? slotIndex : slotIndex - openingSlotOrder.length;
  return cycle[position % cycle.length]!;
}

function purchases(run: Run): Purchase[] {
  const runUpgrades = runUpgradeIds
    .filter((id) => run.runUpgrades[id].level < run.config.runUpgrades[id].maxLevel)
    .map((id) => ({ cost: run.runUpgrades[id].cost, buy: () => purchaseRunUpgrade(run, id).ok }));
  const levels = run.slots.flatMap(({ index, immuneCell }) =>
    immuneCell ? [{ cost: immuneCell.levelCost, buy: () => purchaseImmuneCellLevel(run, index).ok }] : [],
  );
  return [...runUpgrades, ...levels];
}

/**
 * Plays a whole Run without rendering. If the Run is still going after
 * `maxSeconds` of game time, the strategy is considered stalled and Retreats.
 */
export function simulateRun(
  config: GameConfig,
  seed: number,
  strategy: Strategy,
  maxSeconds: number,
  adaptations: AdaptationLevels = noAdaptations,
): RunEndSummary {
  const run = createRun(config, seed, adaptations);
  while (!run.runEnd) {
    if (run.elapsedSeconds >= maxSeconds) {
      retreat(run);
      break;
    }
    strategy.decide(run);
    advanceRun(run, strategy.decisionIntervalSeconds);
  }
  return run.runEnd!;
}

/**
 * Whether the greedy strategy would place the Immune Cell Type that `id`
 * unlocks, in some Slot unlocked once `id` is bought (by `immuneCellTypeForSlot`).
 */
function wouldPlaceUnlockedType(config: GameConfig, adaptations: AdaptationLevels, id: AdaptationId): boolean {
  const type = unlockedImmuneCellType(id);
  if (type === undefined) return false;
  const { unlockedSlotCount, unlockedImmuneCellTypes } = runModifiers(config, { ...adaptations, [id]: adaptations[id] + 1 });
  return Array.from({ length: unlockedSlotCount }, (_, slotIndex) => slotIndex).some(
    (slotIndex) => immuneCellTypeForSlot(slotIndex, unlockedImmuneCellTypes) === type,
  );
}

/**
 * Repeatedly buys an affordable Adaptation until none is affordable: one that
 * unlocks an Immune Cell Type first (new content beats small stat gains),
 * otherwise the cheapest (ties: Memory Tree order). Adaptations whose
 * requirement is unmet are skipped, and so are Immune Cell Type unlocks the
 * greedy strategy would not place in any unlocked Slot yet (B Cell before the
 * 4th Slot, Dendritic Cell while the 4th Slot goes to B Cell).
 */
export function spendMemoryGreedily(
  config: GameConfig,
  progress: MetaProgress,
): { progress: MetaProgress; bought: AdaptationId[] } {
  const bought: AdaptationId[] = [];
  let current = progress;
  for (;;) {
    const affordable = adaptationIds
      .filter((id) => current.adaptations[id] < config.adaptations[id].maxLevel)
      .filter((id) => isAdaptationAvailable(config, current.adaptations, id))
      .filter((id) => unlockedImmuneCellType(id) === undefined || wouldPlaceUnlockedType(config, current.adaptations, id))
      .map((id) => ({ id, cost: adaptationCost(config, id, current.adaptations[id]) }))
      .filter(({ cost }) => cost <= current.memory);
    const choice =
      affordable.find(({ id }) => unlockedImmuneCellType(id) !== undefined) ??
      affordable.reduce<{ id: AdaptationId; cost: number } | undefined>((best, next) => (!best || next.cost < best.cost ? next : best), undefined);
    if (!choice) return { progress: current, bought };
    const result = purchaseAdaptation(config, current, choice.id);
    if (!result.ok) return { progress: current, bought };
    current = result.progress;
    bought.push(choice.id);
  }
}

/** Seconds from a boss's spawn to its destruction. */
export function bossKillSeconds(defeat: BossDefeat): number {
  return defeat.defeatedAtSeconds - defeat.spawnedAtSeconds;
}

export interface MetaProgressionRun {
  readonly seed: number;
  readonly adaptationsAtStart: AdaptationLevels;
  readonly waveReached: number;
  /** Resistance at Run End (all 0 in Runs without Mutation). */
  readonly resistance: RunEndSummary['resistance'];
  /** Whether Mutation ran in this Run. */
  readonly mutationEnabled: boolean;
  /** The bosses defeated in this Run, in order (see `bossKillSeconds`). */
  readonly bossDefeats: readonly BossDefeat[];
  readonly memoryPayout: number;
  /** Adaptations bought with the Memory available after this Run End. */
  readonly adaptationsBought: readonly AdaptationId[];
  /** Meta progression after the Run End and the purchases. */
  readonly progress: MetaProgress;
}

/**
 * Plays consecutive Runs from a fresh meta progression (seeds firstSeed,
 * firstSeed + 1, …), spending all Memory greedily between Runs. For balancing.
 */
export function simulateMetaProgression(
  config: GameConfig,
  options: { runCount: number; firstSeed: number; strategy: Strategy; maxSeconds: number },
): MetaProgressionRun[] {
  const runs: MetaProgressionRun[] = [];
  let progress = newMetaProgress();
  for (let i = 0; i < options.runCount; i++) {
    const seed = options.firstSeed + i;
    const adaptationsAtStart = progress.adaptations;
    const runEnd = simulateRun(config, seed, options.strategy, options.maxSeconds, adaptationsAtStart);
    const record = recordRunEnd(config, progress, runEnd);
    const spent = spendMemoryGreedily(config, record.progress);
    progress = spent.progress;
    runs.push({
      seed,
      adaptationsAtStart,
      waveReached: runEnd.waveReached,
      resistance: runEnd.resistance,
      mutationEnabled: runModifiers(config, adaptationsAtStart).mutationEnabled,
      bossDefeats: runEnd.bossDefeats,
      memoryPayout: record.memoryPayout,
      adaptationsBought: spent.bought,
      progress,
    });
  }
  return runs;
}
