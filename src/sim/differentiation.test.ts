import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type DifferentiatedTypeId, type GameConfig, type ImmuneCellTypeId } from '../data/config';
import { noAdaptations } from './metaProgress';
import {
  advanceRun,
  createRun,
  damageByDamageType,
  differentiate,
  canDifferentiate,
  immuneCellLevelStats,
  placeImmuneCell,
  purchaseImmuneCellLevel,
  contract,
  triggerApoptosis,
  type Run,
} from './run';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';

/** Slot Site bonuses off: these tests pin numbers that must not depend on the random Slot Site layout. */
const config = withoutSlotSiteBonuses(balanceConfig);

const allUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, lymphVessel: 7 };

/** The real config with enough ATP to level up freely. */
const richConfig: GameConfig = { ...config, startingAtp: 100_000 };

function levelUpTo(run: Run, slotIndex: number, level: number): void {
  while (run.slots[slotIndex]!.immuneCell!.level < level) {
    if (!purchaseImmuneCellLevel(run, slotIndex).ok) throw new Error('level purchase failed');
  }
}

describe('Differentiation', () => {
  it('at the Differentiation Level, turns an Immune Cell into a Differentiated Type of its Immune Cell Type for free', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'macrophage');
    levelUpTo(run, 0, 5);
    const before = run.slots[0]!.immuneCell!;
    const { level, investedAtp, levelCost } = before;
    const atp = run.atp;

    expect(differentiate(run, 0, 'm2Macrophage')).toEqual({ ok: true });

    const immuneCell = run.slots[0]!.immuneCell!;
    expect(run.atp).toBe(atp);
    expect(immuneCell).toMatchObject({ immuneCellTypeId: 'macrophage', differentiatedTypeId: 'm2Macrophage', level, investedAtp, levelCost });
    // M2 Macrophage at Level 5: 12.5 × (1 + 4 × 25 %) damage, 0.8 × (1 + 4 × 5 %) attacks/s.
    expect(immuneCell.damage).toBeCloseTo(25, 9);
    expect(immuneCell.attacksPerSecond).toBeCloseTo(0.96, 9);
    expect(immuneCell.range).toBe(90);
  });

  it('starts undifferentiated', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'neutrophil');
    expect(run.slots[0]!.immuneCell!.differentiatedTypeId).toBeNull();
  });

  it('refuses a Run that has ended, an empty Slot, a Level too low, a second Differentiation and a type from another Immune Cell Type', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    expect(differentiate(run, 0, 'm1Macrophage')).toEqual({ ok: false, reason: 'emptySlot' });
    placeImmuneCell(run, 0, 'macrophage');
    levelUpTo(run, 0, 4);
    expect(differentiate(run, 0, 'm1Macrophage')).toEqual({ ok: false, reason: 'levelTooLow' });
    levelUpTo(run, 0, 5);
    expect(differentiate(run, 0, 'plasmaCell')).toEqual({ ok: false, reason: 'otherImmuneCellType' });
    expect(run.slots[0]!.immuneCell!.differentiatedTypeId).toBeNull();
    expect(differentiate(run, 0, 'm1Macrophage')).toEqual({ ok: true });
    expect(differentiate(run, 0, 'm2Macrophage')).toEqual({ ok: false, reason: 'alreadyDifferentiated' });
    contract(run);
    expect(differentiate(run, 0, 'm1Macrophage')).toEqual({ ok: false, reason: 'runEnded' });
  });

  it('is optional: Levels can be bought past the Differentiation Level without differentiating, and the choice stays open', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    levelUpTo(run, 0, 4);
    expect(canDifferentiate(run.slots[0]!.immuneCell!, richConfig)).toBe(false);
    levelUpTo(run, 0, 5);
    expect(canDifferentiate(run.slots[0]!.immuneCell!, richConfig)).toBe(true);
    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: true });
    levelUpTo(run, 0, 7);
    expect(run.slots[0]!.immuneCell!).toMatchObject({ level: 7, differentiatedTypeId: null });
    expect(canDifferentiate(run.slots[0]!.immuneCell!, richConfig)).toBe(true);

    differentiate(run, 0, 'memoryBCell');
    expect(canDifferentiate(run.slots[0]!.immuneCell!, richConfig)).toBe(false);
  });

  it('differentiating late (Level 12) gives the same stats as differentiating at Level 5 and levelling to 12', () => {
    const late = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(late, 0, 'neutrophil');
    levelUpTo(late, 0, 12);
    const { investedAtp, levelCost } = late.slots[0]!.immuneCell!;
    expect(differentiate(late, 0, 'degranulatingNeutrophil')).toEqual({ ok: true });

    const early = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(early, 0, 'neutrophil');
    levelUpTo(early, 0, 5);
    differentiate(early, 0, 'degranulatingNeutrophil');
    levelUpTo(early, 0, 12);

    const lateCell = late.slots[0]!.immuneCell!;
    expect(lateCell).toMatchObject({ level: 12, investedAtp, levelCost });
    // Degranulating Neutrophil at Level 12: 10 × (1 + 11 × 25 %) × 2 damage.
    expect(lateCell.damage).toBeCloseTo(75, 9);
    const { damage, damageMultiplier, attacksPerSecond, range } = early.slots[0]!.immuneCell!;
    expect(lateCell).toMatchObject({ damage, damageMultiplier, attacksPerSecond, range });
  });

  it('levels a Differentiated Type by the shared Level formula from its own Level 1 stats, milestones included', () => {
    // Memory B Cell at Level 10: 12 × (1 + 9 × 25 %) × 2 damage, 0.6 × (1 + 9 × 5 %) attacks/s, range 200.
    const stats = immuneCellLevelStats(config, 'memoryBCell', 10);
    expect(stats).toMatchObject({ damage: 78, damageMultiplier: 2, range: 200 });
    expect(stats.attacksPerSecond).toBeCloseTo(0.87, 9);

    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    levelUpTo(run, 0, 5);
    differentiate(run, 0, 'memoryBCell');
    levelUpTo(run, 0, 10);
    expect(run.slots[0]!.immuneCell).toMatchObject({ damage: 78, damageMultiplier: 2, range: 200 });
  });

  it('keeps advancing the Run without errors with every Differentiated Type in play', () => {
    const run = createRun(richConfig, 1, allUnlocked);
    const pairs = [
      ['macrophage', 'm1Macrophage'],
      ['macrophage', 'm2Macrophage'],
      ['neutrophil', 'netoticNeutrophil'],
      ['neutrophil', 'degranulatingNeutrophil'],
      ['bCell', 'plasmaCell'],
      ['bCell', 'memoryBCell'],
    ] as const;
    pairs.forEach(([immuneCellTypeId, differentiatedTypeId], slotIndex) => {
      placeImmuneCell(run, slotIndex, immuneCellTypeId);
      levelUpTo(run, slotIndex, 5);
      expect(differentiate(run, slotIndex, differentiatedTypeId)).toEqual({ ok: true });
    });
    advanceRun(run, 120);
    expect(run.pathogensDestroyed).toBeGreaterThan(0);
  });
});

