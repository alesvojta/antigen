import { describe, expect, it } from 'vitest';
import { newMetaProgress, noAdaptations, type MetaProgress } from '../sim';
import { BACKUP_KEY, SAVE_KEY, SaveStore, parseImport, type KeyValueStorage } from './save';

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { entries: Map<string, string> } {
  const entries = new Map(Object.entries(initial));
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
  };
}

const someProgress: MetaProgress = {
  memory: 42,
  adaptations: { ...noAdaptations, resilience: 2, acceleration: 1 },
  bestWave: 9,
  runsCompleted: 7,
  bossesDefeated: 4,
  bestMemoryPerMinute: 12.5,
};

/** Default panel layout: Run Upgrades expanded, Immune Cells collapsed. */
const defaultCollapsed = { runUpgrades: false, immuneCells: true };

/** Default floating windows, both expanded and 12 px in from their corner: the damage overview bottom left, the Pathogen legend top left. */
const defaultWindows = {
  damage: { corner: 'bottomLeft', offsetX: 12, offsetY: 12, collapsed: false, visible: true },
  pathogenLegend: { corner: 'topLeft', offsetX: 12, offsetY: 12, collapsed: false, visible: true },
};

/** Default audio: sound on at half volume. */
const defaultAudio = { muted: false, volume: 0.5 };

/** No Entry discovered yet. */
const noEntries = { discovered: [], unread: [] };

