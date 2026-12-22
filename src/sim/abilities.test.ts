import { describe, expect, it } from 'vitest';
import { config as realConfig, type GameConfig, type ImmuneCellStatsConfig } from '../data/config';
import { pinAbilities } from '../test/pinnedAbilities';
import { pinBoss } from '../test/pinnedBoss';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { castAbility, vaccinationTarget } from './abilities';
import { noAdaptations } from './metaProgress';
import { advanceRun, createRun, placeImmuneCell, contract, type Run } from './run';

/** Design numbers of the Abilities (M4-1) and the boss, independent of balancing. */
const config = pinAbilities(pinBoss(withoutSlotSiteBonuses(realConfig)));

const abilitiesOnly = { ...noAdaptations, fever: 1, inflammation: 1, vaccination: 1 };
/** Macrophage and Neutrophil (so Mutation runs) in 2 Slots, and every Ability. */
const withImmuneCells = { ...abilitiesOnly, macrophage: 1, neutrophil: 1, lymphVessel: 1 };

/**
 * A passive Lymph Node that never Collapses, every Slot at its centre, free
 * Immune Cells reaching the whole battlefield, one Streptococcus (40 units/s, 950 from contact)
 * at once and no more for a long time, very long Waves.
 */
function arena(overrides: {
  lymphNode?: Partial<GameConfig['lymphNode']>;
  macrophage?: Partial<ImmuneCellStatsConfig>;
  neutrophil?: Partial<ImmuneCellStatsConfig>;
  streptococcus?: Partial<GameConfig['pathogenTypes']['streptococcus']>;
  waves?: Partial<GameConfig['waves']>;
  bossWave?: Partial<GameConfig['bossWave']>;
  mutation?: Partial<GameConfig['mutation']>;
} = {}): GameConfig {
  const types = config.immuneCellTypes;
  return {
    ...config,
    battlefield: { radius: 1000 },
    lymphNode: { ...config.lymphNode, range: 0, maxHp: 1e9, ...overrides.lymphNode },
    slots: { ...config.slots, ringRadius: 0 },
    immuneCellTypes: {
      ...types,
      macrophage: { ...types.macrophage, placementCost: 0, range: 1000, ...overrides.macrophage },
      neutrophil: { ...types.neutrophil, placementCost: 0, range: 1000, ...overrides.neutrophil },
    },
    pathogenTypes: {
      ...config.pathogenTypes,
      streptococcus: { ...config.pathogenTypes.streptococcus, speed: 40, hp: 1e6, contactDamagePerSecond: 0, ...overrides.streptococcus },
    },
    waves: { ...config.waves, durationSeconds: 1000, spawnIntervalSeconds: 1000, spawnRateGrowth: 1, hpGrowth: 1, firstThemedWave: 1000, ...overrides.waves },
    bossWave: { ...config.bossWave, ...overrides.bossWave },
    mutation: { ...config.mutation, ...overrides.mutation },
  };
}

const distance = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);

/** Distance the first Pathogen covers in `seconds`. */
function travel(run: Run, seconds: number): number {
  const before = distance(run.pathogens[0]!);
  advanceRun(run, seconds);
  return before - distance(run.pathogens[0]!);
}

const ability = (run: Run, id: string) => run.abilities.find((a) => a.abilityId === id);

