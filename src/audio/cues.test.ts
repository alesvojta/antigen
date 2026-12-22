import { describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { advanceRun, createRun, noAdaptations } from '../sim';
import { audioCues, takeAudioSnapshot, type AudioSnapshot } from './cues';

const runA = {};
const runB = {};

const snapshot = (overrides: Partial<AudioSnapshot> = {}): AudioSnapshot => ({
  run: runA,
  pathogensDestroyed: 0,
  mutationWave: null,
  bossWave: null,
  bossDefeats: 0,
  collapsed: false,
  immuneCells: [null, null, null],
  runUpgradeLevels: [0, 0, 0],
  pathogensOnBattlefield: 0,
  bossOnBattlefield: false,
  ...overrides,
});

const cell = (overrides: Partial<NonNullable<AudioSnapshot['immuneCells'][number]>> = {}) => ({
  id: 1,
  kind: 'macrophage',
  level: 1,
  milestones: 0,
  ...overrides,
});

describe('audioCues', () => {
  it('stays silent on the first snapshot and when nothing changed', () => {
    expect(audioCues(null, snapshot())).toEqual([]);
    expect(audioCues(snapshot(), snapshot())).toEqual([]);
  });

  it('stays silent when a new Run replaces the old one', () => {
    const previous = snapshot({ pathogensDestroyed: 40, immuneCells: [cell(), null, null] });
    expect(audioCues(previous, snapshot({ run: runB }))).toEqual([]);
  });

  it('cues destroyed Pathogens once per frame, however many fell', () => {
    expect(audioCues(snapshot(), snapshot({ pathogensDestroyed: 1 }))).toEqual(['pathogenDestroyed']);
    expect(audioCues(snapshot(), snapshot({ pathogensDestroyed: 12 }))).toEqual(['pathogenDestroyed']);
  });

  it('cues a placed Immune Cell, a Level, a milestone, a Differentiation and an Apoptosis', () => {
    const one = snapshot({ immuneCells: [cell(), null, null] });
    expect(audioCues(snapshot(), one)).toEqual(['immuneCellPlaced']);
    expect(audioCues(one, snapshot({ immuneCells: [cell({ level: 2 }), null, null] }))).toEqual(['levelPurchased']);
    expect(
      audioCues(
        snapshot({ immuneCells: [cell({ level: 9 }), null, null] }),
        snapshot({ immuneCells: [cell({ level: 10, milestones: 1 }), null, null] }),
      ),
    ).toEqual(['milestoneReached']);
    expect(audioCues(one, snapshot({ immuneCells: [cell({ kind: 'm1Macrophage' }), null, null] }))).toEqual([
      'differentiation',
    ]);
    expect(audioCues(one, snapshot())).toEqual(['apoptosis']);
  });

  it('treats a different Immune Cell in the same Slot as a new placement', () => {
    const before = snapshot({ immuneCells: [cell({ id: 1 }), null, null] });
    expect(audioCues(before, snapshot({ immuneCells: [cell({ id: 2 }), null, null] }))).toEqual(['immuneCellPlaced']);
  });

  it('cues a Run Upgrade purchase like a Level', () => {
    expect(audioCues(snapshot(), snapshot({ runUpgradeLevels: [0, 1, 0] }))).toEqual(['levelPurchased']);
  });

  it('cues each kind once per frame, in a stable order', () => {
    const next = snapshot({
      pathogensDestroyed: 3,
      immuneCells: [cell({ id: 1 }), cell({ id: 2 }), null],
      runUpgradeLevels: [1, 0, 0],
    });
    expect(audioCues(snapshot(), next)).toEqual(['pathogenDestroyed', 'immuneCellPlaced', 'levelPurchased']);
  });

  it('cues a Mutation, a Boss Wave (which swallows its Mutation) and a defeated boss', () => {
    expect(audioCues(snapshot(), snapshot({ mutationWave: 3 }))).toEqual(['mutation']);
    expect(audioCues(snapshot({ mutationWave: 3 }), snapshot({ mutationWave: 4 }))).toEqual(['mutation']);
    expect(audioCues(snapshot(), snapshot({ mutationWave: 10, bossWave: 10 }))).toEqual(['bossWave']);
    expect(audioCues(snapshot({ bossDefeats: 1 }), snapshot({ bossDefeats: 2, pathogensDestroyed: 1 }))).toEqual([
      'pathogenDestroyed',
      'bossDefeated',
    ]);
  });

  it('plays only the Collapse in the frame the Run collapses', () => {
    const next = snapshot({ collapsed: true, pathogensDestroyed: 2 });
    expect(audioCues(snapshot(), next)).toEqual(['collapse']);
    expect(audioCues(next, next)).toEqual([]);
  });
});

describe('takeAudioSnapshot', () => {
  it('reads the Run', () => {
    const run = createRun(config, 7, noAdaptations);
    const taken = takeAudioSnapshot(run);
    expect(taken.run).toBe(run);
    expect(taken.pathogensDestroyed).toBe(0);
    expect(taken.mutationWave).toBeNull();
    expect(taken.bossWave).toBeNull();
    expect(taken.bossDefeats).toBe(0);
    expect(taken.collapsed).toBe(false);
    expect(taken.immuneCells).toHaveLength(run.slots.length);
    expect(taken.runUpgradeLevels).toEqual(Object.values(run.runUpgrades).map((upgrade) => upgrade.level));
  });

  it('copies values, so a Run advanced in place still differs from its earlier snapshot', () => {
    const run = createRun(config, 7, noAdaptations);
    const before = takeAudioSnapshot(run);
    while (run.pathogensDestroyed === 0) advanceRun(run, 1);
    expect(before.pathogensDestroyed).toBe(0);
    expect(takeAudioSnapshot(run).pathogensDestroyed).toBeGreaterThan(0);
  });

  it('counts milestones per Immune Cell from the config interval', () => {
    const run = createRun(config, 7, noAdaptations);
    const interval = config.immuneCellLevels.milestoneInterval;
    const slots = run.slots.map((slot, index) =>
      index === 0
        ? { ...slot, immuneCell: { id: 5, immuneCellTypeId: 'macrophage', differentiatedTypeId: null, level: interval * 2 + 1 } }
        : slot,
    );
    const taken = takeAudioSnapshot({ ...run, slots } as unknown as typeof run);
    expect(taken.immuneCells[0]).toEqual({ id: 5, kind: 'macrophage', level: interval * 2 + 1, milestones: 2 });
  });

  it('counts the Pathogens on the battlefield and tells whether a boss is among them', () => {
    const run = createRun(config, 7, noAdaptations);
    expect(takeAudioSnapshot(run)).toMatchObject({ pathogensOnBattlefield: 0, bossOnBattlefield: false });
    const withPathogens = (pathogenTypeIds: string[]) =>
      takeAudioSnapshot({ ...run, pathogens: pathogenTypeIds.map((pathogenTypeId) => ({ pathogenTypeId })) } as unknown as typeof run);
    expect(withPathogens(['influenza', 'influenza'])).toMatchObject({ pathogensOnBattlefield: 2, bossOnBattlefield: false });
    expect(withPathogens(['influenza', 'schistosoma'])).toMatchObject({ pathogensOnBattlefield: 2, bossOnBattlefield: true });
  });
});