type Overrides = {
  [K in keyof GameConfig]?: GameConfig[K] extends number ? number : Partial<GameConfig[K]>;
};

/**
 * All Slots at the Lymph Node centre, a passive Lymph Node, still
 * Streptococci (1000 HP, no ATP) 100 away, one every `spawnIntervalSeconds`
 * (default: just one), and Differentiation from Level 1, so the Level 1 stats
 * of a Differentiated Type apply.
 */
function arena(overrides: Overrides = {}, spawnIntervalSeconds = 1000): GameConfig {
  const base: GameConfig = {
    ...config,
    startingAtp: 1000,
    differentiationLevel: 1,
    battlefield: { radius: 100 },
    slots: { count: 8, ringRadius: 0 },
    lymphNode: { ...config.lymphNode, range: 0, radius: 40, maxHp: 1e9 },
    immuneCellTypes: Object.fromEntries(
      Object.entries(config.immuneCellTypes).map(([id, typeConfig]) => [id, { ...typeConfig, placementCost: 0 }]),
    ) as GameConfig['immuneCellTypes'],
    pathogenTypes: {
      ...config.pathogenTypes,
      streptococcus: { radius: 10, hp: 1000, speed: 0, contactDamagePerSecond: 0, atpReward: 0, spawnWeight: 1 },
    },
    waves: { ...config.waves, durationSeconds: 1000, spawnIntervalSeconds, spawnRateGrowth: 1, hpGrowth: 1, firstThemedWave: 1000 },
  };
  const merged: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overrides)) {
    const current = (base as unknown as Record<string, unknown>)[key];
    merged[key] = typeof value === 'object' ? { ...(current as object), ...value } : value;
  }
  return merged as unknown as GameConfig;
}

