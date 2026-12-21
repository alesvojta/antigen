import { describe, expect, it } from 'vitest';
import { newMetaProgress, noAdaptations, type MetaProgress } from '../sim';
import { BACKUP_KEY, SAVE_KEY, SaveStore, type KeyValueStorage } from './save';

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
};

describe('SaveStore', () => {
  it('starts fresh when nothing is saved', () => {
    const store = new SaveStore(memoryStorage());
    expect(store.load()).toEqual({ status: 'empty' });
    expect(store.data).toEqual({ progress: newMetaProgress(), language: null, immuneCellsCollapsed: false });
  });

  it('round-trips Memory, Adaptation levels, Best Wave and language through storage', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ progress: someProgress, language: 'cs' });

    const reloaded = new SaveStore(storage);
    expect(reloaded.load()).toEqual({ status: 'loaded' });
    expect(reloaded.data).toEqual({ progress: someProgress, language: 'cs', immuneCellsCollapsed: false });
  });

  it('writes JSON with a version number', () => {
    const storage = memoryStorage();
    new SaveStore(storage).update({ progress: someProgress });
    expect(JSON.parse(storage.entries.get(SAVE_KEY)!)).toMatchObject({ version: 1, memory: 42, bestWave: 9 });
  });

  it('keeps the other part when only progress or only language changes', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    store.update({ language: 'cs' });
    store.update({ progress: someProgress });
    store.load();
    expect(store.data).toEqual({ progress: someProgress, language: 'cs', immuneCellsCollapsed: false });
  });

  it('round-trips whether the Immune Cells section is collapsed, expanded by default', () => {
    const storage = memoryStorage();
    const store = new SaveStore(storage);
    expect(store.data.immuneCellsCollapsed).toBe(false);
    store.update({ immuneCellsCollapsed: true });
    store.update({ language: 'cs' });

    const reloaded = new SaveStore(storage);
    reloaded.load();
    expect(reloaded.data.immuneCellsCollapsed).toBe(true);
  });

  it('loads a save from before the collapse preference as expanded, and ignores an unreadable preference', () => {
    const before = JSON.stringify({ version: 1, memory: 3, adaptations: {}, bestWave: 5, language: 'cs' });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: before }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data).toMatchObject({ language: 'cs', immuneCellsCollapsed: false });

    const odd = JSON.stringify({ version: 1, memory: 3, adaptations: {}, bestWave: 5, language: null, immuneCellsCollapsed: 'yes' });
    const oddStore = new SaveStore(memoryStorage({ [SAVE_KEY]: odd }));
    expect(oddStore.load()).toEqual({ status: 'loaded' });
    expect(oddStore.data).toMatchObject({ progress: { memory: 3, bestWave: 5 }, immuneCellsCollapsed: false });
  });

  describe('a corrupt or unknown save', () => {
    const corruptSaves: [string, string][] = [
      ['invalid JSON', '{"version": 1, "memory": '],
      ['not an object', '"hello"'],
      ['no version', JSON.stringify({ memory: 1 })],
      ['a newer version', JSON.stringify({ version: 999, memory: 1, adaptations: {}, bestWave: 0, language: null })],
      ['negative Memory', JSON.stringify({ version: 1, memory: -5, adaptations: {}, bestWave: 0, language: null })],
      ['a fractional Adaptation level', JSON.stringify({ version: 1, memory: 0, adaptations: { resilience: 1.5 }, bestWave: 0, language: null })],
      ['an unknown language', JSON.stringify({ version: 1, memory: 0, adaptations: {}, bestWave: 0, language: 'xx' })],
    ];

    it.each(corruptSaves)('with %s starts fresh, backs the save up and leaves it in place until the next write', (_, raw) => {
      const storage = memoryStorage({ [SAVE_KEY]: raw });
      const store = new SaveStore(storage);
      expect(store.load()).toEqual({ status: 'corrupt' });
      expect(store.data).toEqual({ progress: newMetaProgress(), language: null, immuneCellsCollapsed: false });
      expect(storage.entries.get(BACKUP_KEY)).toBe(raw);
      expect(storage.entries.get(SAVE_KEY)).toBe(raw);

      store.update({ language: 'en' });
      expect(storage.entries.get(BACKUP_KEY)).toBe(raw);
    });
  });

  it('defaults Adaptations missing from the save to level 0 and drops unknown ones', () => {
    const raw = JSON.stringify({ version: 1, memory: 3, adaptations: { resilience: 2, removedAdaptation: 4 }, bestWave: 5, language: null });
    const store = new SaveStore(memoryStorage({ [SAVE_KEY]: raw }));
    expect(store.load()).toEqual({ status: 'loaded' });
    expect(store.data.progress).toEqual({ memory: 3, adaptations: { ...noAdaptations, resilience: 2 }, bestWave: 5 });
  });

  it('loads a save from before Immune Cells with Macrophage and Lymph Vessel at 0, and keeps them once bought', () => {
    const storage = memoryStorage({
      [SAVE_KEY]: JSON.stringify({ version: 1, memory: 12, adaptations: { resilience: 1 }, bestWave: 8, language: null }),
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
      language: null,
    });

    it('upgrades an older save step by step to the current version', () => {
      const storage = memoryStorage({ [SAVE_KEY]: v0 });
      const store = new SaveStore(storage, { version: 1, migrations: { 0: migrateV0toV1 } });
      expect(store.load()).toEqual({ status: 'migrated' });
      expect(store.data.progress).toEqual({ memory: 7, adaptations: { ...noAdaptations, resilience: 1 }, bestWave: 4 });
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

    it('treats a save with no migration path as corrupt', () => {
      const storage = memoryStorage({ [SAVE_KEY]: v0 });
      const store = new SaveStore(storage, { version: 1, migrations: {} });
      expect(store.load()).toEqual({ status: 'corrupt' });
      expect(storage.entries.get(BACKUP_KEY)).toBe(v0);
    });
  });
});