describe('Abilities in a Run', () => {
  it('lists only the unlocked Abilities, in Ability Bar order, all ready at the start', () => {
    expect(createRun(config, 1).abilities).toEqual([]);
    const run = createRun(config, 1, { ...noAdaptations, vaccination: 1, fever: 1 });
    expect(run.abilities).toEqual([
      { abilityId: 'fever', cooldownSecondsLeft: 0, effectSecondsLeft: 0 },
      { abilityId: 'vaccination', cooldownSecondsLeft: 0, effectSecondsLeft: 0 },
    ]);
    expect(run.lastVaccination).toBeNull();
  });

  it('a locked Ability cannot be cast', () => {
    const run = createRun(config, 1, { ...noAdaptations, fever: 1 });
    expect(castAbility(run, 'inflammation')).toEqual({ ok: false, reason: 'locked' });
    expect(castAbility(run, 'fever')).toEqual({ ok: true });
  });

  it('casting starts the Cooldown and the effect, which count down in game time; it can be cast again once the Cooldown is over', () => {
    const run = createRun(arena(), 1, abilitiesOnly);
    expect(castAbility(run, 'fever')).toEqual({ ok: true });
    expect(ability(run, 'fever')).toMatchObject({ cooldownSecondsLeft: 60, effectSecondsLeft: 8 });
    advanceRun(run, 5);
    expect(ability(run, 'fever')!.cooldownSecondsLeft).toBeCloseTo(55, 6);
    expect(ability(run, 'fever')!.effectSecondsLeft).toBeCloseTo(3, 6);
    expect(castAbility(run, 'fever')).toEqual({ ok: false, reason: 'coolingDown' });
    advanceRun(run, 54.9);
    expect(castAbility(run, 'fever')).toEqual({ ok: false, reason: 'coolingDown' });
    advanceRun(run, 0.1);
    expect(ability(run, 'fever')).toMatchObject({ cooldownSecondsLeft: 0, effectSecondsLeft: 0 });
    expect(castAbility(run, 'fever')).toEqual({ ok: true });
  });

  it('nothing can be cast after Run End', () => {
    const run = createRun(arena(), 1, abilitiesOnly);
    contract(run);
    expect(castAbility(run, 'fever')).toEqual({ ok: false, reason: 'runEnded' });
    expect(castAbility(run, 'vaccination')).toEqual({ ok: false, reason: 'runEnded' });
  });
});

describe('Fever', () => {
  it('slows every Pathogen by 40 % for 8 s, then they move at full speed again', () => {
    const run = createRun(arena(), 1, abilitiesOnly);
    advanceRun(run, 1);
    expect(travel(run, 1)).toBeCloseTo(40, 6);
    castAbility(run, 'fever');
    expect(travel(run, 8)).toBeCloseTo(24 * 8, 6);
    expect(travel(run, 1)).toBeCloseTo(40, 6);
  });

  it('multiplies with Slow: speed × (1 − Slow) × (1 − Fever)', () => {
    const slowing: Partial<ImmuneCellStatsConfig> = { damage: 0, attacksPerSecond: 5, splashRadius: 0, slow: { strength: 0.4, durationSeconds: 1.5 } };
    const run = createRun(arena({ neutrophil: slowing }), 1, withImmuneCells);
    placeImmuneCell(run, 0, 'neutrophil');
    advanceRun(run, 1);
    castAbility(run, 'fever');
    expect(travel(run, 2)).toBeCloseTo(40 * 0.6 * 0.6 * 2, 6);
  });

  it('slows a boss at half strength, like Slow (40 % → 20 %)', () => {
    const run = createRun(arena({ waves: { durationSeconds: 10 }, bossWave: { interval: 2 } }), 1, abilitiesOnly);
    advanceRun(run, 10.5);
    const boss = () => run.pathogens.find((p) => p.pathogenTypeId === 'schistosoma')!;
    castAbility(run, 'fever');
    const before = distance(boss());
    advanceRun(run, 2);
    expect(before - distance(boss())).toBeCloseTo(14 * 0.8 * 2, 6);
  });
});

describe('Inflammation', () => {
  it('raises all damage by 50 % for 10 s, then damage is back to normal', () => {
    const run = createRun(arena({ lymphNode: { range: 1000, damage: 10, attacksPerSecond: 1, projectileSpeed: 1e6 }, streptococcus: { speed: 0 } }), 1, abilitiesOnly);
    castAbility(run, 'inflammation');
    advanceRun(run, 0.5); // one Lymph Node hit
    const pathogen = run.pathogens[0]!;
    expect(pathogen.maxHp - pathogen.hp).toBeCloseTo(15, 6);
    advanceRun(run, 10);
    const hp = pathogen.hp;
    advanceRun(run, 1); // one more hit, after the effect
    expect(hp - pathogen.hp).toBeCloseTo(10, 6);
  });

  it('counts for Engulf too: a hit that kills thanks to Inflammation is a hit, not an Engulf', () => {
    const engulfing: Partial<ImmuneCellStatsConfig> = { damage: 10, attacksPerSecond: 1, engulfThreshold: 1, digestionSeconds: 1 };
    const strike = (inflamed: boolean) => {
      const run = createRun(arena({ macrophage: engulfing, streptococcus: { hp: 14, speed: 0 } }), 1, withImmuneCells);
      if (inflamed) castAbility(run, 'inflammation');
      placeImmuneCell(run, 0, 'macrophage');
      advanceRun(run, 0.1);
      return run;
    };
    const engulfed = strike(false);
    expect(engulfed.pathogens).toHaveLength(0);
    expect(engulfed.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });
    const hit = strike(true);
    expect(hit.pathogens).toHaveLength(0);
    expect(hit.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
    expect(hit.slots[0]!.immuneCell!.digestionSeconds).toBe(0);
  });
});

