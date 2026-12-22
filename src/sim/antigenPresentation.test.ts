import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type DifferentiatedTypeId, type GameConfig, type ImmuneCellTypeId } from '../data/config';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { noAdaptations } from './metaProgress';
import {
  advanceRun,
  antigenPresentationBonus,
  createRun,
  damageSources,
  differentiate,
  placeImmuneCell,
  presentedSlotIndices,
  slotIndicesInReach,
  purchaseImmuneCellLevel,
  tissueRepair,
  type Run,
} from './run';

/** Antigen Presentation at its design defaults, independent of balancing. */
// Slot Site bonuses off, so the numbers do not depend on the random Slot Site layout.
const config = pinAntigenPresentation(withoutSlotSiteBonuses(balanceConfig));

const allUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, dendriticCell: 1, lymphVessel: 7 };

type Overrides = {
  [K in keyof GameConfig]?: GameConfig[K] extends number ? number : Partial<GameConfig[K]>;
};

/**
 * Slots on the real ring (N, S, E, W, then the diagonals, 90 from the
 * centre), a passive Lymph Node, still Streptococci (1e6 HP, no ATP) 100 away,
 * one every `spawnIntervalSeconds` (default: just one), Immune Cells that
 * reach the whole battlefield and cost nothing, and Differentiation from Level 1.
 */
function arena(overrides: Overrides = {}): GameConfig {
  const reachEverything = (typeConfig: object) => ('damage' in typeConfig ? { range: 1000 } : {});
  const base: GameConfig = {
    ...config,
    startingAtp: 1000,
    differentiationLevel: 1,
    battlefield: { radius: 100 },
    lymphNode: { ...config.lymphNode, range: 0, radius: 40, maxHp: 1e9 },
    immuneCellTypes: Object.fromEntries(
      Object.entries(config.immuneCellTypes).map(([id, typeConfig]) => [
        id,
        { ...typeConfig, placementCost: 0, ...reachEverything(typeConfig) },
      ]),
    ) as unknown as GameConfig['immuneCellTypes'],
    differentiatedTypes: Object.fromEntries(
      Object.entries(config.differentiatedTypes).map(([id, typeConfig]) => [id, { ...typeConfig, ...reachEverything(typeConfig) }]),
    ) as unknown as GameConfig['differentiatedTypes'],
    pathogenTypes: {
      ...config.pathogenTypes,
      streptococcus: { radius: 10, hp: 1e6, speed: 0, contactDamagePerSecond: 0, atpReward: 0, spawnWeight: 1 },
    },
    waves: { ...config.waves, durationSeconds: 1000, spawnIntervalSeconds: 1000, spawnRateGrowth: 1, hpGrowth: 1, firstThemedWave: 1000 },
  };
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const current = (base as unknown as Record<string, unknown>)[key];
    merged[key] = typeof value === 'object' ? { ...(current as object), ...value } : value;
  }
  return merged as unknown as GameConfig;
}

/** A Run with Immune Cells placed in the given Slots, differentiated where a Differentiated Type is given. */
function runWith(cfg: GameConfig, placements: Record<number, readonly [ImmuneCellTypeId, DifferentiatedTypeId?]>): Run {
  const run = createRun(cfg, 1, allUnlocked);
  for (const [slotIndex, [immuneCellTypeId, differentiatedTypeId]] of Object.entries(placements)) {
    expect(placeImmuneCell(run, Number(slotIndex), immuneCellTypeId)).toEqual({ ok: true });
    if (differentiatedTypeId) differentiate(run, Number(slotIndex), differentiatedTypeId);
  }
  return run;
}

describe('Dendritic Cell', () => {
  it('is placed for 40 ATP once its Adaptation is bought', () => {
    const run = createRun({ ...config, startingAtp: 45 }, 1, allUnlocked);
    expect(run.unlockedImmuneCellTypes).toContain('dendriticCell');
    expect(placeImmuneCell(run, 0, 'dendriticCell')).toEqual({ ok: true });
    expect(run.atp).toBe(5);
    expect(createRun(config, 1, { ...allUnlocked, dendriticCell: 0 }).unlockedImmuneCellTypes).not.toContain('dendriticCell');
  });

  it('never attacks and deals no damage, so it is no damage source', () => {
    const run = runWith(arena(), { 0: ['dendriticCell'] });
    advanceRun(run, 5);
    expect(run.pathogens[0]!.hp).toBe(1e6);
    expect(run.projectiles).toEqual([]);
    expect(run.slots[0]!.immuneCell!.lastStrike).toBeNull();
    expect(damageSources).not.toContain('dendriticCell');
  });

  it('does not turn Mutation on: that still takes two Immune Cell Types with a non-Neutral Damage Type', () => {
    expect(createRun(config, 1, { ...noAdaptations, macrophage: 1, dendriticCell: 1 }).mutationEnabled).toBe(false);
  });
});