/** A Run in `cfg` with Immune Cells placed in Slots 0, 1, … and differentiated where a Differentiated Type is given. */
function runWith(cfg: GameConfig, ...immuneCells: readonly (readonly [ImmuneCellTypeId, DifferentiatedTypeId?])[]): Run {
  const run = createRun(cfg, 1, allUnlocked);
  immuneCells.forEach(([immuneCellTypeId, differentiatedTypeId], slotIndex) => {
    placeImmuneCell(run, slotIndex, immuneCellTypeId);
    if (differentiatedTypeId) differentiate(run, slotIndex, differentiatedTypeId);
  });
  return run;
}

describe('damage dealt by Differentiated Types', () => {
  it('records damage under the Differentiated Type, with the Damage Type of its Immune Cell Type', () => {
    // M2 Macrophage: 12.5 damage at 0.8 attacks/s, range 90 — the Pathogen 100 away needs range 110.
    const cfg = arena({ differentiatedTypes: { ...config.differentiatedTypes, m2Macrophage: { ...config.differentiatedTypes.m2Macrophage, range: 110 } } });
    const run = runWith(cfg, ['macrophage', 'm2Macrophage']);
    advanceRun(run, 1); // strikes at about 0 s and 1.25 s: one so far
    expect(run.damageThisRun.bySource.m2Macrophage).toBe(12.5);
    expect(run.damageThisRun.bySource.macrophage).toBe(0);
    expect(damageByDamageType(cfg, run.damageThisRun).phagocytosis).toBe(12.5);
  });

  it('credits antibodies in flight to the kind that fired them, even after a Differentiation', () => {
    // The B Cell's antibody (1000/s, 100 to fly) is under way after two steps; the B Cell differentiates while it flies.
    const cfg = arena({
      immuneCellTypes: { ...arena().immuneCellTypes, bCell: { ...arena().immuneCellTypes.bCell, projectileSpeed: 1000, attacksPerSecond: 0.1 } },
      differentiatedTypes: { ...config.differentiatedTypes, plasmaCell: { ...config.differentiatedTypes.plasmaCell, projectileSpeed: 1000, attacksPerSecond: 0.1 } },
    });
    const run = runWith(cfg, ['bCell']);
    advanceRun(run, cfg.simStepSeconds * 2);
    expect(run.projectiles).toHaveLength(1);
    differentiate(run, 0, 'plasmaCell');
    advanceRun(run, 1);
    expect(run.damageThisRun.bySource.bCell).toBe(5);
    expect(run.damageThisRun.bySource.plasmaCell).toBe(0);
  });
});

/** A Differentiated Type's config with some fields replaced. */
const tweak = <K extends DifferentiatedTypeId>(id: K, fields: Partial<GameConfig['differentiatedTypes'][K]>) => ({
  differentiatedTypes: { ...config.differentiatedTypes, [id]: { ...config.differentiatedTypes[id], ...fields } },
});

