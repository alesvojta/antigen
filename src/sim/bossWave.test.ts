import { describe, expect, it } from 'vitest';
import { config as realConfig, type GameConfig, type ImmuneCellStatsConfig } from '../data/config';
import { noAdaptations } from './metaProgress';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { pinBoss } from '../test/pinnedBoss';
import { advanceRun, createRun, newPathogenTypes, placeImmuneCell, contract, wavePathogenTypes, type Run } from './run';

/** Design numbers of the boss (M2d-1), independent of balancing. */
// Slot Site bonuses off, so the numbers do not depend on the random Slot Site layout.
const config = pinBoss(withoutSlotSiteBonuses(realConfig));

/** Macrophage, Neutrophil and B Cell unlocked, 4 Slots. */
const unlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, lymphVessel: 3 };

/**
 * Short Waves (10 s) with a Boss Wave every 2nd Wave (HP × 2 per Wave), a
 * passive Lymph Node that never Collapses, every Slot at its centre, free
 * Immune Cells and no regular spawns (unless `pathogenTypes` brings a light one).
 */
function arena(overrides: Partial<GameConfig> = {}, waves: Partial<GameConfig['waves']> = {}): GameConfig {
  return {
    ...config,
    startingAtp: 1000,
    slots: { ...config.slots, ringRadius: 0 },
    lymphNode: { ...config.lymphNode, range: 0, maxHp: 1e9 },
    pathogenTypes: {
      ...config.pathogenTypes,
      streptococcus: { ...config.pathogenTypes.streptococcus, spawnWeight: 1e12 },
    },
    waves: { ...config.waves, durationSeconds: 10, spawnIntervalSeconds: 1, spawnRateGrowth: 1, hpGrowth: 2, firstThemedWave: 1000, ...waves },
    bossWave: { ...config.bossWave, interval: 2 },
    ...overrides,
  };
}

/** Free Immune Cell Types reaching the whole battlefield, the given stats replacing the real ones. */
function withImmuneCells(cfg: GameConfig, stats: {
  macrophage?: Partial<ImmuneCellStatsConfig>;
  neutrophil?: Partial<ImmuneCellStatsConfig>;
  bCell?: Partial<ImmuneCellStatsConfig>;
}): GameConfig {
  const types = cfg.immuneCellTypes;
  return {
    ...cfg,
    immuneCellTypes: {
      ...types,
      macrophage: { ...types.macrophage, placementCost: 0, range: 1000, ...stats.macrophage },
      neutrophil: { ...types.neutrophil, placementCost: 0, range: 1000, ...stats.neutrophil },
      bCell: { ...types.bCell, placementCost: 0, range: 1000, projectileSpeed: 1e6, ...stats.bCell },
    },
  };
}

const bosses = (run: Run) => run.pathogens.filter((p) => p.pathogenTypeId === 'schistosoma');

/** One 100-damage strike, then nothing for a long time. */
const oneStrike: Partial<ImmuneCellStatsConfig> = { damage: 100, attacksPerSecond: 0.001, engulfThreshold: 0 };

describe('Boss Wave', () => {
  it('starts every Boss Wave with one boss on the battlefield edge, with HP scaled to its Wave', () => {
    const run = createRun(arena(), 1);
    advanceRun(run, 9.9);
    expect(bosses(run)).toHaveLength(0); // Wave 1
    advanceRun(run, 0.2);
    expect(run.wave).toBe(2);
    expect(bosses(run)).toHaveLength(1);
    const [boss] = bosses(run);
    expect(boss).toMatchObject({ hp: 160, maxHp: 160, wave: 2 }); // 80 × 2
    expect(Math.hypot(boss!.x, boss!.y)).toBeCloseTo(config.battlefield.radius - 14 * 0.1, 0);
    advanceRun(run, 10);
    expect(run.wave).toBe(3);
    expect(bosses(run)).toHaveLength(1); // no new boss in Wave 3, and the old one stays
    advanceRun(run, 10);
    expect(bosses(run)).toHaveLength(2); // Wave 4
    expect(bosses(run)[1]).toMatchObject({ maxHp: 80 * 2 ** 3, wave: 4 });
  });

  it('spawns the regular Pathogens of a Boss Wave at its spawn rate factor (0.6)', () => {
    const still = { ...config.pathogenTypes.streptococcus, speed: 0 };
    const run = createRun(arena({ pathogenTypes: { ...config.pathogenTypes, streptococcus: still } }), 1);
    const regular = () => run.pathogens.filter((p) => p.pathogenTypeId === 'streptococcus').length;
    advanceRun(run, 9.95);
    expect(regular()).toBe(10); // Wave 1: one per second, the first at once
    advanceRun(run, 10);
    expect(regular() - 10).toBe(6); // Wave 2: one every 1 / 0.6 s
  });
});

