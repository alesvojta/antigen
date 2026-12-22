import { castAbility } from './abilities';
import {
  abilityIds,
  adaptationIds,
  runUpgradeIds,
  type AdaptationId,
  type DifferentiatedTypeId,
  type GameConfig,
  type ImmuneCellTypeId,
  type SlotSiteId,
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
  contract,
  type BossDefeat,
  type Run,
  type RunEndSummary,
} from './run';

/** A scripted player for headless Runs (balancing, smoke checks). */
export interface Strategy {
  /** Game time between decisions. */
  readonly decisionIntervalSeconds: number;
  /** Called at the start and then every interval; may purchase Run Upgrades or end the Run with a Contraction. */
  decide(run: Run): void;
}

/** A purchase the greedy strategy can make, with its ATP cost. */
interface Purchase {
  readonly cost: number;
  readonly buy: () => boolean;
}

/** The Differentiated Type the greedy strategy chooses for each Immune Cell Type; null = never differentiates. */
export type DifferentiationChoices = Readonly<Record<ImmuneCellTypeId, DifferentiatedTypeId | null>>;

/** docs/design/differentiation.md and dendritic-cell.md: the bot's default Differentiations. */
export const defaultDifferentiationChoices: DifferentiationChoices = {
  macrophage: 'm1Macrophage',
  neutrophil: 'degranulatingNeutrophil',
  bCell: 'plasmaCell',
  dendriticCell: 'conventionalDendriticCell',
};

/** Which empty unlocked Slot gets which Immune Cell Type next; null when nothing is left to place. */
type Placement = (run: Run, types: readonly ImmuneCellTypeId[]) => { slotIndex: number; immuneCellTypeId: ImmuneCellTypeId } | null;

/** Default placement: the first empty Slot in unlock order, with its Immune Cell Type from `immuneCellTypeForSlot` (Slot Sites ignored). */
const placeInUnlockOrder: Placement = (run, types) => {
  const slot = run.slots.find((s) => s.unlocked && !s.immuneCell);
  return slot ? { slotIndex: slot.index, immuneCellTypeId: immuneCellTypeForSlot(slot.index, types) } : null;
};

export interface GreedyStrategyOptions {
  /** Whether to cast Abilities (docs/design/abilities.md); off only to compare against. Default true. */
  readonly castAbilities?: boolean;
}

/**
 * Each second: cast every ready Ability that makes sense now (`castUsefulAbilities`,
 * unless `castAbilities` is false); while a Slot is empty, save ATP to place an
 * Immune Cell there (by `placement`; by default Slots in unlock order, Immune
 * Cell Type from `immuneCellTypeForSlot`). With every unlocked Slot filled,
 * repeatedly buy the cheapest affordable Run Upgrade or Level. An Immune Cell
 * differentiates as soon as it can, into `choices[its Immune Cell Type]`.
 */
export function greedyStrategyWith(
  choices: DifferentiationChoices,
  placement: Placement = placeInUnlockOrder,
  { castAbilities = true }: GreedyStrategyOptions = {},
): Strategy {
  return {
    decisionIntervalSeconds: 1,
    decide: (run: Run) => {
      if (castAbilities) castUsefulAbilities(run);
      const types = run.unlockedImmuneCellTypes;
      if (types.length > 0) {
        for (let next = placement(run, types); next; next = placement(run, types)) {
          if (!placeImmuneCell(run, next.slotIndex, next.immuneCellTypeId).ok) return;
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

/**
 * Casts every ready Ability that has a use now: Fever and Inflammation with at
 * least one Pathogen on the battlefield, Vaccination with some Resistance above 0.
 */
function castUsefulAbilities(run: Run): void {
  for (const id of abilityIds) {
    const useful = id === 'vaccination' ? Object.values(run.resistance).some((r) => r > 0) : run.pathogens.length > 0;
    const ready = run.abilities.some((a) => a.abilityId === id && a.cooldownSecondsLeft === 0);
    if (useful && ready) castAbility(run, id);
  }
}

/** The greedy strategy with the default Differentiations. */
export const greedyStrategy: Strategy = greedyStrategyWith(defaultDifferentiationChoices);

/** docs/design/slot-sites.md: the Slot Site the strategy by Slot Sites prefers for each Immune Cell Type. */
export const preferredSlotSites: Readonly<Record<ImmuneCellTypeId, SlotSiteId>> = {
  macrophage: 'lymphoidFollicle',
  neutrophil: 'lymphDuct',
  bCell: 'bloodVessel',
  dendriticCell: 'lymphoidFollicle',
};

/**
 * Placement by Slot Sites: the same Immune Cell Types the default placement
 * puts in the unlocked Slots, in the same order, but each into an empty Slot
 * of its preferred Slot Site if there is one; otherwise into a Slot whose
 * Slot Site no Immune Cell still to come needs, so the most preferences hold.
 */
const placeBySlotSite: Placement = (run, types) => {
  const unlocked = run.slots.filter((s) => s.unlocked);
  const toPlace = unlocked.map((s) => immuneCellTypeForSlot(s.index, types));
  for (const { immuneCell } of unlocked) {
    const i = immuneCell ? toPlace.indexOf(immuneCell.immuneCellTypeId) : -1;
    if (i >= 0) toPlace.splice(i, 1);
  }
  const empty = unlocked.filter((s) => !s.immuneCell);
  const [immuneCellTypeId, ...later] = toPlace;
  if (immuneCellTypeId === undefined || empty.length === 0) return null;
  const spare = (site: SlotSiteId) =>
    empty.filter((s) => s.slotSite === site).length > later.filter((type) => preferredSlotSites[type] === site).length;
  const slot =
    empty.find((s) => s.slotSite === preferredSlotSites[immuneCellTypeId]) ?? empty.find((s) => spare(s.slotSite)) ?? empty[0]!;
  return { slotIndex: slot.index, immuneCellTypeId };
};

/** The greedy strategy with the default Differentiations, placing by Slot Sites (docs/design/slot-sites.md). */
export const slotSiteStrategy: Strategy = greedyStrategyWith(defaultDifferentiationChoices, placeBySlotSite);

/** Differentiates every Immune Cell whose Differentiation choice is open, as soon as it opens (unless its choice is null). */
function differentiateReady(run: Run, choices: DifferentiationChoices): void {
  for (const { index, immuneCell } of run.slots) {
    const choice = immuneCell && choices[immuneCell.immuneCellTypeId];
    if (immuneCell && choice && canDifferentiate(immuneCell, run.config)) differentiate(run, index, choice);
  }
}

/** Placement order of the first Slots; B Cell and Dendritic Cell are left out so both Neutrophils keep their splash. */
const openingSlotOrder: readonly ImmuneCellTypeId[] = ['macrophage', 'neutrophil', 'neutrophil'];
/** Placement order from the 4th Slot on, repeated (docs/design/dendritic-cell.md). */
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
 * `maxSeconds` of game time, the strategy is considered stalled and ends with a Contraction.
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
      contract(run);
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
 * otherwise the cheapest (ties: Memory Tree order). Adaptations that are not
 * available (Reveal Wave not reached or requirement unmet) are skipped, and so
 * are Immune Cell Type unlocks the greedy strategy would not place in any
 * unlocked Slot yet (B Cell before the 4th Slot, Dendritic Cell while the 4th
 * Slot goes to B Cell).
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
      .filter((id) => isAdaptationAvailable(config, current, id))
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