describe('M1 Macrophage', () => {
  it('Engulfs below 60 % HP and digests for 0.5 s', () => {
    // 100 HP, 25 damage at 1 attack/s: 75, 50 after two strikes (t ≈ 0, 1); the third (t ≈ 2) Engulfs 50 HP ≤ 60.
    const cfg = arena({
      ...tweak('m1Macrophage', { range: 110, attacksPerSecond: 1, damage: 25 }),
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, hp: 100 } },
    });
    const run = runWith(cfg, ['macrophage', 'm1Macrophage']);
    advanceRun(run, 1.5);
    expect(run.pathogens[0]!.hp).toBe(50);
    advanceRun(run, 1);
    expect(run.pathogens).toEqual([]);
    const immuneCell = run.slots[0]!.immuneCell!;
    expect(immuneCell.lastStrike).toMatchObject({ engulf: true });
    expect(immuneCell.digestionSeconds).toBeGreaterThan(0);
    expect(immuneCell.digestionSeconds).toBeLessThanOrEqual(0.5);
  });

  it('Engulfs an Opsonized Pathogen already below 80 % HP', () => {
    // A B Cell without damage Opsonizes the Pathogen (+75 %) right after the first strike of 10 (100 → 90);
    // the second strike deals 17.5 (→ 72.5 HP: above 60 %, below 80 %), the third Engulfs it.
    const cfg = arena({
      ...tweak('m1Macrophage', { range: 110, attacksPerSecond: 1, damage: 10 }),
      immuneCellTypes: { ...arena().immuneCellTypes, bCell: { ...arena().immuneCellTypes.bCell, damage: 0, projectileSpeed: 100_000 } },
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, hp: 100 } },
    });
    const run = runWith(cfg, ['bCell'], ['macrophage', 'm1Macrophage']);
    advanceRun(run, 1.5);
    expect(run.pathogens[0]!.opsonization).not.toBeNull();
    expect(run.pathogens[0]!.hp).toBeCloseTo(72.5, 9);
    advanceRun(run, 1);
    expect(run.pathogens).toEqual([]);
    expect(run.slots[1]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });
  });
});

describe('M2 Macrophage', () => {
  /** A Pathogen spawns touching the Lymph Node (100 max HP) and wears it down at 10 HP/s; Immune Cells cannot reach it. */
  const underAttack = (regenerationPerSecond = 0) =>
    arena({
      battlefield: { radius: 50 },
      lymphNode: { ...arena().lymphNode, maxHp: 100, regenerationPerSecond },
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, contactDamagePerSecond: 10 } },
      ...tweak('m2Macrophage', { range: 0 }),
      immuneCellTypes: { ...arena().immuneCellTypes, macrophage: { ...arena().immuneCellTypes.macrophage, range: 0 } },
    });

  it('Tissue Repair adds 0.5 HP/s at Level 1 to the Lymph Node regeneration', () => {
    const plain = runWith(underAttack(0.25), ['macrophage']);
    const repaired = runWith(underAttack(0.25), ['macrophage', 'm2Macrophage']);
    expect(repaired.slots[0]!.immuneCell!.tissueRepairPerSecond).toBe(0.5);
    expect(plain.slots[0]!.immuneCell!.tissueRepairPerSecond).toBe(0);
    advanceRun(plain, 2);
    advanceRun(repaired, 2);
    // The first two steps heal nothing: the Lymph Node is at full HP until the Pathogen's contact damage starts.
    expect(repaired.lymphNode.hp - plain.lymphNode.hp).toBeCloseTo(0.5 * (2 - 2 * config.simStepSeconds), 6);
  });

  it('never heals the Lymph Node above its max HP', () => {
    const run = runWith(arena({ lymphNode: { ...arena().lymphNode, maxHp: 100 } }), ['macrophage', 'm2Macrophage']);
    advanceRun(run, 2);
    expect(run.lymphNode.hp).toBe(100);
  });

  it('Tissue Repair grows with Level like damage, milestones included', () => {
    // Level 10: 0.5 × (1 + 9 × 25 %) × 2.
    const run = createRun(richConfig, 1, allUnlocked);
    placeImmuneCell(run, 0, 'macrophage');
    levelUpTo(run, 0, 5);
    differentiate(run, 0, 'm2Macrophage');
    expect(run.slots[0]!.immuneCell!.tissueRepairPerSecond).toBeCloseTo(1, 9);
    levelUpTo(run, 0, 10);
    expect(run.slots[0]!.immuneCell!.tissueRepairPerSecond).toBeCloseTo(3.25, 9);
  });

  it('deals half the Macrophage damage and never Engulfs', () => {
    // 100 HP, 12.5 per strike at 1 attack/s: eight strikes destroy it, none of them an Engulf.
    const cfg = arena({
      ...tweak('m2Macrophage', { range: 110, attacksPerSecond: 1 }),
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, hp: 100 } },
    });
    const run = runWith(cfg, ['macrophage', 'm2Macrophage']);
    advanceRun(run, 6.5);
    expect(run.pathogens[0]!.hp).toBe(12.5);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
  });
});