describe('Vaccination', () => {
  /**
   * Waves of 2 s; Mutation adds `resistancePerShare` (by default 30
   * percentage points) per share. The given Immune Cells hit one still
   * Pathogen for 10 damage each per second, so Wave 2 starts with Resistance
   * split by their shares.
   */
  function mutatedRun(immuneCells: readonly ('macrophage' | 'neutrophil')[], resistancePerShare = 0.3): Run {
    const even: Partial<ImmuneCellStatsConfig> = { damage: 10, attacksPerSecond: 1 };
    const cfg = arena({
      macrophage: { ...even, engulfThreshold: 0 },
      neutrophil: { ...even, splashRadius: 0 },
      streptococcus: { speed: 0 },
      waves: { durationSeconds: 2 },
      mutation: { resistancePerShare },
    });
    const run = createRun(cfg, 1, withImmuneCells);
    immuneCells.forEach((type, slotIndex) => placeImmuneCell(run, slotIndex, type));
    advanceRun(run, 2.05);
    return run;
  }

  it('lowers the highest Resistance by 12 percentage points at once and records it for the notice', () => {
    const run = mutatedRun(['neutrophil']);
    expect(run.resistance.chemical).toBeCloseTo(0.3, 6);
    expect(castAbility(run, 'vaccination')).toEqual({ ok: true });
    expect(run.resistance.chemical).toBeCloseTo(0.18, 6);
    expect(run.lastVaccination).toMatchObject({ wave: 2, damageType: 'chemical' });
    expect(run.lastVaccination!.resistanceDrop).toBeCloseTo(0.12, 6);
    expect(run.lastVaccination!.atSeconds).toBeCloseTo(run.elapsedSeconds, 9);
    expect(ability(run, 'vaccination')).toMatchObject({ cooldownSecondsLeft: 100, effectSecondsLeft: 0 });
  });

  it('on a tie, lowers the first Damage Type in the order Phagocytosis, Chemical, Targeted', () => {
    const run = mutatedRun(['neutrophil', 'macrophage']);
    expect(run.resistance.phagocytosis).toBeCloseTo(run.resistance.chemical, 9);
    expect(vaccinationTarget(run)).toMatchObject({ damageType: 'phagocytosis' });
    castAbility(run, 'vaccination');
    expect(run.lastVaccination).toMatchObject({ damageType: 'phagocytosis' });
  });

  it('never lowers Resistance below 0, and records only the actual drop', () => {
    const run = mutatedRun(['macrophage'], 0.05);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.05, 9);
    expect(vaccinationTarget(run)!.resistanceDrop).toBeCloseTo(0.05, 9);
    castAbility(run, 'vaccination');
    expect(run.resistance.phagocytosis).toBe(0);
    expect(run.lastVaccination).toMatchObject({ damageType: 'phagocytosis' });
    expect(run.lastVaccination!.resistanceDrop).toBeCloseTo(0.05, 9);
  });

  it('cannot be cast while every Resistance is 0, and keeps its charge', () => {
    const run = createRun(arena(), 1, abilitiesOnly);
    expect(vaccinationTarget(run)).toBeNull();
    expect(castAbility(run, 'vaccination')).toEqual({ ok: false, reason: 'noResistance' });
    expect(ability(run, 'vaccination')!.cooldownSecondsLeft).toBe(0);
    expect(run.lastVaccination).toBeNull();
  });
});