describe('SaveStore', () => {
  it('starts fresh when nothing is saved', () => {
    const store = new SaveStore(memoryStorage());
    expect(store.load()).toEqual({ status: 'empty' });
    expect(store.data).toEqual({ progress: newMetaProgress(), language: null, collapsedPanelSections: defaultCollapsed, floatingWindows: defaultWindows, audio: defaultAudio, numberNotation: 'suffix', lastSeenAt: null, immunopedia: noEntries, nudgesDone: [] });
  });

  it('round-trips Memory, Adaptation levels, Best Wave, Runs completed, bosses defeated and language through storage', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ progress: someProgress, language: 'cs' });

    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data).toEqual({ progress: someProgress, language: 'cs', collapsedPanelSections: defaultCollapsed, floatingWindows: defaultWindows, audio: defaultAudio, numberNotation: 'suffix', lastSeenAt: null, immunopedia: noEntries, nudgesDone: [] });
  });

  it('writes JSON with a version number', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ progress: someProgress });
    expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 6, memory: 42, bestWave: 9, runsCompleted: 7, bossesDefeated: 4 });
  });

  it('keeps the other part when only progress or only language changes', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.update({ language: 'cs' });
    store.update({ progress: someProgress });
    store.load();
    expect(store.data).toEqual({ progress: someProgress, language: 'cs', collapsedPanelSections: defaultCollapsed, floatingWindows: defaultWindows, audio: defaultAudio, numberNotation: 'suffix', lastSeenAt: null, immunopedia: noEntries, nudgesDone: [] });
  });

  it('starts with Run Upgrades expanded and Immune Cells collapsed', () => {
    expect(new SaveStore(memoryStorage()).data.collapsedPanelSections).toEqual({ runUpgrades: false, immuneCells: true });
  });

  it('loads a save with the removed Resistance and damage section, keeping the other sections and dropping it', () => {
    const before = JSON.stringify({
      version: 6, bestMemoryPerMinute: 0,
      runsCompleted: 3,
      bossesDefeated: 0,
      memory: 3,
      adaptations: {},
      bestWave: 5,
      language: null,
      collapsedPanelSections: { runUpgrades: true, immuneCells: false, resistanceAndDamage: false },
    });
    const storage = memoryStorage({ [SAVE_KEY]: before });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.collapsedPanelSections).toEqual({ runUpgrades: true, immuneCells: false });

    store.update({ language: 'en' });
    expect(JSON.parse(storage.entries.get(SAVE_KEY)!).collapsedPanelSections).toEqual({ runUpgrades: true, immuneCells: false });
  });

  it('starts with the damage overview expanded bottom left and the Pathogen legend expanded top left', () => {
    expect(new SaveStore(memoryStorage()).data.floatingWindows).toEqual(defaultWindows);
  });

  it('loads a save from before floating windows with the default windows and the rest kept', () => {
    const before = JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 3, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: 'cs' });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: before }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data).toMatchObject({ progress: { memory: 3, runsCompleted: 3 }, language: 'cs', floatingWindows: defaultWindows, audio: defaultAudio, lastSeenAt: null });
  });

  it('round-trips where each floating window is and whether it is collapsed and shown', () => {
    const storage = memoryStorage();
    const moved = {
      damage: { corner: 'topRight', offsetX: 40.5, offsetY: 0, collapsed: true, visible: false },
      pathogenLegend: { corner: 'bottomRight', offsetX: 3, offsetY: 7, collapsed: true, visible: true },
    } as const;
    new SaveStore(storage).update({ floatingWindows: moved });

    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data.floatingWindows).toEqual(moved);
  });

  it('falls back to the default for an unreadable floating window, keeping progress and the readable windows', () => {
    const withWindows = (floatingWindows: unknown) =>
      JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: null, floatingWindows });
    const unreadable: unknown[] = [
      [{ corner: 'topLeft', offsetX: 1, offsetY: 1, collapsed: false }],
      { damage: { corner: 'middle', offsetX: 1, offsetY: 1, collapsed: false } },
      { damage: { corner: 'topLeft', offsetX: -5, offsetY: 1, collapsed: false } },
      { damage: { corner: 'topLeft', offsetX: 1, offsetY: null, collapsed: false } },
      { damage: { corner: 'topLeft', offsetX: 1, offsetY: 1, collapsed: 'no' } },
      { damage: { corner: 'topLeft', offsetX: 1, offsetY: 1, collapsed: false, visible: 'no' } },
      { damage: 'bottomLeft' },
    ];
    for (const floatingWindows of unreadable) {
      const store = new SaveStore(memoryStorage({ [SAVE_KEY]: withWindows(floatingWindows) }));
      expect(store.load()).toEqual({ status: 'loaded' });
      expect(store.data).toMatchObject({ progress: { memory: 3, bestWave: 5 }, floatingWindows: defaultWindows, audio: defaultAudio, lastSeenAt: null });
    }

    const withUnknown = new SaveStore(
      memoryStorage({ [SAVE_KEY]: withWindows({ removedWindow: { corner: 'topLeft' }, damage: { corner: 'topLeft', offsetX: 3, offsetY: 4, collapsed: true } }) }),
    );
    withUnknown.load();
    expect(withUnknown.data.floatingWindows).toEqual({
      ...defaultWindows,
      damage: { corner: 'topLeft', offsetX: 3, offsetY: 4, collapsed: true, visible: true },
    });
  });

  it('loads a save from before the Pathogen legend with the default legend and the saved damage window', () => {
    const damage = { corner: 'topRight', offsetX: 5, offsetY: 6, collapsed: true };
    const before = JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null, floatingWindows: { damage } });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: before }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.floatingWindows).toEqual({ damage: { ...damage, visible: true }, pathogenLegend: defaultWindows.pathogenLegend });
  });

  it('starts with sound on at half volume', () => {
    expect(new SaveStore(memoryStorage()).data.audio).toEqual(defaultAudio);
  });

  it('round-trips the audio settings', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ audio: { muted: true, volume: 0.25 } });

    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data.audio).toEqual({ muted: true, volume: 0.25 });
  });

  it('falls back to the default for missing or unreadable audio settings, keeping progress and readable values', () => {
    const withAudio = (audio: unknown) =>
      JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: null, audio });
    for (const audio of [undefined, 'loud', [true], { muted: 'yes', volume: 2 }, { volume: -1 }, { volume: Number.NaN }]) {
      const store = new SaveStore(memoryStorage({ [SAVE_KEY]: withAudio(audio) }));
      expect(store.load()).toEqual({ status: 'loaded' });
      expect(store.data).toMatchObject({ progress: { memory: 3, bestWave: 5 }, audio: defaultAudio, lastSeenAt: null });
    }
    const partial = new SaveStore(memoryStorage({ [SAVE_KEY]: withAudio({ muted: true }) }));
    partial.load();
    expect(partial.data.audio).toEqual({ muted: true, volume: 0.5 });
  });

  it('starts with suffix number notation', () => {
    expect(new SaveStore(memoryStorage()).data.numberNotation).toBe('suffix');
  });

  it('round-trips the number notation', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ numberNotation: 'scientific' });

    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data.numberNotation).toBe('scientific');
  });

  it('falls back to suffix notation when the saved notation is missing or unreadable, keeping progress', () => {
    const withNotation = (numberNotation: unknown) =>
      JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: null, numberNotation });
    for (const numberNotation of [undefined, 'engineering', 1, null, ['scientific']]) {
      const store = new SaveStore(memoryStorage({ [SAVE_KEY]: withNotation(numberNotation) }));
      expect(store.load()).toEqual({ status: 'loaded' });
      expect(store.data).toMatchObject({ progress: { memory: 3, bestWave: 5 }, numberNotation: 'suffix' });
    }
  });

  it('round-trips which panel sections are collapsed', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.update({ collapsedPanelSections: { runUpgrades: true, immuneCells: false } });
    store.update({ language: 'cs' });

    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.collapsedPanelSections).toEqual({ runUpgrades: true, immuneCells: false });
  });

  it('ignores the old immuneCellsCollapsed preference, so its saved default does not keep Immune Cells expanded', () => {
    const old = JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: 'cs', immuneCellsCollapsed: false });
    const storage = memoryStorage({ [SAVE_KEY]: old });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data).toMatchObject({ language: 'cs', collapsedPanelSections: defaultCollapsed });

    store.update({ language: 'en' });
    expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).not.toHaveProperty('immuneCellsCollapsed');
  });

  it('falls back to the default for a missing or unreadable section preference instead of discarding progress', () => {
    const odd = JSON.stringify({
      version: 6, bestMemoryPerMinute: 0,
      runsCompleted: 0,
      bossesDefeated: 0,
      memory: 3,
      adaptations: {},
      bestWave: 5,
      language: null,
      collapsedPanelSections: { runUpgrades: 'yes', removedSection: true },
    });
    const oddStore = new SaveStore(memoryStorage({ [SAVE_KEY]: odd }));
    expect(oddStore.load()).toEqual({ status: 'loaded' });
    expect(oddStore.data).toMatchObject({ progress: { memory: 3, bestWave: 5 }, collapsedPanelSections: defaultCollapsed });

    const notRecord = JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 5, language: null, collapsedPanelSections: [true] });
    const notRecordStore = new SaveStore(memoryStorage({ [SAVE_KEY]: notRecord }));
    expect(notRecordStore.load()).toEqual({ status: 'loaded' });
    expect(notRecordStore.data.collapsedPanelSections).toEqual(defaultCollapsed);
  });

  it('round-trips when the game was last seen, and starts with none', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    expect(store.data.lastSeenAt).toBeNull();
    store.update({ lastSeenAt: 1_700_000_000_000 });

    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.lastSeenAt).toBe(1_700_000_000_000);
    expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 6, lastSeenAt: 1_700_000_000_000 });
  });

  it('round-trips the discovered and unread Entries', () => {
    const storage = memoryStorage();
    const immunopedia = { discovered: ['lymphNode', 'macrophage', 'fever'], unread: ['fever'] };
    new SaveStore(storage).update({ immunopedia } as never);
    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data.immunopedia).toEqual(immunopedia);
  });

  it('drops unknown Entries, and unread ones that were never discovered', () => {
    const raw = JSON.stringify({
      version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null,
      immunopedia: { discovered: ['fever', 'removedEntry', 'lymphNode', 'fever'], unread: ['fever', 'apoptosis', 'removedEntry'] },
    });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: raw }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.immunopedia).toEqual({ discovered: ['lymphNode', 'fever'], unread: ['fever'] });
  });

  it('rebuilds missing or unreadable Immunopedia progress from the progress, as read, instead of discarding progress', () => {
    const raw = JSON.stringify({
      version: 6, bestMemoryPerMinute: 0, runsCompleted: 1, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 1, language: null,
      immunopedia: { discovered: 'everything' },
    });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: raw }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress.memory).toBe(3);
    expect(store.data.immunopedia).toEqual({ discovered: ['lymphNode', 'streptococcus', 'immunologicalMemory'], unread: [] });
  });

  it('round-trips the Nudges done, and starts with none', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    expect(store.data.nudgesDone).toEqual([]);
    store.update({ nudgesDone: ['runUpgrades', 'levelUp'] });
    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.nudgesDone).toEqual(['runUpgrades', 'levelUp']);
  });

  it('drops unknown and repeated Nudges done, keeping Nudge order', () => {
    const raw = JSON.stringify({
      version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null,
      nudgesDone: ['ability', 'removedNudge', 7, 'runUpgrades', 'ability'],
    });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: raw }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.nudgesDone).toEqual(['runUpgrades', 'ability']);
  });

  it('rebuilds missing or unreadable Nudges done from the Runs completed instead of discarding progress', () => {
    const raw = (runsCompleted: number) =>
      JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted, bossesDefeated: 0, memory: 3, adaptations: {}, bestWave: 1, language: null, nudgesDone: 'all' });
    const veteran = new SaveStore(memoryStorage({ [SAVE_KEY]: raw(2) }));
    expect(veteran.load()).toEqual({ status: 'loaded' });
    expect(veteran.data.nudgesDone).toEqual(['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability']);
    const newcomer = new SaveStore(memoryStorage({ [SAVE_KEY]: raw(0) }));
    newcomer.load();
    expect(newcomer.data.nudgesDone).toEqual([]);
  });

  it('forgets an unreadable last seen time instead of discarding progress', () => {
    const odd = JSON.stringify({ version: 6, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 3, memory: 3, adaptations: {}, bestWave: 5, language: null, lastSeenAt: 'yesterday' });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: odd }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data).toMatchObject({ progress: { memory: 3, bestMemoryPerMinute: 3 }, lastSeenAt: null });
  });

  describe('a corrupt or unknown save', () => {
    const corruptSaves: [string, string][] = [
      ['invalid JSON', '{"version": 1, "memory": '],
      ['not an object', '"hello"'],
      ['no version', JSON.stringify({ memory: 1 })],
      ['a newer version', JSON.stringify({ version: 999, memory: 1, adaptations: {}, bestWave: 0, language: null })],
      ['negative Memory', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: -5, adaptations: {}, bestWave: 0, language: null })],
      ['a fractional Adaptation level', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: { resilience: 1.5 }, bestWave: 0, language: null })],
      ['a fractional Runs completed count', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 1.5, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null })],
      ['no bosses defeated count', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, memory: 0, adaptations: {}, bestWave: 0, language: null })],
      ['a negative bosses defeated count', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: -1, memory: 0, adaptations: {}, bestWave: 0, language: null })],
      ['no Runs completed count', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null })],
      ['a negative best Memory per minute', JSON.stringify({ version: 6, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: -1, memory: 0, adaptations: {}, bestWave: 0, language: null, lastSeenAt: null })],
      ['no best Memory per minute', JSON.stringify({ version: 6, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: null, lastSeenAt: null })],
      ['an unknown language', JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 0, adaptations: {}, bestWave: 0, language: 'xx' })],
    ];

    it.each(corruptSaves)('with %s starts fresh, backs the save up and leaves it in place until the next write', (_, raw) => {
      const storage = memoryStorage({ [SAVE_KEY]: raw });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'corrupt' });
      expect(store.data).toEqual({ progress: newMetaProgress(), language: null, collapsedPanelSections: defaultCollapsed, floatingWindows: defaultWindows, audio: defaultAudio, numberNotation: 'suffix', lastSeenAt: null, immunopedia: noEntries, nudgesDone: [] });
      expect(storage.entries.get(BACKUP_KEY)).toBe(raw);
      expect(storage.entries.get(SAVE_KEY)).toBe(raw);

      store.update({ language: 'en' });
      expect(storage.entries.get(BACKUP_KEY)).toBe(raw);
    });
  });

  it('defaults Adaptations missing from the save to level 0 and drops unknown ones', () => {
    const raw = JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 3, adaptations: { resilience: 2, removedAdaptation: 4 }, bestWave: 5, language: null });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: raw }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress).toEqual({ memory: 3, adaptations: { ...noAdaptations, resilience: 2 }, bestWave: 5, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 });
  });

  it('loads a save from before Immune Cells with Macrophage and Lymph Vessel at 0, and keeps them once bought', () => {
    const storage = memoryStorage({
      [SAVE_KEY]: JSON.stringify({ version: 6, bestMemoryPerMinute: 0, runsCompleted: 0, bossesDefeated: 0, memory: 12, adaptations: { resilience: 1 }, bestWave: 8, language: null }),
    });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress.adaptations).toMatchObject({ macrophage: 0, lymphVessel: 0, resilience: 1 });

    const bought: MetaProgress = { ...store.data.progress, adaptations: { ...store.data.progress.adaptations, macrophage: 1, lymphVessel: 2 } };
    store.update({ progress: bought });
    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.progress).toEqual(bought);
  });

  it('loads a save from before the Dendritic Cell with it locked, without a migration, and keeps it once bought', () => {
    const before = { version: 6, bestMemoryPerMinute: 0, runsCompleted: 11, bossesDefeated: 0, memory: 130, adaptations: { macrophage: 1, neutrophil: 1, bCell: 1 }, bestWave: 16, language: null };
    const storage = memoryStorage({ [SAVE_KEY]: JSON.stringify(before) });
    const store = new SaveStore(storage);
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress.adaptations).toMatchObject({ neutrophil: 1, dendriticCell: 0 });

    const bought: MetaProgress = { ...store.data.progress, memory: 10, adaptations: { ...store.data.progress.adaptations, dendriticCell: 1 } };
    store.update({ progress: bought });
    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.progress).toEqual(bought);
  });

  it('loads a save from before the Abilities with Fever, Inflammation and Vaccination locked, without a migration', () => {
    const before = { version: 6, bestMemoryPerMinute: 3, runsCompleted: 12, bossesDefeated: 2, memory: 150, adaptations: { macrophage: 1, neutrophil: 1, acceleration: 1 }, bestWave: 18, language: null, lastSeenAt: null };
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: JSON.stringify(before) }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress.adaptations).toMatchObject({ neutrophil: 1, acceleration: 1, fever: 0, inflammation: 0, vaccination: 0 });
  });

  it('survives storage that throws (e.g. disabled localStorage) by playing without saving', () => {
    const broken: KeyValueStorage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    const store = new SaveStore(broken);
    expect(store.load()).toEqual({ status: 'unavailable' });
    expect(store.update({ progress: someProgress })).toBe(false);
    expect(store.data.progress).toEqual(someProgress);
  });

  describe('migrations', () => {
    // A made-up version 0 format, to prove the chain: Memory was called "points", levels were an array of pairs.
    const v0 = JSON.stringify({ version: 0, points: 7, levels: [['resilience', 1]], best: 4 });
    const migrateV0toV1 = (save: Record<string, unknown>) => ({
      version: 1,
      memory: save['points'],
      adaptations: Object.fromEntries(save['levels'] as [string, number][]),
      bestWave: save['best'],
      runsCompleted: 0,
      bossesDefeated: 0,
      bestMemoryPerMinute: 0,
      language: null,
    });

    it('upgrades an older save step by step to the current version', () => {
      const storage = memoryStorage({ [SAVE_KEY]: v0 });
      const store = new SaveStore(storage, { version: 1, migrations: { 0: migrateV0toV1 } });
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data.progress).toEqual({ memory: 7, adaptations: { ...noAdaptations, resilience: 1 }, bestWave: 4, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 });
    });

    it('applies every step in order', () => {
      const v1toV2 = (save: Record<string, unknown>) => ({ ...save, version: 2, memory: (save['memory'] as number) * 10 });
      const v2toV3 = (save: Record<string, unknown>) => ({ ...save, version: 3, memory: (save['memory'] as number) + 1 });
      const store = new SaveStore(memoryStorage({ [SAVE_KEY]: v0 }), {
        version: 3,
        migrations: { 0: migrateV0toV1, 1: v1toV2, 2: v2toV3 },
      });
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data.progress.memory).toBe(71);
    });

    it('upgrades a real version 1 save (before the Run counter) with 0 Runs completed', () => {
      const v1 = JSON.stringify({
        version: 1,
        memory: 12,
        adaptations: { resilience: 1 },
        bestWave: 8,
        language: 'cs',
        collapsedPanelSections: { runUpgrades: true, immuneCells: false },
      });
      const storage = memoryStorage({ [SAVE_KEY]: v1 });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data).toEqual({
        progress: { memory: 12, adaptations: { ...noAdaptations, resilience: 1 }, bestWave: 8, runsCompleted: 0, bossesDefeated: 0, bestMemoryPerMinute: 0 },
        language: 'cs',
        collapsedPanelSections: { runUpgrades: true, immuneCells: false },
        floatingWindows: defaultWindows,
        audio: defaultAudio,
        numberNotation: 'suffix',
        lastSeenAt: null,
        immunopedia: expect.anything(),
        nudgesDone: [],
      });

      store.update({ progress: { ...store.data.progress, runsCompleted: 1 } });
      expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 6, runsCompleted: 1 });
    });

    it('upgrades a real version 2 save (before the boss counter) with 0 bosses defeated', () => {
      const v2 = JSON.stringify({ version: 2, runsCompleted: 5, memory: 30, adaptations: { resilience: 2 }, bestWave: 12, language: null });
      const storage = memoryStorage({ [SAVE_KEY]: v2 });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data.progress).toEqual({ memory: 30, adaptations: { ...noAdaptations, resilience: 2 }, bestWave: 12, runsCompleted: 5, bossesDefeated: 0, bestMemoryPerMinute: 0 });

      store.update({ progress: { ...store.data.progress, bossesDefeated: 1 } });
      expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 6, bossesDefeated: 1 });
    });

    it('upgrades a real version 3 save (before Offline Gain) with no best Memory per minute and no last seen time', () => {
      const v3 = JSON.stringify({ version: 3, runsCompleted: 5, bossesDefeated: 1, memory: 30, adaptations: {}, bestWave: 12, language: null });
      const storage = memoryStorage({ [SAVE_KEY]: v3 });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data.progress.bestMemoryPerMinute).toBe(0);
      expect(store.data.lastSeenAt).toBeNull();

      store.update({ lastSeenAt: 5 });
      expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 6, bestMemoryPerMinute: 0, lastSeenAt: 5 });
    });

    it('upgrades a real version 4 save (before the Immunopedia) with the Entries its progress has met, all read', () => {
      const v4 = JSON.stringify({
        version: 4,
        memory: 30,
        adaptations: { macrophage: 1, neutrophil: 1, resilience: 2 },
        bestWave: 2,
        runsCompleted: 5,
        bossesDefeated: 0,
        bestMemoryPerMinute: 3,
        language: null,
        lastSeenAt: 7,
      });
      const storage = memoryStorage({ [SAVE_KEY]: v4 });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'migrated' });
      // Waves 1–2 have only Streptococcus with the current Wave composition (themed Waves start later).
      expect(store.data.immunopedia).toEqual({
        discovered: ['lymphNode', 'macrophage', 'neutrophil', 'streptococcus', 'immunologicalMemory'],
        unread: [],
      });
      expect(store.data.progress.memory).toBe(30);
      expect(store.data.lastSeenAt).toBe(7);

      store.update({});
      expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({
        version: 6,
        immunopedia: { discovered: ['lymphNode', 'macrophage', 'neutrophil', 'streptococcus', 'immunologicalMemory'], unread: [] },
      });
    });

    it('upgrades a real version 5 save (before Nudges): all done after a finished Run, none before', () => {
      const v5 = (runsCompleted: number) =>
        JSON.stringify({ version: 5, memory: 30, adaptations: { macrophage: 1 }, bestWave: 4, runsCompleted, bossesDefeated: 0, bestMemoryPerMinute: 3, language: null, lastSeenAt: 7, immunopedia: { discovered: ['lymphNode'], unread: [] } });
      const storage = memoryStorage({ [SAVE_KEY]: v5(1) });
      const veteran = new SaveStore(storage);
      expect(veteran.load()).toEqual({ status: 'migrated' });
      expect(veteran.data.nudgesDone).toEqual(['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability']);
      expect(veteran.data.immunopedia).toEqual({ discovered: ['lymphNode'], unread: [] });

      veteran.update({});
      expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({
        version: 6,
        nudgesDone: ['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability'],
      });

      const newcomer = new SaveStore(memoryStorage({ [SAVE_KEY]: v5(0) }));
      expect(newcomer.load()).toEqual({ status: 'migrated' });
      expect(newcomer.data.nudgesDone).toEqual([]);
    });

    it('treats a save with no migration path as corrupt', () => {
      const storage = memoryStorage({ [SAVE_KEY]: v0 });
      const store = new SaveStore(storage, { version: 1, migrations: {} });
      expect(store.load()).toEqual({ status: 'corrupt' });
      expect(storage.entries.get(BACKUP_KEY)).toBe(v0);
    });
  });
});