describe('Degranulating Neutrophil', () => {
  /** One attack every 10 s on Pathogens 100 away (spawned `groupSize` at one spot); range 110. */
  const degranulationArena = (groupSize = 1, hp = 1000) =>
    arena({
      ...tweak('degranulatingNeutrophil', { range: 110, attacksPerSecond: 0.1 }),
      immuneCellTypes: { ...arena().immuneCellTypes, bCell: { ...arena().immuneCellTypes.bCell, damage: 0, attacksPerSecond: 0.1, projectileSpeed: 100_000 } },
      pathogenTypes: {
        ...arena().pathogenTypes,
        streptococcus: { ...arena().pathogenTypes.streptococcus, hp, spawnGroup: { size: groupSize, spread: 0 } },
      },
    });

  it('bursts without Slow, and every Pathogen hit, splash included, takes 60 % of the hit per second for 3 s', () => {
    const run = runWith(degranulationArena(2), ['neutrophil', 'degranulatingNeutrophil']);
    advanceRun(run, 0.5);
    for (const pathogen of run.pathogens) {
      expect(pathogen.slow).toBeNull();
      expect(pathogen.degranulation).toMatchObject({ strength: 6, source: 'degranulatingNeutrophil' });
    }
    advanceRun(run, 3);
    // 10 from the burst, then 6 per second for 3 s.
    expect(run.pathogens.map((p) => p.hp)).toEqual([expect.closeTo(972, 6), expect.closeTo(972, 6)]);
    expect(run.pathogens.every((p) => p.degranulation === null)).toBe(true);
    expect(run.damageThisRun.bySource.degranulatingNeutrophil).toBeCloseTo(2 * 28, 6);
  });

  it('is Chemical damage through the usual damage path: Opsonization raises it', () => {
    // A B Cell without damage Opsonizes (+75 %) right after the burst: 6 × 1.75 per second for 3 s.
    const run = runWith(degranulationArena(), ['bCell'], ['neutrophil', 'degranulatingNeutrophil']);
    advanceRun(run, 3.5);
    expect(run.pathogens[0]!.hp).toBeCloseTo(1000 - 10 - 6 * 1.75 * 3, 6);
  });

  it('can destroy a Pathogen, which pays its ATP reward like any other kill', () => {
    // 15 HP: 10 from the burst, the last 5 from Degranulation within a second.
    const cfg = degranulationArena(1, 15);
    const run = runWith(
      { ...cfg, pathogenTypes: { ...cfg.pathogenTypes, streptococcus: { ...cfg.pathogenTypes.streptococcus, atpReward: 4 } } },
      ['neutrophil', 'degranulatingNeutrophil'],
    );
    const atp = run.atp;
    advanceRun(run, 1.5);
    expect(run.pathogens).toEqual([]);
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(atp + 4);
    expect(run.damageThisRun.bySource.degranulatingNeutrophil).toBeCloseTo(15, 9);
  });

  it('does not stack: the strongest applies, a repeat hit refreshes it', () => {
    // Slot 0 at Level 3 (15 damage → 9/s) and Slot 1 at Level 1 (6/s) burst in the same step.
    const run = runWith(degranulationArena(), ['neutrophil', 'degranulatingNeutrophil'], ['neutrophil', 'degranulatingNeutrophil']);
    purchaseImmuneCellLevel(run, 0);
    purchaseImmuneCellLevel(run, 0);
    advanceRun(run, 2);
    expect(run.pathogens[0]!.degranulation).toMatchObject({ strength: 9 });
    // The status ran out at t ≈ 3; Slot 0 (0.11 attacks/s at Level 3) bursts again at t ≈ 9.1 and refreshes it to 3 s.
    advanceRun(run, 7.5);
    expect(run.pathogens[0]!.degranulation!.secondsLeft).toBeGreaterThan(2.4);

    // A repeat hit as strong refreshes: bursts every 2 s keep it going past the first 3 s.
    const cfg = degranulationArena();
    const repeated = runWith(
      { ...cfg, differentiatedTypes: { ...cfg.differentiatedTypes, degranulatingNeutrophil: { ...cfg.differentiatedTypes.degranulatingNeutrophil, attacksPerSecond: 0.5 } } },
      ['neutrophil', 'degranulatingNeutrophil'],
    );
    advanceRun(repeated, 3.5);
    expect(repeated.pathogens[0]!.degranulation).toMatchObject({ strength: 6 });
    expect(repeated.pathogens[0]!.degranulation!.secondsLeft).toBeCloseTo(1.53, 1);
  });
});

