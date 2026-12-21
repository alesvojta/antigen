import { adaptationIds, runUpgradeIds, type AdaptationId, type GameConfig } from '../data/config';
import {
  adaptationCost,
  isAdaptationAvailable,
  newMetaProgress,
  noAdaptations,
  purchaseAdaptation,
  recordRunEnd,
  type AdaptationLevels,
  type MetaProgress,
} from './metaProgress';
import {
  advanceRun,
  createRun,
  placeImmuneCell,
  purchaseImmuneCellLevel,
  purchaseRunUpgrade,
  retreat,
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

/**
 * Each second: while a Slot is empty, save ATP to place the first unlocked
 * Immune Cell Type there (Slots in unlock order). With every unlocked Slot
 * filled, repeatedly buy the cheapest affordable Run Upgrade or Level.
 */
export const greedyStrategy: Strategy = {
  decisionIntervalSeconds: 1,
  decide: (run: Run) => {
    const immuneCellTypeId = run.unlockedImmuneCellTypes[0];
    if (immuneCellTypeId) {
      for (const slot of run.slots) {
        if (!slot.unlocked || slot.immuneCell) continue;
        if (!placeImmuneCell(run, slot.index, immuneCellTypeId).ok) return;
      }
    }
    for (;;) {
      const cheapest = purchases(run)
        .filter((purchase) => purchase.cost <= run.atp)
        .reduce<Purchase | undefined>((best, next) => (!best || next.cost < best.cost ? next : best), undefined);
      if (!cheapest || !cheapest.buy()) return;
    }
  },
};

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
 * Repeatedly buys the cheapest affordable Adaptation (ties: Memory Tree order)
 * until none is affordable. Adaptations whose requirement is unmet are skipped.
 */
export function spendMemoryGreedily(
  config: GameConfig,
  progress: MetaProgress,
): { progress: MetaProgress; bought: AdaptationId[] } {
  const bought: AdaptationId[] = [];
  let current = progress;
  for (;;) {
    const cheapest = adaptationIds
      .filter((id) => current.adaptations[id] < config.adaptations[id].maxLevel)
      .filter((id) => isAdaptationAvailable(config, current.adaptations, id))
      .map((id) => ({ id, cost: adaptationCost(config, id, current.adaptations[id]) }))
      .filter(({ cost }) => cost <= current.memory)
      .reduce<{ id: AdaptationId; cost: number } | undefined>((best, next) => (!best || next.cost < best.cost ? next : best), undefined);
    if (!cheapest) return { progress: current, bought };
    const result = purchaseAdaptation(config, current, cheapest.id);
    if (!result.ok) return { progress: current, bought };
    current = result.progress;
    bought.push(cheapest.id);
  }
}

export interface MetaProgressionRun {
  readonly seed: number;
  readonly adaptationsAtStart: AdaptationLevels;
  readonly waveReached: number;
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
      memoryPayout: record.memoryPayout,
      adaptationsBought: spent.bought,
      progress,
    });
  }
  return runs;
}