describe('save export and import', () => {
  it('round-trips the whole save through an export string', () => {
    const store = new SaveStore(memoryStorage());
    store.update({ progress: someProgress, language: 'cs', audio: { muted: true, volume: 0.2 }, numberNotation: 'scientific', lastSeenAt: 1000, nudgesDone: ['placeImmuneCell'] });

    expect(parseImport(store.exportSave())).toEqual({ ok: true, data: store.data });
  });

  it('reads an export pasted with surrounding whitespace and line breaks', () => {
    const store = new SaveStore(memoryStorage());
    store.update({ progress: someProgress });
    const exported = store.exportSave();
    const pasted = `  \n${exported.slice(0, 10)}\r\n${exported.slice(10, 30)}\n${exported.slice(30)}\n\t `;

    expect(parseImport(pasted)).toEqual({ ok: true, data: store.data });
  });

  it.each([
    ['empty text', ''],
    ['not base64', 'this is not a save!'],
    ['base64 of bytes that are not UTF-8', btoa('\xff\xfe\xfd')],
    ['base64 of text that is not JSON', btoa('hello')],
    ['base64 of JSON without a version', btoa(JSON.stringify({ memory: 5 }))],
    ['base64 of JSON with the wrong shape', btoa(JSON.stringify({ version: 6, memory: 'lots' }))],
    ['base64 of a JSON array', btoa('[1, 2]')],
  ])('rejects %s as invalid', (_, text) => {
    expect(parseImport(text)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('tells a save from a newer build of the game apart', () => {
    const newer = btoa(JSON.stringify({ version: 7, memory: 5, adaptations: {}, bestWave: 1, runsCompleted: 1, bossesDefeated: 0, bestMemoryPerMinute: 0 }));
    expect(parseImport(newer)).toEqual({ ok: false, reason: 'newerVersion' });
  });

  it('upgrades an export from an older version through the migrations', () => {
    const v3 = btoa(JSON.stringify({ version: 3, runsCompleted: 5, bossesDefeated: 1, memory: 30, adaptations: {}, bestWave: 12, language: null }));
    const result = parseImport(v3);
    expect(result.ok && result.data.progress).toEqual({ memory: 30, adaptations: noAdaptations, bestWave: 12, runsCompleted: 5, bossesDefeated: 1, bestMemoryPerMinute: 0 });
  });

  it('importing writes the imported save with last seen set to now, so an old export grants no Offline Gain', () => {
    const exporter = new SaveStore(memoryStorage());
    exporter.update({ progress: someProgress, language: 'cs', lastSeenAt: 1000 });
    const imported = parseImport(exporter.exportSave());
    if (!imported.ok) throw new Error('export should import');

    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.update({ progress: { ...someProgress, memory: 999_999 } });
    expect(store.importSave(imported.data, 50_000)).toBe(true);

    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data).toEqual({ ...exporter.data, lastSeenAt: 50_000 });
  });

  it('a write after importing (e.g. the last seen time on page unload) keeps the imported save', () => {
    const exporter = new SaveStore(memoryStorage());
    exporter.update({ progress: someProgress });
    const imported = parseImport(exporter.exportSave());
    if (!imported.ok) throw new Error('export should import');

    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.update({ progress: { ...someProgress, memory: 999_999 } });
    store.importSave(imported.data, 50_000);
    store.update({ lastSeenAt: 60_000 });

    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.progress).toEqual(someProgress);
  });
});
