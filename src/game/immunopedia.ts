import type { AbilityId, GameConfig, ImmuneCellTypeId, PathogenTypeId } from '../data/config';
import { entryIds, factIds, type EntryId, type FactId } from '../data/immunopedia';
import { unlockedImmuneCellType, wavePathogenTypes, type AdaptationLevels, type Run } from '../sim';

/**
 * Immunopedia progress (docs/design/immunopedia.md): which Entries the player
 * has discovered, and which of them they have not opened yet. Kept beside
 * MetaProgress in the Save, as it does not change the game. Both lists are in
 * Immunopedia order (`entryIds`); `unread` is a subset of `discovered`.
 */
export interface ImmunopediaProgress {
  readonly discovered: readonly EntryId[];
  readonly unread: readonly EntryId[];
}

export function newImmunopediaProgress(): ImmunopediaProgress {
  return { discovered: [], unread: [] };
}

const immuneCellTypeEntry = {
  macrophage: 'macrophage',
  neutrophil: 'neutrophil',
  bCell: 'bCell',
  dendriticCell: 'dendriticCell',
} as const satisfies Record<ImmuneCellTypeId, EntryId>;

const differentiationEntry = {
  macrophage: 'macrophageDifferentiation',
  neutrophil: 'neutrophilDifferentiation',
  bCell: 'bCellDifferentiation',
  dendriticCell: 'dendriticCellDifferentiation',
} as const satisfies Record<ImmuneCellTypeId, EntryId>;

/** Candida Spores belong to Candida's Entry. */
const pathogenTypeEntry = {
  streptococcus: 'streptococcus',
  influenza: 'influenza',
  candida: 'candida',
  candidaSpore: 'candida',
  schistosoma: 'schistosoma',
} as const satisfies Record<PathogenTypeId, EntryId>;

const abilityEntry = {
  fever: 'fever',
  inflammation: 'inflammation',
  vaccination: 'vaccination',
} as const satisfies Record<AbilityId, EntryId>;

/** Entries in Immunopedia order, each once. */
const inEntryOrder = (ids: Iterable<EntryId>): EntryId[] => {
  const set = new Set(ids);
  return entryIds.filter((id) => set.has(id));
};

/**
 * The Entries a Run reveals so far (docs/design/immunopedia.md: Odemykání při
 * prvním setkání), from what the Run published (`Run.encounters`): the Lymph
 * Node from its start, placed Immune Cell Types, their Differentiations,
 * Pathogen Types that appeared, a Mutation that changed something, cast
 * Abilities, Apoptosis, and Immunological Memory at Run End.
 */
export function entriesEncountered(run: Run): EntryId[] {
  const { encounters } = run;
  const ids: EntryId[] = ['lymphNode'];
  for (const id of encounters.placedImmuneCellTypes) ids.push(immuneCellTypeEntry[id]);
  for (const id of encounters.differentiatedImmuneCellTypes) ids.push(differentiationEntry[id]);
  for (const id of encounters.destroyedPathogenTypes) ids.push(pathogenTypeEntry[id]);
  for (const id of encounters.castAbilities) ids.push(abilityEntry[id]);
  if (encounters.resistanceChanged) ids.push('resistanceMutation');
  if (encounters.apoptosis) ids.push('apoptosis');
  if (run.runEnd) ids.push('immunologicalMemory');
  return inEntryOrder(ids);
}

export interface Discovery {
  readonly progress: ImmunopediaProgress;
  /** Entries discovered just now, in Immunopedia order; empty when nothing was new. */
  readonly newEntries: readonly EntryId[];
}

/** Adds Entries as discovered and unread. Nothing new: the same progress object. */
export function discoverEntries(progress: ImmunopediaProgress, ids: readonly EntryId[]): Discovery {
  const newEntries = inEntryOrder(ids.filter((id) => !progress.discovered.includes(id)));
  if (newEntries.length === 0) return { progress, newEntries };
  return {
    progress: {
      discovered: inEntryOrder([...progress.discovered, ...newEntries]),
      unread: inEntryOrder([...progress.unread, ...newEntries]),
    },
    newEntries,
  };
}

/** Marks an Entry as read. Not unread: the same progress object. */
export function markEntryRead(progress: ImmunopediaProgress, id: EntryId): ImmunopediaProgress {
  if (!progress.unread.includes(id)) return progress;
  return { ...progress, unread: progress.unread.filter((unread) => unread !== id) };
}

/** The part of the meta progression an older Save holds that tells what the player has met. */
export interface PastProgress {
  readonly adaptations: AdaptationLevels;
  readonly bestWave: number;
  readonly runsCompleted: number;
  readonly bossesDefeated: number;
}

/**
 * Entries a player from before the Immunopedia has surely met (save version
 * 4 → 5): the Lymph Node, unlocked Immune Cell Types, the Pathogen Types of
 * every Wave up to the Best Wave (the boss only once one was defeated: its
 * Entry unlocks on destruction), and Immunological Memory after a Run End.
 */
export function entriesFromPastProgress(config: GameConfig, past: PastProgress): EntryId[] {
  const ids: EntryId[] = ['lymphNode'];
  for (const [adaptationId, level] of Object.entries(past.adaptations)) {
    const immuneCellTypeId = level > 0 ? unlockedImmuneCellType(adaptationId as keyof AdaptationLevels) : undefined;
    if (immuneCellTypeId) ids.push(immuneCellTypeEntry[immuneCellTypeId]);
  }
  const pathogenEntries = new Set<EntryId>();
  const allPathogenEntries = new Set(
    (Object.keys(pathogenTypeEntry) as (keyof typeof pathogenTypeEntry)[])
      .filter((id) => !config.pathogenTypes[id].boss)
      .map((id) => pathogenTypeEntry[id]),
  ).size;
  // Stops once every non-boss Pathogen Type was met, so a huge Best Wave costs nothing.
  for (let wave = 1; wave <= past.bestWave && pathogenEntries.size < allPathogenEntries; wave++) {
    for (const id of wavePathogenTypes(config, wave)) {
      if (!config.pathogenTypes[id].boss) pathogenEntries.add(pathogenTypeEntry[id]);
    }
  }
  ids.push(...pathogenEntries);
  if (past.bossesDefeated > 0) ids.push('schistosoma');
  if (past.runsCompleted > 0) ids.push('immunologicalMemory');
  return inEntryOrder(ids);
}

/**
 * The Fact a Run End shows (docs/design/immunopedia.md: Facts): the n-th Run
 * End shows the n-th Fact, starting over once all were shown.
 */
export function factOfRunEnd(runsCompleted: number): FactId {
  const index = (((runsCompleted - 1) % factIds.length) + factIds.length) % factIds.length;
  return factIds[index]!;
}