describe('NETotic Neutrophil', () => {
  /** Range 110 over Pathogens 100 away, moving inward at `speed`; NETotic Neutrophil without damage. */
  const netArena = (attacksPerSecond: number, speed = 0) =>
    arena({
      ...tweak('netoticNeutrophil', { range: 110, attacksPerSecond, damage: 0 }),
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, speed } },
    });

  it('attacks at 0.7 attacks/s and otherwise bursts like a Neutrophil, Slow included', () => {
    expect(immuneCellLevelStats(config, 'netoticNeutrophil', 1)).toMatchObject({ damage: 10, attacksPerSecond: 0.7, range: 80 });
    expect(config.differentiatedTypes.netoticNeutrophil).toMatchObject({ splashRadius: 35, slow: { strength: 0.4, durationSeconds: 1.5 } });
  });

  it('every attack lays a NET of radius 40 for 4 s at its target, which deals no damage', () => {
    const run = runWith(netArena(0.1), ['neutrophil', 'netoticNeutrophil']);
    expect(run.nets).toEqual([]);
    advanceRun(run, 0.5);
    const [pathogen] = run.pathogens;
    expect(run.nets).toHaveLength(1);
    expect(run.nets[0]).toMatchObject({
      x: pathogen!.x,
      y: pathogen!.y,
      radius: 40,
      durationSeconds: 4,
      immuneCellId: run.slots[0]!.immuneCell!.id,
    });
    expect(run.nets[0]!.secondsLeft).toBeCloseTo(4 - 0.5 + 2 * config.simStepSeconds, 6);
    advanceRun(run, 3);
    expect(run.pathogens[0]!.hp).toBe(1000);
    advanceRun(run, 1); // t = 4.5
    expect(run.nets).toEqual([]);
  });

  it('slows the Pathogens inside it by 70 %; the Slow ends soon after the NET does', () => {
    // A Pathogen walks inward at 10/s through the NET laid where it was at t ≈ 0; one attack every 10 s.
    const run = runWith(netArena(0.1, 10), ['neutrophil', 'netoticNeutrophil']);
    advanceRun(run, 2);
    expect(run.pathogens[0]!.slow).toMatchObject({ strength: 0.7 });
    const at = () => Math.hypot(run.pathogens[0]!.x, run.pathogens[0]!.y);
    let before = at();
    advanceRun(run, 1);
    expect(before - at()).toBeCloseTo(3, 6);
    advanceRun(run, 1.5); // t = 4.5: the NET is gone
    expect(run.pathogens[0]!.slow).toBeNull();
    before = at();
    advanceRun(run, 1);
    expect(before - at()).toBeCloseTo(10, 6);
  });

  it('keeps at most 2 NETs per NETotic Neutrophil: a new one replaces its oldest', () => {
    const run = runWith(netArena(2), ['neutrophil', 'netoticNeutrophil'], ['neutrophil', 'netoticNeutrophil']);
    advanceRun(run, 1.6); // 4 attacks each
    const [first, second] = run.slots.map((slot) => slot.immuneCell?.id);
    expect(run.nets.filter((net) => net.immuneCellId === first)).toHaveLength(2);
    expect(run.nets.filter((net) => net.immuneCellId === second)).toHaveLength(2);
    // The newest two: about 0.5 and 1 s old.
    expect(run.nets.map((net) => net.secondsLeft).every((secondsLeft) => secondsLeft > 2.9)).toBe(true);
  });

  it('leaves the NETs of an Immune Cell removed by Apoptosis until they expire', () => {
    const run = runWith(netArena(0.1), ['neutrophil', 'netoticNeutrophil']);
    advanceRun(run, 0.5);
    triggerApoptosis(run, 0);
    advanceRun(run, 1);
    expect(run.nets).toHaveLength(1);
    advanceRun(run, 3);
    expect(run.nets).toEqual([]);
  });
});