// Slot indices on the ring: 0 N, 1 S, 2 E, 3 W, 4 NE, 5 SW, 6 NW, 7 SE (90 from the centre).
const N = 0;
const E = 2;
const W = 3;
const NW = 6;

describe('Antigen Presentation: neighbour bonus', () => {
  it('raises the damage of Immune Cells in Slots within 130 of the Dendritic Cell by 25 %, recorded under them', () => {
    // W is 127 from N and 180 from E: the Macrophage on N strikes for 25 × 1.25, the Neutrophil on E for 10.
    const run = runWith(arena(), { [N]: ['macrophage'], [E]: ['neutrophil'], [W]: ['dendriticCell'] });
    advanceRun(run, 0.5);
    expect(run.damageThisRun.bySource.macrophage).toBe(31.25);
    expect(run.damageThisRun.bySource.neutrophil).toBe(10);
  });

  it('does not stack: the strongest Dendritic Cell in reach applies', () => {
    // NW (Conventional Dendritic Cell, +40 %) and W (Dendritic Cell, +25 %) both reach N.
    const run = runWith(arena(), { [N]: ['macrophage'], [W]: ['dendriticCell'], [NW]: ['dendriticCell', 'conventionalDendriticCell'] });
    advanceRun(run, 0.5);
    expect(run.damageThisRun.bySource.macrophage).toBeCloseTo(35, 9);
  });

  it('raises antibodies and Degranulation too, but not the Slow', () => {
    const run = runWith(arena(), {
      [N]: ['bCell'],
      [W]: ['dendriticCell'],
      1: ['neutrophil', 'degranulatingNeutrophil'], // S, 127 from W
    });
    advanceRun(run, 0.5);
    // Degranulation: 60 % of the boosted hit (10 × 1.25) per second.
    expect(run.pathogens[0]!.degranulation).toMatchObject({ strength: 7.5 });
    advanceRun(run, 0.25);
    // Only the first antibody has landed (the next is fired at 0.8 s): 5 × 1.25.
    expect(run.damageThisRun.bySource.bCell).toBe(6.25);

    const slowed = runWith(arena(), { [N]: ['neutrophil'], [W]: ['dendriticCell'] });
    advanceRun(slowed, 0.1);
    expect(slowed.pathogens[0]!.slow).toMatchObject({ strength: 0.4 });
  });

  it('raises Tissue Repair', () => {
    const run = runWith(arena(), { [N]: ['macrophage', 'm2Macrophage'], [W]: ['dendriticCell'] });
    expect(tissueRepair(run)).toBeCloseTo(0.5 * 1.25, 9);
  });

  it('tells which Slots a Dendritic Cell boosts: the other unlocked Slots within its reach', () => {
    const run = runWith(arena(), { [W]: ['dendriticCell'], [E]: ['macrophage'] });
    expect(presentedSlotIndices(run, W)).toEqual([0, 1, 5, 6]);
    expect(presentedSlotIndices(run, E)).toEqual([]);
    expect(antigenPresentationBonus(run, N)).toBe(0.25);
    expect(antigenPresentationBonus(run, E)).toBe(0);

    const fourSlots = createRun(arena(), 1, { ...allUnlocked, lymphVessel: 3 });
    placeImmuneCell(fourSlots, W, 'dendriticCell');
    expect(presentedSlotIndices(fourSlots, W)).toEqual([0, 1]);
  });

  it('tells which Slots a Dendritic Cell would boost from an empty Slot, given its reach', () => {
    const run = runWith(arena(), { [E]: ['macrophage'] });
    expect(slotIndicesInReach(run, W, 130)).toEqual([0, 1, 5, 6]);
    expect(slotIndicesInReach(run, W, 70)).toEqual([5, 6]);
    expect(slotIndicesInReach(run, 99, 130)).toEqual([]);
  });
});