describe('Pathogen Types of a Boss Wave (legend)', () => {
  it('lists the boss first in a Boss Wave', () => {
    expect(wavePathogenTypes(config, 9)).toEqual(['influenza', 'streptococcus']);
    expect(wavePathogenTypes(config, 10)).toEqual(['schistosoma', 'streptococcus']);
    expect(wavePathogenTypes(config, 20)).toEqual(['schistosoma', 'candida', 'candidaSpore', 'streptococcus']);
  });

  it('names the boss as new only in the first Boss Wave', () => {
    expect(newPathogenTypes(config, 10)).toEqual(['schistosoma']);
    expect(newPathogenTypes(config, 20)).toEqual([]);
    expect(newPathogenTypes(config, 30)).toEqual([]);
    expect(newPathogenTypes({ ...config, bossWave: { ...config.bossWave, interval: 15 } }, 15)).toEqual(['schistosoma']);
  });
});

describe('Schistosoma', () => {
  /** The arena with the given boss numbers changed. */
  const withBoss = (cfg: GameConfig, boss: Partial<NonNullable<GameConfig['pathogenTypes']['schistosoma']['boss']>>, speed = 14): GameConfig => {
    const { schistosoma } = cfg.pathogenTypes;
    return { ...cfg, pathogenTypes: { ...cfg.pathogenTypes, schistosoma: { ...schistosoma, speed, boss: { ...schistosoma.boss!, ...boss } } } };
  };

  it('gains extra HP with every Boss Wave before its own', () => {
    const run = createRun(withBoss(arena(), { hpGrowthPerBossWave: 1.5 }), 1);
    advanceRun(run, 50.1); // Waves 2, 4 and 6
    const hpPerWave = (wave: number) => 80 * 2 ** (wave - 1);
    expect(bosses(run).map((boss) => boss.maxHp)).toEqual([hpPerWave(2), hpPerWave(4) * 1.5, hpPerWave(6) * 1.5 ** 2]);
  });

  it('takes a share of the Lymph Node’s max HP per second in contact, on top of its contact damage', () => {
    const cfg = withBoss(arena(), { contactMaxHpFractionPerSecond: 0.05 }, 1000);
    const run = createRun({ ...cfg, lymphNode: { ...cfg.lymphNode, maxHp: 1000 } }, 1);
    advanceRun(run, 11); // it reaches the Lymph Node within the first second of Wave 2
    expect(bosses(run)[0]!.inContact).toBe(true);
    const hp = run.lymphNode.hp;
    advanceRun(run, 2);
    expect(hp - run.lymphNode.hp).toBeCloseTo((10 + 50) * 2, 5);
  });

  it('regenerates 2 % of its max HP per second, up to max HP', () => {
    const run = createRun(withImmuneCells(arena(), { macrophage: oneStrike }), 1, unlocked);
    advanceRun(run, 10.05);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 0.05);
    const hit = bosses(run)[0]!.hp;
    expect(hit).toBeGreaterThan(60); // 160 − 100, then 3.2 HP/s for a few steps
    expect(hit).toBeLessThanOrEqual(60 + 3.2 * 0.05);
    advanceRun(run, 2);
    expect(bosses(run)[0]!.hp).toBeCloseTo(hit + 6.4, 5);
    advanceRun(run, 35);
    expect(bosses(run)[0]!.hp).toBe(160);
  });

  it('does not regenerate while Opsonized', () => {
    const opsonizingOnly: Partial<ImmuneCellStatsConfig> = { damage: 0, attacksPerSecond: 1, opsonization: { strength: 0.5, durationSeconds: 4 } };
    const run = createRun(withImmuneCells(arena(), { macrophage: oneStrike, bCell: opsonizingOnly }), 1, unlocked);
    advanceRun(run, 10.05);
    placeImmuneCell(run, 0, 'macrophage');
    placeImmuneCell(run, 1, 'bCell');
    advanceRun(run, 0.1);
    const boss = bosses(run)[0]!;
    expect(boss.opsonization).not.toBeNull();
    const hp = boss.hp;
    advanceRun(run, 3);
    expect(bosses(run)[0]!.hp).toBe(hp);
  });

  it('cannot be Engulfed: the Macrophage only hits it', () => {
    const engulfsAnything: Partial<ImmuneCellStatsConfig> = { damage: 10, attacksPerSecond: 0.001, engulfThreshold: 1 };
    const run = createRun(withImmuneCells(arena(), { macrophage: engulfsAnything }), 1, unlocked);
    advanceRun(run, 10.05);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 1 / 60);
    expect(bosses(run)).toHaveLength(1);
    expect(bosses(run)[0]!.hp).toBeCloseTo(150, 0);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
    expect(run.slots[0]!.immuneCell!.digestionSeconds).toBe(0);
  });

  /** Distance the first boss covers in `seconds`, from 1 s into its Boss Wave with the given Neutrophil placed. */
  function bossTravel(neutrophil: Partial<ImmuneCellStatsConfig>, seconds: number): number {
    const run = createRun(withImmuneCells(arena(), { neutrophil }), 1, unlocked);
    advanceRun(run, 10.05);
    placeImmuneCell(run, 0, 'neutrophil');
    advanceRun(run, 0.5);
    const before = Math.hypot(bosses(run)[0]!.x, bosses(run)[0]!.y);
    advanceRun(run, seconds);
    return before - Math.hypot(bosses(run)[0]!.x, bosses(run)[0]!.y);
  }

  it('is slowed at half strength (Slow 40 % → 20 %)', () => {
    const slowing: Partial<ImmuneCellStatsConfig> = { damage: 0, attacksPerSecond: 5, splashRadius: 0, slow: { strength: 0.4, durationSeconds: 1.5 } };
    expect(bossTravel(slowing, 2)).toBeCloseTo(14 * 0.8 * 2, 1);
  });

  it('is slowed by a NET at half strength (70 % → 35 %)', () => {
    const netting: Partial<ImmuneCellStatsConfig> = {
      damage: 0,
      attacksPerSecond: 5,
      splashRadius: 0,
      slow: { strength: 0, durationSeconds: 0.01 },
      net: { radius: 1000, durationSeconds: 4, slowStrength: 0.7, slowRefreshSeconds: 0.1, maxPerImmuneCell: 2 },
    };
    expect(bossTravel(netting, 2)).toBeCloseTo(14 * 0.65 * 2, 1);
  });
});