describe('Plasma Cell', () => {
  /** Pathogens spawned `groupSize` at one spot 100 away (ties go to the earliest spawned); fast antibodies. */
  const groupArena = (groupSize: number, fields: Partial<GameConfig['differentiatedTypes']['plasmaCell']> = {}) =>
    arena({
      ...tweak('plasmaCell', { projectileSpeed: 100_000, attacksPerSecond: 1, ...fields }),
      pathogenTypes: {
        ...arena().pathogenTypes,
        streptococcus: { ...arena().pathogenTypes.streptococcus, spawnGroup: { size: groupSize, spread: 0 } },
      },
    });

  it('fires 3 antibodies of 2 damage per attack at 3 different Pathogens, each Opsonizing +75 % for 4 s', () => {
    const run = runWith(groupArena(4), ['bCell', 'plasmaCell']);
    advanceRun(run, 0.5);
    expect(run.pathogens.map((p) => p.hp)).toEqual([998, 998, 998, 1000]);
    expect(run.pathogens.map((p) => p.opsonization?.strength ?? null)).toEqual([0.75, 0.75, 0.75, null]);
    expect(run.pathogens[0]!.opsonization!.secondsLeft).toBeGreaterThan(3.4);
    expect(run.damageThisRun.bySource.plasmaCell).toBe(6);
  });

  it('prefers Pathogens not Opsonized, then the nearest ones, never the same one twice in an attack', () => {
    // Attack 1: Pathogens 1–3. Attack 2: Pathogen 4 (not Opsonized), then the nearest Opsonized: 1 and 2.
    const run = runWith(groupArena(4), ['bCell', 'plasmaCell']);
    advanceRun(run, 1.5);
    expect(run.pathogens.map((p) => p.hp)).toEqual([998 - 3.5, 998 - 3.5, 998, 998]);
  });

  it('fires fewer antibodies with fewer Pathogens in range', () => {
    const run = runWith(groupArena(2, { projectileSpeed: 10 }), ['bCell', 'plasmaCell']);
    advanceRun(run, 0.5);
    expect(run.projectiles.map((p) => p.targetId)).toEqual(run.pathogens.map((p) => p.id));
    expect(run.projectiles.every((p) => p.source === 'plasmaCell' && p.damage === 2)).toBe(true);
  });
});

describe('Memory B Cell', () => {
  it('deals 12 at 0.6 attacks/s with range 200', () => {
    expect(immuneCellLevelStats(config, 'memoryBCell', 1)).toMatchObject({ damage: 12, attacksPerSecond: 0.6, range: 200 });
  });

  it('aims at the Pathogen in range with the most HP, and Opsonizes it by +100 % for 8 s', () => {
    // Two Pathogens on one spot; a Macrophage (Slot 0) strikes the first in the same step, before the Memory B Cell aims.
    const cfg = arena({
      ...tweak('memoryBCell', { projectileSpeed: 100_000, attacksPerSecond: 0.1 }),
      immuneCellTypes: {
        ...arena().immuneCellTypes,
        macrophage: { ...arena().immuneCellTypes.macrophage, range: 110, damage: 50, attacksPerSecond: 0.1, engulfThreshold: 0 },
      },
      pathogenTypes: { ...arena().pathogenTypes, streptococcus: { ...arena().pathogenTypes.streptococcus, spawnGroup: { size: 2, spread: 0 } } },
    });
    const run = runWith(cfg, ['macrophage'], ['bCell', 'memoryBCell']);
    advanceRun(run, 0.5);
    expect(run.pathogens.map((p) => p.hp)).toEqual([950, 988]);
    expect(run.pathogens[1]!.opsonization).toMatchObject({ strength: 1 });
    advanceRun(run, 7.4);
    expect(run.pathogens[1]!.opsonization).not.toBeNull();
    advanceRun(run, 0.2);
    expect(run.pathogens[1]!.opsonization).toBeNull();
  });
});