describe('Antigen Presentation: Levels and Differentiation', () => {
  const richConfig: GameConfig = { ...config, startingAtp: 100_000 };
  const levelUpTo = (run: Run, slotIndex: number, level: number) => {
    while (run.slots[slotIndex]!.immuneCell!.level < level) purchaseImmuneCellLevel(run, slotIndex);
  };

  it('grows the bonus by 12 % of its Level 1 value per Level and 60 % per milestone; reach and slowdown stay', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'dendriticCell');
    expect(run.slots[0]!.immuneCell!.antigenPresentation).toEqual({ damageBonus: 0.25, range: 130, mutationSlowdown: 0.3 });
    levelUpTo(run, 0, 10);
    expect(run.slots[0]!.immuneCell!.antigenPresentation!.damageBonus).toBeCloseTo(0.67, 9);
    levelUpTo(run, 0, 20);
    expect(run.slots[0]!.immuneCell!.antigenPresentation).toMatchObject({ range: 130, mutationSlowdown: 0.3 });
    expect(run.slots[0]!.immuneCell!.antigenPresentation!.damageBonus).toBeCloseTo(1.12, 9);
  });

  it('differentiates at Level 5 into the Conventional (+40 %, no slowdown) or the Plasmacytoid Dendritic Cell (+10 %, 60 % slowdown)', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'dendriticCell');
    placeImmuneCell(run, 1, 'dendriticCell');
    levelUpTo(run, 0, 5);
    levelUpTo(run, 1, 5);
    expect(differentiate(run, 0, 'm1Macrophage')).toEqual({ ok: false, reason: 'otherImmuneCellType' });
    expect(differentiate(run, 0, 'conventionalDendriticCell')).toEqual({ ok: true });
    expect(differentiate(run, 1, 'plasmacytoidDendriticCell')).toEqual({ ok: true });
    // Level 5: × (1 + 4 × 12 %).
    expect(run.slots[0]!.immuneCell!.antigenPresentation!.damageBonus).toBeCloseTo(0.4 * 1.48, 9);
    expect(run.slots[0]!.immuneCell!.antigenPresentation!.mutationSlowdown).toBe(0);
    expect(run.slots[1]!.immuneCell!.antigenPresentation!.damageBonus).toBeCloseTo(0.1 * 1.48, 9);
    expect(run.slots[1]!.immuneCell!.antigenPresentation!.mutationSlowdown).toBe(0.6);
    expect(run.slots[0]!.immuneCell!).toMatchObject({ damage: 0, attacksPerSecond: 0, range: 130 });
  });
});

describe('Antigen Presentation: slower Mutation', () => {
  /** Waves of 2 s; the Macrophage alone deals damage in Wave 1 (a Phagocytosis share of 1). */
  const mutating = () => arena({ waves: { ...arena().waves, durationSeconds: 2 } });

  it('shrinks every Resistance increase by 30 % while a Dendritic Cell is placed, and says so in the Mutation', () => {
    const run = runWith(mutating(), { [N]: ['macrophage'], [E]: ['dendriticCell'] });
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.06 * 0.7, 12);
    expect(run.lastMutation).toMatchObject({ wave: 2, slowdown: 0.3 });
  });

  it('does not stack: the strongest slowdown applies; without one, the Mutation is not slowed', () => {
    const strongest = runWith(mutating(), { [N]: ['macrophage'], [E]: ['dendriticCell'], [W]: ['dendriticCell', 'plasmacytoidDendriticCell'] });
    advanceRun(strongest, 2.005);
    expect(strongest.resistance.phagocytosis).toBeCloseTo(0.06 * 0.4, 12);
    expect(strongest.lastMutation!.slowdown).toBe(0.6);

    const conventional = runWith(mutating(), { [N]: ['macrophage'], [E]: ['dendriticCell', 'conventionalDendriticCell'] });
    advanceRun(conventional, 2.005);
    expect(conventional.resistance.phagocytosis).toBeCloseTo(0.06, 12);
    expect(conventional.lastMutation!.slowdown).toBe(0);
  });

  it('leaves drops of Resistance as they are', () => {
    // Wave 2: a Neutrophil 100× as strong as the Macrophage joins, so Phagocytosis drops by the full 2 points.
    const cfg = mutating();
    const weak: GameConfig = { ...cfg, immuneCellTypes: { ...cfg.immuneCellTypes, macrophage: { ...cfg.immuneCellTypes.macrophage, damage: 1 }, neutrophil: { ...cfg.immuneCellTypes.neutrophil, damage: 100 } } };
    const run = runWith(weak, { [N]: ['macrophage'], [E]: ['dendriticCell'] });
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.042, 12);
    placeImmuneCell(run, 1, 'neutrophil');
    advanceRun(run, 2);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.022, 12);
  });
});