describe('Boss Wave events and defeated bosses', () => {
  it('tells the latest Boss Wave start, for the UI notice', () => {
    const run = createRun(arena(), 1);
    advanceRun(run, 9.9);
    expect(run.lastBossWave).toBeNull();
    advanceRun(run, 0.2);
    expect(run.lastBossWave).toEqual({ wave: 2, pathogenTypeId: 'schistosoma' });
    advanceRun(run, 10);
    expect(run.lastBossWave).toEqual({ wave: 2, pathogenTypeId: 'schistosoma' }); // still Wave 2's in Wave 3
    advanceRun(run, 10);
    expect(run.lastBossWave?.wave).toBe(4);
  });

  it('records every defeated boss with its Boss Wave and when it spawned and was destroyed; the Run End carries them', () => {
    // Kills the Wave 2 boss (160 HP) with two strikes 1 s apart; Wave 4's (640 HP) survives.
    const twoStrikes: Partial<ImmuneCellStatsConfig> = { damage: 100, attacksPerSecond: 1, engulfThreshold: 0 };
    const run = createRun(withImmuneCells(arena(), { macrophage: twoStrikes }), 1, unlocked);
    advanceRun(run, 10.5);
    expect(run.bossDefeats).toEqual([]);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 2);
    expect(run.bossDefeats).toHaveLength(1);
    const [defeat] = run.bossDefeats;
    expect(defeat).toMatchObject({ wave: 2, pathogenTypeId: 'schistosoma' });
    expect(defeat!.spawnedAtSeconds).toBeCloseTo(10, 5);
    expect(defeat!.defeatedAtSeconds).toBeCloseTo(11.5, 1);
    advanceRun(run, 20); // Wave 4's boss: 100 per second against 640 HP regenerating 12.8 HP/s
    expect(run.wave).toBe(4);
    contract(run);
    expect(run.runEnd?.bossDefeats).toEqual([defeat]);
  });
});
