import { describe, expect, it } from 'vitest';
import { adaptationIds, config as balanceConfig, runUpgradeIds, type AdaptationConfig, type GameConfig, type RunUpgradeId } from '../data/config';
import { noAdaptations, type AdaptationLevels } from './metaProgress';
import {
  advanceRun,
  apoptosisRefund,
  createRun,
  damageSources,
  immuneCellLevelStats,
  type DamageSource,
  nextMilestoneLevel,
  placeImmuneCell,
  purchaseImmuneCellLevel,
  purchaseRunUpgrade,
  contract,
  triggerApoptosis,
  newPathogenTypes,
  secondsIntoWave,
  wavePathogenTypes,
} from './run';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';

/** Slot Site bonuses off: these tests pin numbers that must not depend on the random Slot Site layout. */
const config = withoutSlotSiteBonuses(balanceConfig);

type ConfigOverrides = {
  [K in keyof GameConfig]?: GameConfig[K] extends number ? number : Partial<GameConfig[K]>;
};

/** The real config with some sections partially overridden, to isolate one behaviour. */
function withConfig(overrides: ConfigOverrides): GameConfig {
  const merged: Record<string, unknown> = { ...config };
  for (const [key, value] of Object.entries(overrides)) {
    const base = (config as unknown as Record<string, unknown>)[key];
    merged[key] = typeof value === 'object' ? { ...(base as object), ...value } : value;
  }
  return merged as unknown as GameConfig;
}

const distanceFromLymphNode = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);

/** A Lymph Node that never attacks, so Pathogens are left alone. */
const passiveLymphNode = { range: 0 };

describe('Run', () => {
  it('starts in Wave 1 with no ATP, no Pathogens and a full-HP Lymph Node at the centre', () => {
    const run = createRun(config, 1);

    expect(run.wave).toBe(1);
    expect(run.atp).toBe(0);
    expect(run.pathogens).toEqual([]);
    expect(run.projectiles).toEqual([]);
    expect(run.runEnd).toBeNull();
    expect(run.lymphNode.x).toBe(0);
    expect(run.lymphNode.y).toBe(0);
    expect(run.lymphNode.hp).toBe(config.lymphNode.maxHp);
    expect(run.lymphNode.maxHp).toBe(config.lymphNode.maxHp);
  });

  it('spawns the first Pathogen at once, then one every spawn interval, on the battlefield edge', () => {
    const cfg = withConfig({
      lymphNode: passiveLymphNode,
      pathogenTypes: { streptococcus: { ...config.pathogenTypes.streptococcus, speed: 0 } },
      waves: { spawnIntervalSeconds: 2 },
    });
    const run = createRun(cfg, 1);

    advanceRun(run, cfg.simStepSeconds);
    expect(run.pathogens).toHaveLength(1);
    advanceRun(run, 1.5);
    expect(run.pathogens).toHaveLength(1);

    advanceRun(run, 1);
    expect(run.pathogens).toHaveLength(2);
    advanceRun(run, 2);
    expect(run.pathogens).toHaveLength(3);
    for (const pathogen of run.pathogens) {
      expect(distanceFromLymphNode(pathogen)).toBeCloseTo(cfg.battlefield.radius, 6);
      expect(pathogen.pathogenTypeId).toBe('streptococcus');
    }
  });

  it('places spawns at seeded angles: same seed, same positions; other seed, other positions', () => {
    const positions = (seed: number) => {
      const run = createRun(config, seed);
      advanceRun(run, 10);
      return run.pathogens.map(({ x, y }) => [x, y]);
    };

    expect(positions(7)).toEqual(positions(7));
    expect(positions(7)).not.toEqual(positions(8));
  });

  it('moves Pathogens radially toward the Lymph Node; on contact they stop and deal damage per second', () => {
    const streptococcus = {
      ...config.pathogenTypes.streptococcus,
      speed: 50,
      radius: 10,
      contactDamagePerSecond: 0.5,
    };
    const cfg = withConfig({
      battlefield: { radius: 400 },
      lymphNode: { ...passiveLymphNode, radius: 40, maxHp: 100, regenerationPerSecond: 0 },
      pathogenTypes: { streptococcus },
      waves: { spawnIntervalSeconds: 100, durationSeconds: 1000 },
    });
    const run = createRun(cfg, 3);

    advanceRun(run, cfg.simStepSeconds); // the first Pathogen spawns on the first step
    const [spawned] = run.pathogens;
    const spawnAngle = Math.atan2(spawned!.y, spawned!.x);

    advanceRun(run, 1);
    const [moving] = run.pathogens;
    expect(distanceFromLymphNode(moving!)).toBeCloseTo(350, 6);
    expect(Math.atan2(moving!.y, moving!.x)).toBeCloseTo(spawnAngle, 9);
    expect(run.lymphNode.hp).toBe(100);

    // Contact (Lymph Node radius + Pathogen radius = 50) is reached at t ≈ 350/50 = 7.
    advanceRun(run, 100); // t ≈ 101
    const [touching] = run.pathogens;
    expect(distanceFromLymphNode(touching!)).toBeCloseTo(50, 6);
    expect(run.lymphNode.hp).toBeCloseTo(100 - 94 * 0.5, 6);
  });

  describe('Lymph Node attack', () => {
    const singleTargetConfig = withConfig({
      lymphNode: {
        range: 500,
        damage: 4,
        attacksPerSecond: 1,
        projectileSpeed: 100,
        atpGainMultiplier: 2,
      },
      pathogenTypes: {
        streptococcus: { ...config.pathogenTypes.streptococcus, speed: 0, hp: 10, atpReward: 3 },
      },
      battlefield: { radius: 400 },
      waves: { spawnIntervalSeconds: 100, durationSeconds: 1000 },
    });

    it('fires homing projectiles that deal Neutral damage on impact after their travel time', () => {
      const run = createRun(singleTargetConfig, 5);
      advanceRun(run, 0.5);

      const [pathogen] = run.pathogens;
      expect(run.projectiles).toHaveLength(1);
      expect(run.projectiles[0]!.targetId).toBe(pathogen!.id);
      expect(run.projectiles[0]!.damageType).toBe('neutral');
      expect(pathogen!.hp).toBe(10);

      // 400 units at 100/s: the first shot lands about 4 s after it was fired.
      advanceRun(run, 4);
      expect(run.pathogens[0]!.hp).toBe(6);
    });

    it('destroys a Pathogen at 0 HP, pays ATP reward × ATP gain multiplier, and drops projectiles still flying at it', () => {
      const run = createRun(singleTargetConfig, 5);
      advanceRun(run, 4.5);
      expect(run.projectiles.length).toBeGreaterThan(1);

      // Third hit (~t = 6) takes 10 HP below zero.
      advanceRun(run, 2);
      expect(run.pathogens).toEqual([]);
      expect(run.projectiles).toEqual([]);
      expect(run.atp).toBe(6);
      expect(run.pathogensDestroyed).toBe(1);
    });

    it('always targets the nearest Pathogen within range', () => {
      const cfg = withConfig({
        lymphNode: { range: 250, damage: 0.01, attacksPerSecond: 3, maxHp: 1e9 },
        pathogenTypes: { streptococcus: { ...config.pathogenTypes.streptococcus, speed: 40 } },
        waves: { spawnIntervalSeconds: 0.5 },
      });
      const run = createRun(cfg, 11);
      const seenProjectiles = new Set<number>();
      let shots = 0;

      for (let i = 0; i < 60 * 20; i++) {
        advanceRun(run, cfg.simStepSeconds);
        const pathogens = run.pathogens.map((p) => ({ id: p.id, distance: distanceFromLymphNode(p) }));
        for (const projectile of run.projectiles) {
          if (seenProjectiles.has(projectile.id)) continue;
          seenProjectiles.add(projectile.id);
          shots++;
          const inRange = pathogens.filter((p) => p.distance <= cfg.lymphNode.range);
          const nearest = inRange.reduce((a, b) => (b.distance < a.distance ? b : a));
          expect(projectile.targetId).toBe(nearest.id);
        }
      }
      expect(shots).toBeGreaterThan(10);
    });

    it('holds fire while no Pathogen is in range', () => {
      const run = createRun(withConfig({ lymphNode: { range: 100 } }), 1);
      advanceRun(run, 3);
      expect(run.pathogens.length).toBeGreaterThan(0);
      expect(run.projectiles).toEqual([]);
    });
  });

  describe('Waves', () => {
    const waveConfig = withConfig({
      lymphNode: passiveLymphNode,
      pathogenTypes: { streptococcus: { ...config.pathogenTypes.streptococcus, speed: 0, hp: 10 } },
      waves: { durationSeconds: 10, spawnIntervalSeconds: 1, spawnRateGrowth: 2, hpGrowth: 1.5 },
    });

    it('starts a new Wave every Wave duration, regardless of remaining Pathogens', () => {
      const run = createRun(waveConfig, 1);
      advanceRun(run, 9.9);
      expect(run.wave).toBe(1);
      advanceRun(run, 0.2);
      expect(run.wave).toBe(2);
      advanceRun(run, 25);
      expect(run.wave).toBe(4);
    });

    it('scales spawn rate and Pathogen HP with the Wave number', () => {
      const run = createRun(waveConfig, 1);
      advanceRun(run, 10.5);
      const spawnedInWave1 = run.pathogens.filter((p) => p.maxHp === 10).length;
      expect(spawnedInWave1).toBe(10); // t = 0…9; the spawn at t = 10 already belongs to Wave 2

      advanceRun(run, 10); // through Wave 2 into Wave 3
      const before = run.pathogens.length;
      advanceRun(run, 9); // t = 20.5 → 29.5, all in Wave 3
      const wave3 = run.pathogens.slice(before);
      expect(wave3).toHaveLength(36); // 4 spawns per second for 9 s
      expect(wave3.every((p) => p.maxHp === 22.5 && p.hp === 22.5)).toBe(true);
    });
  });

  describe('Run Upgrades', () => {
    const upgrade = { baseCost: 10, costGrowth: 2, effectPerLevel: 1, maxLevel: 3 };
    const upgradeConfig = withConfig({
      startingAtp: 100,
      lymphNode: {
        damage: 10,
        attacksPerSecond: 1,
        range: 200,
        maxHp: 100,
        regenerationPerSecond: 0,
        atpGainMultiplier: 1,
      },
      runUpgrades: Object.fromEntries(runUpgradeIds.map((id) => [id, upgrade])) as GameConfig['runUpgrades'],
    });

    it('starts every Run Upgrade at level 0 with its base cost', () => {
      const run = createRun(upgradeConfig, 1);
      for (const id of runUpgradeIds) {
        expect(run.runUpgrades[id]).toEqual({ level: 0, cost: 10 });
      }
    });

    it('spends ATP, raises the level and grows the cost exponentially', () => {
      const run = createRun(upgradeConfig, 1);

      expect(purchaseRunUpgrade(run, 'damage')).toEqual({ ok: true });
      expect(run.atp).toBe(90);
      expect(run.runUpgrades.damage).toEqual({ level: 1, cost: 20 });

      purchaseRunUpgrade(run, 'damage');
      expect(run.atp).toBe(70);
      expect(run.runUpgrades.damage).toEqual({ level: 2, cost: 40 });
    });

    it('rounds every cost up to a whole number of ATP, so a cost can be paid exactly', () => {
      const fractionalGrowth = { baseCost: 5, costGrowth: 1.15, effectPerLevel: 1, maxLevel: Infinity };
      const run = createRun(
        withConfig({
          startingAtp: 13,
          runUpgrades: { ...upgradeConfig.runUpgrades, damage: fractionalGrowth },
        }),
        1,
      );

      purchaseRunUpgrade(run, 'damage');
      expect(run.runUpgrades.damage.cost).toBe(6); // 5 × 1.15 = 5.75 → 6
      expect(run.atp).toBe(8);

      purchaseRunUpgrade(run, 'damage');
      expect(run.runUpgrades.damage.cost).toBe(7); // 5 × 1.15² = 6.61 → 7
      expect(run.atp).toBe(2);
    });

    const raisedStat: [RunUpgradeId, (run: ReturnType<typeof createRun>) => number, number][] = [
      ['damage', (run) => run.lymphNode.damage, 11],
      ['attackSpeed', (run) => run.lymphNode.attacksPerSecond, 2],
      ['range', (run) => run.lymphNode.range, 201],
      ['maxHp', (run) => run.lymphNode.maxHp, 101],
      ['regeneration', (run) => run.lymphNode.regenerationPerSecond, 1],
      ['atpGain', (run) => run.lymphNode.atpGainMultiplier, 2],
    ];
    it.each(raisedStat)('%s raises its Lymph Node stat by the effect per level', (id, stat, expected) => {
      const run = createRun(upgradeConfig, 1);
      purchaseRunUpgrade(run, id);
      expect(stat(run)).toBe(expected);
    });

    it('a max HP upgrade also adds the gained HP to current HP', () => {
      const run = createRun(upgradeConfig, 1);
      purchaseRunUpgrade(run, 'maxHp');
      expect(run.lymphNode.hp).toBe(101);
    });

    it('fails cleanly without enough ATP', () => {
      const run = createRun(withConfig({ ...upgradeConfig, startingAtp: 9 }), 1);
      expect(purchaseRunUpgrade(run, 'range')).toEqual({ ok: false, reason: 'insufficientAtp' });
      expect(run.atp).toBe(9);
      expect(run.runUpgrades.range).toEqual({ level: 0, cost: 10 });
      expect(run.lymphNode.range).toBe(200);
    });

    it('fails at the max level', () => {
      const run = createRun(upgradeConfig, 1);
      for (let i = 0; i < 3; i++) purchaseRunUpgrade(run, 'range');
      expect(purchaseRunUpgrade(run, 'range')).toEqual({ ok: false, reason: 'maxLevel' });
      expect(run.atp).toBe(30);
      expect(run.runUpgrades.range.level).toBe(3);
    });
  });

  describe('Adaptations', () => {
    const adaptation: AdaptationConfig = { branch: 'body', revealWave: 0, baseCost: 1, costGrowth: 1, effectPerLevel: 0, maxLevel: Infinity };
    const adaptationConfig = withConfig({
      startingAtp: 5,
      lymphNode: { damage: 10, maxHp: 100, regenerationPerSecond: 0, atpGainMultiplier: 1 },
      runUpgrades: Object.fromEntries(
        runUpgradeIds.map((id) => [id, { baseCost: 10, costGrowth: 2, effectPerLevel: 1, maxLevel: Infinity }]),
      ) as GameConfig['runUpgrades'],
      adaptations: {
        ...(Object.fromEntries(adaptationIds.map((id) => [id, adaptation])) as GameConfig['adaptations']),
        strongerLymphNode: { ...adaptation, effectPerLevel: 0.5 },
        resilience: { ...adaptation, effectPerLevel: 0.2 },
        healing: { ...adaptation, effectPerLevel: 0.5 },
        atpReserve: { ...adaptation, effectPerLevel: 10 },
        efficientMetabolism: { ...adaptation, effectPerLevel: 0.1 },
        cheaperSynthesis: { ...adaptation, effectPerLevel: 0.25 },
      },
    });
    const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });

    it('without Adaptations, a Run starts exactly as configured', () => {
      const run = createRun(adaptationConfig, 1, noAdaptations);
      expect(run.lymphNode).toEqual(createRun(adaptationConfig, 1).lymphNode);
      expect(run.lymphNode.damage).toBe(10);
      expect(run.atp).toBe(5);
      expect(run.runUpgrades.damage.cost).toBe(10);
    });

    it('raise the starting Lymph Node regeneration, ATP gain and starting ATP by effect × level', () => {
      const run = createRun(adaptationConfig, 1, levels({ healing: 3, atpReserve: 2, efficientMetabolism: 2 }));
      expect(run.lymphNode.regenerationPerSecond).toBe(1.5);
      expect(run.lymphNode.atpGainMultiplier).toBeCloseTo(1.2, 9);
      expect(run.atp).toBe(25);
    });

    it('Stronger Lymph Node and Resilience multiply the Lymph Node damage and max HP by a percentage', () => {
      const run = createRun(adaptationConfig, 1, levels({ strongerLymphNode: 1, resilience: 1 }));
      expect(run.lymphNode.damage).toBe(15); // 10 × 1.5
      expect(run.lymphNode.maxHp).toBe(120); // 100 × 1.2
      expect(run.lymphNode.hp).toBe(120);
    });

    it('the percentage compounds per level, so each level adds the same share of the current value', () => {
      const run = createRun(adaptationConfig, 1, levels({ strongerLymphNode: 2, resilience: 3 }));
      expect(run.lymphNode.damage).toBe(22.5); // 10 × 1.5²
      expect(run.lymphNode.maxHp).toBeCloseTo(172.8, 9); // 100 × 1.2³
    });

    it('the percentage applies to Run Upgrades too: (base + Run Upgrades) × Adaptation', () => {
      const run = createRun(adaptationConfig, 1, levels({ strongerLymphNode: 1, resilience: 1, atpReserve: 10 }));
      purchaseRunUpgrade(run, 'damage');
      purchaseRunUpgrade(run, 'maxHp');
      expect(run.lymphNode.damage).toBe(16.5); // (10 + 1) × 1.5
      expect(run.lymphNode.maxHp).toBeCloseTo(121.2, 9); // (100 + 1) × 1.2
      expect(run.lymphNode.hp).toBeCloseTo(121.2, 9);
    });

    it('Cheaper Synthesis multiplies Run Upgrade costs per level, keeping them whole ATP', () => {
      const run = createRun(adaptationConfig, 1, levels({ cheaperSynthesis: 2, atpReserve: 10 }));
      expect(run.runUpgrades.damage.cost).toBe(6); // 10 × 0.75² = 5.625 → 6
      purchaseRunUpgrade(run, 'damage');
      expect(run.atp).toBe(99);
      expect(run.runUpgrades.damage.cost).toBe(12); // 20 × 0.5625 = 11.25 → 12
    });

    it('never makes a Run Upgrade cheaper than 1 ATP', () => {
      const free = withConfig({
        ...adaptationConfig,
        adaptations: { ...adaptationConfig.adaptations, cheaperSynthesis: { ...adaptation, effectPerLevel: 1 } },
      });
      expect(createRun(free, 1, levels({ cheaperSynthesis: 1 })).runUpgrades.damage.cost).toBe(1);
    });
  });

  describe('Lymph Node HP', () => {
    // The first Pathogen spawns at once, reaches contact at t ≈ 350/50 = 7 and deals 2 HP/s.
    // The next one only spawns at t = 100.
    const contactConfig = withConfig({
      battlefield: { radius: 400 },
      lymphNode: { ...passiveLymphNode, radius: 40, maxHp: 100, regenerationPerSecond: 1 },
      pathogenTypes: {
        streptococcus: { ...config.pathogenTypes.streptococcus, speed: 50, radius: 10, contactDamagePerSecond: 2 },
      },
      waves: { spawnIntervalSeconds: 100, durationSeconds: 30, spawnRateGrowth: 1 },
    });

    it('regenerates over time, never above max HP', () => {
      const run = createRun(contactConfig, 1);
      advanceRun(run, 17 + contactConfig.simStepSeconds); // spawned on step 1: 10 s of contact, −2/s damage, +1/s regeneration
      expect(run.lymphNode.hp).toBeCloseTo(90, 6);
      expect(run.lymphNode.maxHp).toBe(100);

      const healthy = createRun(contactConfig, 1);
      advanceRun(healthy, 5); // before contact
      expect(healthy.lymphNode.hp).toBe(100);
    });

    it('Collapses at 0 HP: the Run ends with a summary and stops advancing', () => {
      const run = createRun(withConfig({ ...contactConfig, lymphNode: { ...contactConfig.lymphNode, regenerationPerSecond: 0 } }), 1);
      advanceRun(run, 60); // 100 HP at 2 HP/s → Collapse at t ≈ 57
      expect(run.lymphNode.hp).toBe(0);
      expect(run.runEnd).not.toBeNull();
      expect(run.runEnd!.reason).toBe('collapse');
      expect(run.runEnd!.waveReached).toBe(2); // t ≈ 57 with 30 s Waves
      expect(run.runEnd!.pathogensDestroyed).toBe(0);
      expect(run.runEnd!.durationSeconds).toBeCloseTo(57, 1);

      const frozen = JSON.stringify(run);
      advanceRun(run, 100);
      expect(JSON.stringify(run)).toBe(frozen);
      expect(purchaseRunUpgrade(run, 'damage')).toEqual({ ok: false, reason: 'runEnded' });
    });
  });

  it('Contraction ends the Run at once with the same kind of summary', () => {
    const run = createRun(withConfig({ waves: { durationSeconds: 20 } }), 1);
    advanceRun(run, 45);
    contract(run);

    expect(run.runEnd).toEqual({
      reason: 'contraction',
      waveReached: 3,
      pathogensDestroyed: run.pathogensDestroyed,
      durationSeconds: run.elapsedSeconds,
      resistance: { phagocytosis: 0, chemical: 0, targeted: 0 },
      bossDefeats: [],
    });
    expect(run.elapsedSeconds).toBeCloseTo(45, 6);
    advanceRun(run, 10);
    expect(run.elapsedSeconds).toBeCloseTo(45, 6);
  });

  describe('determinism (ADR 0001)', () => {
    const snapshot = (run: ReturnType<typeof createRun>) => ({
      elapsedSeconds: run.elapsedSeconds,
      wave: run.wave,
      atp: run.atp,
      lymphNode: run.lymphNode,
      pathogens: run.pathogens,
      projectiles: run.projectiles,
      slots: run.slots,
      runEnd: run.runEnd,
    });

    it('gives the same Run for the same seed, Immune Cells included', () => {
      const allSlots = { ...noAdaptations, macrophage: 1, neutrophil: 1, lymphVessel: 7, atpReserve: 100 };
      const a = createRun(config, 42, allSlots);
      const b = createRun(config, 42, allSlots);
      for (const run of [a, b]) for (let slot = 0; slot < 4; slot++) placeImmuneCell(run, slot, slot % 2 ? 'neutrophil' : 'macrophage');
      advanceRun(a, 60);
      advanceRun(b, 60);
      expect(a.slots[0]!.immuneCell!.lastStrike).not.toBeNull();
      expect(snapshot(a)).toEqual(snapshot(b));
    });

    it('does not depend on how game time is split into frames, so 2× speed is just twice the time per frame', () => {
      const oneCall = createRun(config, 9);
      advanceRun(oneCall, 40);

      const normalFrames = createRun(config, 9);
      for (let i = 0; i < 40 * 144; i++) advanceRun(normalFrames, 1 / 144);

      const doubleSpeed = createRun(config, 9);
      for (let i = 0; i < 20 * 60; i++) advanceRun(doubleSpeed, (1 / 60) * 2);

      expect(snapshot(normalFrames)).toEqual(snapshot(oneCall));
      expect(snapshot(doubleSpeed)).toEqual(snapshot(oneCall));
    });
  });
});

describe('Slots', () => {
  const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });
  const slotConfig = withConfig({ slots: { count: 8, ringRadius: 100 } });

  it('a Run has 8 Slots on a ring around the Lymph Node, all locked and empty without Adaptations', () => {
    const run = createRun(slotConfig, 1);
    expect(run.slots).toHaveLength(8);
    for (const slot of run.slots) {
      expect(Math.hypot(slot.x, slot.y)).toBeCloseTo(100, 9);
      expect(slot.unlocked).toBe(false);
      expect(slot.immuneCell).toBeNull();
    }
    expect(run.unlockedImmuneCellTypes).toEqual([]);
  });

  it('Macrophage unlocks the Macrophage Immune Cell Type and the first Slot, north of the Lymph Node', () => {
    const run = createRun(slotConfig, 1, levels({ macrophage: 1 }));
    expect(run.unlockedImmuneCellTypes).toEqual(['macrophage']);
    expect(run.slots.filter((s) => s.unlocked)).toHaveLength(1);
    const first = run.slots[0]!;
    expect(first.unlocked).toBe(true);
    // Screen coordinates: north is up, i.e. negative y.
    expect(first.x).toBeCloseTo(0, 9);
    expect(first.y).toBeCloseTo(-100, 9);
  });

  it('Neutrophil unlocks the Neutrophil Immune Cell Type without adding a Slot', () => {
    const run = createRun(slotConfig, 1, levels({ macrophage: 1, neutrophil: 1 }));
    expect(run.unlockedImmuneCellTypes).toEqual(['macrophage', 'neutrophil']);
    expect(run.slots.filter((s) => s.unlocked)).toHaveLength(1);
  });

  it('B Cell unlocks the B Cell Immune Cell Type without adding a Slot', () => {
    const run = createRun(slotConfig, 1, levels({ macrophage: 1, bCell: 1 }));
    expect(run.unlockedImmuneCellTypes).toEqual(['macrophage', 'bCell']);
    expect(run.slots.filter((s) => s.unlocked)).toHaveLength(1);
  });

  it('each Lymph Vessel level unlocks one more Slot, in coverage order N, S, E, W, then the diagonals', () => {
    const run = createRun(slotConfig, 1, levels({ macrophage: 1, lymphVessel: 7 }));
    const d = 100 / Math.SQRT2;
    const expected = [
      [0, -100], [0, 100], [100, 0], [-100, 0],
      [d, -d], [-d, d], [-d, -d], [d, d],
    ];
    expect(run.slots.every((s) => s.unlocked)).toBe(true);
    run.slots.forEach((slot, index) => {
      expect(slot.index).toBe(index);
      expect(slot.x).toBeCloseTo(expected[index]![0]!, 9);
      expect(slot.y).toBeCloseTo(expected[index]![1]!, 9);
    });

    const three = createRun(slotConfig, 1, levels({ macrophage: 1, lymphVessel: 2 }));
    expect(three.slots.map((s) => s.unlocked)).toEqual([true, true, true, false, false, false, false, false]);
  });
});

describe('placing Immune Cells', () => {
  const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });
  const placementConfig = withConfig({
    startingAtp: 50,
    immuneCellTypes: { macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 20, damage: 15, attacksPerSecond: 0.8, range: 90 } },
  });
  const twoSlots = levels({ macrophage: 1, lymphVessel: 1 });

  it('spends ATP to put an unlocked Immune Cell Type into an empty unlocked Slot, at Level 1', () => {
    const run = createRun(placementConfig, 1, twoSlots);
    expect(placeImmuneCell(run, 1, 'macrophage')).toEqual({ ok: true });
    expect(run.atp).toBe(30);
    const immuneCell = run.slots[1]!.immuneCell!;
    expect(immuneCell).toMatchObject({
      immuneCellTypeId: 'macrophage',
      slotIndex: 1,
      x: run.slots[1]!.x,
      y: run.slots[1]!.y,
      level: 1,
      damage: 15,
      attacksPerSecond: 0.8,
      range: 90,
      digestionSeconds: 0,
      lastStrike: null,
    });
    expect(run.slots[0]!.immuneCell).toBeNull();
  });

  it('refuses a locked Slot, an occupied Slot, a locked Immune Cell Type and a lack of ATP, changing nothing', () => {
    const run = createRun(placementConfig, 1, twoSlots);
    expect(placeImmuneCell(run, 2, 'macrophage')).toEqual({ ok: false, reason: 'slotLocked' });
    placeImmuneCell(run, 0, 'macrophage');
    expect(placeImmuneCell(run, 0, 'macrophage')).toEqual({ ok: false, reason: 'slotOccupied' });
    placeImmuneCell(run, 1, 'macrophage');
    expect(run.atp).toBe(10);

    const poor = createRun(withConfig({ ...placementConfig, startingAtp: 19 }), 1, twoSlots);
    expect(placeImmuneCell(poor, 0, 'macrophage')).toEqual({ ok: false, reason: 'insufficientAtp' });
    expect(poor.slots[0]!.immuneCell).toBeNull();
    expect(poor.atp).toBe(19);

    const noMacrophage = createRun(placementConfig, 1, levels({ lymphVessel: 2 }));
    expect(noMacrophage.slots[0]!.unlocked).toBe(true);
    expect(placeImmuneCell(noMacrophage, 0, 'macrophage')).toEqual({ ok: false, reason: 'immuneCellTypeLocked' });
  });

  it('refuses placement after Run End', () => {
    const run = createRun(placementConfig, 1, twoSlots);
    contract(run);
    expect(placeImmuneCell(run, 0, 'macrophage')).toEqual({ ok: false, reason: 'runEnded' });
  });
});

describe('Immune Cell Levels', () => {
  const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });
  const adaptation: AdaptationConfig = { branch: 'body', revealWave: 0, baseCost: 1, costGrowth: 1, effectPerLevel: 0, maxLevel: Infinity };
  const levelConfig = withConfig({
    startingAtp: 1000,
    immuneCellTypes: {
      macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 20, damage: 20, attacksPerSecond: 1, range: 90 },
    },
    immuneCellLevels: { baseCost: 10, costGrowth: 1.5, damagePerLevel: 0.25, attackSpeedPerLevel: 0.1, milestoneInterval: 10, milestoneDamageMultiplier: 2 },
    adaptations: { ...config.adaptations, cheaperSynthesis: { ...adaptation, effectPerLevel: 0.2 } },
  });
  const oneSlot = levels({ macrophage: 1 });

  it('each Level costs more ATP, rounded up, and adds a share of the Level 1 damage and attack speed', () => {
    const run = createRun(levelConfig, 1, oneSlot);
    placeImmuneCell(run, 0, 'macrophage');
    expect(run.slots[0]!.immuneCell!.levelCost).toBe(10);

    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: true });
    expect(run.atp).toBe(970);
    expect(run.slots[0]!.immuneCell).toMatchObject({ level: 2, damage: 25, attacksPerSecond: 1.1, levelCost: 15 });

    purchaseImmuneCellLevel(run, 0);
    expect(run.atp).toBe(955);
    const immuneCell = run.slots[0]!.immuneCell!;
    expect(immuneCell.level).toBe(3);
    expect(immuneCell.damage).toBe(30);
    expect(immuneCell.attacksPerSecond).toBeCloseTo(1.2, 9);
    expect(immuneCell.levelCost).toBe(23); // 10 × 1.5² = 22.5 → 23
  });

  it('every milestone Level multiplies damage on top of the per-Level gains, compounding', () => {
    const cfg = withConfig({
      ...levelConfig,
      immuneCellLevels: { ...levelConfig.immuneCellLevels, costGrowth: 1, milestoneInterval: 3, milestoneDamageMultiplier: 2 },
    });
    const run = createRun(cfg, 1, oneSlot);
    placeImmuneCell(run, 0, 'macrophage');
    const damageAt = (level: number) => {
      while (run.slots[0]!.immuneCell!.level < level) purchaseImmuneCellLevel(run, 0);
      return run.slots[0]!.immuneCell!;
    };
    expect(damageAt(2)).toMatchObject({ damage: 25, damageMultiplier: 1 });
    expect(damageAt(3)).toMatchObject({ damage: 60, damageMultiplier: 2 }); // (20 + 2 × 5) × 2
    expect(damageAt(5)).toMatchObject({ damage: 80, damageMultiplier: 2 });
    expect(damageAt(6)).toMatchObject({ damage: 180, damageMultiplier: 4 }); // (20 + 5 × 5) × 4
    expect(damageAt(6).attacksPerSecond).toBeCloseTo(1.5, 9); // attack speed has no milestones
  });

  it('the next milestone Level follows the milestone interval, and previews match bought Levels', () => {
    expect(nextMilestoneLevel(levelConfig, 1)).toBe(10);
    expect(nextMilestoneLevel(levelConfig, 9)).toBe(10);
    expect(nextMilestoneLevel(levelConfig, 10)).toBe(20);
    expect(immuneCellLevelStats(levelConfig, 'macrophage', 10)).toMatchObject({ damage: 130, damageMultiplier: 2 }); // (20 + 9 × 5) × 2
  });

  it('Level costs honour Cheaper Synthesis like Run Upgrades do', () => {
    const run = createRun(levelConfig, 1, levels({ macrophage: 1, cheaperSynthesis: 1 }));
    placeImmuneCell(run, 0, 'macrophage');
    expect(run.atp).toBe(980); // placement is not a Level: full price
    expect(run.slots[0]!.immuneCell!.levelCost).toBe(8);
    purchaseImmuneCellLevel(run, 0);
    expect(run.slots[0]!.immuneCell!.levelCost).toBe(12);
  });

  it('refuses an empty Slot, a lack of ATP and a Run that has ended', () => {
    const run = createRun(withConfig({ ...levelConfig, startingAtp: 29 }), 1, oneSlot);
    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: false, reason: 'emptySlot' });
    placeImmuneCell(run, 0, 'macrophage');
    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: false, reason: 'insufficientAtp' });
    expect(run.slots[0]!.immuneCell!.level).toBe(1);
    expect(run.atp).toBe(9);
    contract(run);
    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: false, reason: 'runEnded' });
  });
});

describe('Apoptosis', () => {
  const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });
  const apoptosisConfig = withConfig({
    startingAtp: 1000,
    immuneCellTypes: {
      ...config.immuneCellTypes,
      macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 20 },
      neutrophil: { ...config.immuneCellTypes.neutrophil, placementCost: 30 },
    },
    immuneCellLevels: { ...config.immuneCellLevels, baseCost: 10, costGrowth: 1.5 },
    apoptosis: { refundFraction: 0.5 },
  });
  const twoTypes = levels({ macrophage: 1, neutrophil: 1 });

  it('frees the Slot and returns half the ATP invested in the Immune Cell: placement and every Level', () => {
    const run = createRun(apoptosisConfig, 1, twoTypes);
    placeImmuneCell(run, 0, 'macrophage'); // 20
    purchaseImmuneCellLevel(run, 0); // 10
    purchaseImmuneCellLevel(run, 0); // 15
    expect(run.atp).toBe(955);
    expect(apoptosisRefund(run, 0)).toBe(22); // 45 / 2 = 22.5, rounded down

    expect(triggerApoptosis(run, 0)).toEqual({ ok: true });
    expect(run.slots[0]!.immuneCell).toBeNull();
    expect(run.atp).toBe(977);
  });

  it('lets the freed Slot take another Immune Cell at the usual cost, with a fresh investment', () => {
    const run = createRun(apoptosisConfig, 1, twoTypes);
    placeImmuneCell(run, 0, 'macrophage');
    purchaseImmuneCellLevel(run, 0);
    triggerApoptosis(run, 0);
    expect(placeImmuneCell(run, 0, 'neutrophil')).toEqual({ ok: true });
    expect(run.slots[0]!.immuneCell).toMatchObject({ immuneCellTypeId: 'neutrophil', level: 1 });
    expect(apoptosisRefund(run, 0)).toBe(15);
  });

  it('refuses an empty Slot and a Run that has ended, changing nothing', () => {
    const run = createRun(apoptosisConfig, 1, twoTypes);
    expect(apoptosisRefund(run, 0)).toBe(0);
    expect(triggerApoptosis(run, 0)).toEqual({ ok: false, reason: 'emptySlot' });
    placeImmuneCell(run, 0, 'macrophage');
    contract(run);
    expect(triggerApoptosis(run, 0)).toEqual({ ok: false, reason: 'runEnded' });
    expect(run.slots[0]!.immuneCell).not.toBeNull();
    expect(run.atp).toBe(980);
  });

  it("leaves a removed B Cell's antibodies in flight to land; the Run goes on without errors", () => {
    const cfg = withConfig({
      ...apoptosisConfig,
      lymphNode: passiveLymphNode,
      pathogenTypes: { ...config.pathogenTypes, streptococcus: { ...config.pathogenTypes.streptococcus, speed: 0, hp: 1000 } },
      battlefield: { radius: 150 },
    });
    const run = createRun(cfg, 1, levels({ bCell: 1, macrophage: 1 }));
    placeImmuneCell(run, 0, 'bCell');
    advanceRun(run, cfg.simStepSeconds * 2);
    expect(run.projectiles.length).toBeGreaterThan(0);
    triggerApoptosis(run, 0);
    advanceRun(run, 2);
    expect(run.projectiles).toEqual([]);
    expect(run.pathogens[0]!.hp).toBeLessThan(run.pathogens[0]!.maxHp);
  });
});

describe('Macrophage', () => {
  const macrophageOnly = { ...noAdaptations, macrophage: 1 };
  /** All Slots at the Lymph Node centre, a passive Lymph Node and still Pathogens, so only the Macrophage acts. */
  const arena = (overrides: {
    macrophage?: Partial<GameConfig['immuneCellTypes']['macrophage']>;
    pathogen?: Partial<GameConfig['pathogenTypes']['streptococcus']>;
    spawnIntervalSeconds?: number;
    battlefieldRadius?: number;
  }) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: overrides.battlefieldRadius ?? 60 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, radius: 40, atpGainMultiplier: 1, maxHp: 1e9 },
      immuneCellTypes: {
        macrophage: {
          damageType: 'phagocytosis',
          placementCost: 0,
          damage: 15,
          attacksPerSecond: 1,
          range: 90,
          engulfThreshold: 0.3,
          digestionSeconds: 1.5,
          ...overrides.macrophage,
        },
      },
      pathogenTypes: {
        streptococcus: { radius: 10, hp: 100, speed: 0, contactDamagePerSecond: 0, atpReward: 3, spawnWeight: 1, ...overrides.pathogen },
      },
      waves: { durationSeconds: 1000, spawnIntervalSeconds: overrides.spawnIntervalSeconds ?? 100, spawnRateGrowth: 1, hpGrowth: 1 },
    });

  const withMacrophage = (cfg: GameConfig) => {
    const run = createRun(cfg, 1, macrophageOnly);
    placeImmuneCell(run, 0, 'macrophage');
    return run;
  };

  it('strikes the nearest Pathogen within range at once, at its attack speed, without projectiles', () => {
    // Pathogens spawn 80 from the Slot each second and close in at 10/s; range 65 is reached 1.5 s after spawning.
    const cfg = arena({
      battlefieldRadius: 80,
      macrophage: { damage: 1, attacksPerSecond: 2, range: 65, engulfThreshold: 0 },
      pathogen: { hp: 1000, speed: 10 },
      spawnIntervalSeconds: 1,
    });
    const run = withMacrophage(cfg);

    advanceRun(run, 1.4);
    expect(run.pathogens.every((p) => p.hp === 1000)).toBe(true);
    expect(run.slots[0]!.immuneCell!.lastStrike).toBeNull();

    advanceRun(run, 1.5); // t = 2.9: the first Pathogen has been in range for ~1.4 s
    const [first, second] = run.pathogens;
    expect(first!.hp).toBe(1000 - 3);
    expect(second!.hp).toBe(1000); // in range since t ≈ 2.5, but farther than the first
    expect(run.projectiles).toEqual([]);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
  });

  it('destroys a Pathogen with damage and pays its ATP reward', () => {
    const run = withMacrophage(arena({ pathogen: { hp: 10 } }));
    advanceRun(run, 0.5);
    expect(run.pathogens).toEqual([]);
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(103);
    expect(run.slots[0]!.immuneCell!.digestionSeconds).toBe(0);
  });

  it('Engulfs a Pathogen at or below the Engulf threshold of its max HP that its hit would not destroy', () => {
    // 100 HP, 15 damage: 85, 70, 55, 40, 25 after five normal hits above 30 HP;
    // the sixth attack finds it below 30 HP, and 15 damage would leave it alive.
    const run = withMacrophage(arena({}));
    advanceRun(run, 4.5);
    expect(run.pathogens[0]!.hp).toBe(25);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });

    advanceRun(run, 1);
    expect(run.pathogens).toEqual([]);
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(103);
    const macrophage = run.slots[0]!.immuneCell!;
    expect(macrophage.lastStrike).toMatchObject({ engulf: true });
    expect(macrophage.digestionSeconds).toBeGreaterThan(0.9);
  });

  it('kills normally, without Engulf or Digestion, a Pathogen at or below the Engulf threshold that its hit destroys anyway', () => {
    // 100 HP, 35 damage, threshold 50 %: 65, 30 after two hits; the third attack finds 30 HP ≤ 50 HP but deals 35.
    const run = withMacrophage(arena({ macrophage: { damage: 35, engulfThreshold: 0.5 } }));
    advanceRun(run, 1.5);
    expect(run.pathogens[0]!.hp).toBe(30);

    advanceRun(run, 1);
    expect(run.pathogens).toEqual([]);
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(103);
    const macrophage = run.slots[0]!.immuneCell!;
    expect(macrophage.lastStrike).toMatchObject({ engulf: false });
    expect(macrophage.digestionSeconds).toBe(0);
  });

  it('does not attack during Digestion after an Engulf', () => {
    // Engulf threshold 90 %: the second attack Engulfs. A new 100 HP Pathogen spawns every second.
    const run = withMacrophage(arena({ macrophage: { engulfThreshold: 0.9 }, spawnIntervalSeconds: 1 }));
    advanceRun(run, 1.5); // hit the first (t ≈ 0.03), Engulf it (t ≈ 1.03)
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.slots[0]!.immuneCell!.digestionSeconds).toBeCloseTo(1.03, 1);

    advanceRun(run, 0.9); // t = 2.4: still digesting, although its attack would be ready again
    expect(run.pathogens.every((p) => p.hp === 100)).toBe(true);

    advanceRun(run, 0.2); // t = 2.6: Digestion over at t ≈ 2.53
    expect(run.pathogens.map((p) => p.hp).sort((a, b) => a - b)).toEqual([85, 100]);
    expect(run.slots[0]!.immuneCell!.digestionSeconds).toBe(0);
  });

  it('is never attacked: Pathogens keep heading for the Lymph Node', () => {
    const cfg = arena({ battlefieldRadius: 200, macrophage: { damage: 0.001, engulfThreshold: 0 }, pathogen: { speed: 50 } });
    const run = withMacrophage(cfg);
    advanceRun(run, 2 + cfg.simStepSeconds);
    expect(Math.hypot(run.pathogens[0]!.x, run.pathogens[0]!.y)).toBeCloseTo(100, 6);
  });
});

describe('Neutrophil', () => {
  const neutrophilUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, lymphVessel: 1 };
  /**
   * All Slots at the Lymph Node centre and a passive Lymph Node, so only the
   * Immune Cells act. One Influenza group (Pathogens close together) spawns at once.
   */
  const arena = (overrides: {
    neutrophil?: Partial<GameConfig['immuneCellTypes']['neutrophil']>;
    macrophage?: Partial<GameConfig['immuneCellTypes']['macrophage']>;
    influenza?: Partial<GameConfig['pathogenTypes']['influenza']>;
    battlefieldRadius?: number;
  }) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: overrides.battlefieldRadius ?? 60 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, radius: 40, atpGainMultiplier: 1, maxHp: 1e9 },
      immuneCellTypes: {
        macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 0, ...overrides.macrophage },
        neutrophil: {
          damageType: 'chemical',
          placementCost: 0,
          damage: 10,
          attacksPerSecond: 1,
          range: 90,
          splashRadius: 35,
          slow: { strength: 0.4, durationSeconds: 1.5 },
          ...overrides.neutrophil,
        },
      },
      pathogenTypes: {
        influenza: {
          radius: 6,
          hp: 100,
          speed: 0,
          contactDamagePerSecond: 0,
          atpReward: 3,
          spawnWeight: 1,
          spawnGroup: { size: 5, spread: 40 },
          ...overrides.influenza,
        },
      },
      waves: {
        durationSeconds: 1000,
        spawnIntervalSeconds: 100,
        spawnRateGrowth: 1,
        hpGrowth: 1,
        firstThemedWave: 1,
        themeCycle: ['influenza'],
        themeShare: 1,
      },
    });

  const withNeutrophil = (cfg: GameConfig, seed = 1) => {
    const run = createRun(cfg, seed, neutrophilUnlocked);
    placeImmuneCell(run, 0, 'neutrophil');
    return run;
  };

  it('bursts on the nearest Pathogen in range, damaging it and every Pathogen within the splash radius of it', () => {
    const run = withNeutrophil(arena({}));
    advanceRun(run, 0.5); // one attack
    const target = run.pathogens.reduce((a, b) => (distanceFromLymphNode(b) < distanceFromLymphNode(a) ? b : a));
    const inSplash = run.pathogens.filter((p) => Math.hypot(p.x - target.x, p.y - target.y) <= 35);
    const outside = run.pathogens.filter((p) => !inSplash.includes(p));
    // The seed spreads the group wider than the splash: some Pathogens are in it besides the target, some are not.
    expect(inSplash.length).toBeGreaterThan(1);
    expect(outside.length).toBeGreaterThan(0);
    expect(inSplash.map((p) => p.hp)).toEqual(inSplash.map(() => 90));
    expect(outside.map((p) => p.hp)).toEqual(outside.map(() => 100));
    expect(run.projectiles).toEqual([]);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ x: target.x, y: target.y, engulf: false });
  });

  /** One Pathogen at a time, heading for the Lymph Node at 5/s from 85 away (in range at once). */
  const walking = { spawnGroup: { size: 1, spread: 0 }, speed: 5, hp: 1e9 };
  /** Distance the single Pathogen moves while the Run advances by `seconds`. */
  const travelled = (run: ReturnType<typeof createRun>, seconds: number) => {
    const before = distanceFromLymphNode(run.pathogens[0]!);
    advanceRun(run, seconds);
    return before - distanceFromLymphNode(run.pathogens[0]!);
  };

  it('slows every Pathogen it hits by 40 % for 1.5 s', () => {
    // One attack every 4 s: the first right after the spawn (t ≈ 0.03), the next at t ≈ 4.03.
    const run = withNeutrophil(arena({ battlefieldRadius: 85, neutrophil: { attacksPerSecond: 0.25 }, influenza: walking }));
    advanceRun(run, 0.5);
    expect(run.pathogens[0]!.slow).toMatchObject({ strength: 0.4 });
    expect(travelled(run, 0.5)).toBeCloseTo(0.5 * 5 * 0.6, 6);
    advanceRun(run, 1); // t = 2: the slow ran out at t ≈ 1.53
    expect(run.pathogens[0]!.slow).toBeNull();
    expect(travelled(run, 0.5)).toBeCloseTo(0.5 * 5, 6);
  });

  it('does not stack the slow: a repeat hit only refreshes its duration', () => {
    // An attack every second keeps the Pathogen slowed, always by 40 %.
    const run = withNeutrophil(arena({ battlefieldRadius: 85, influenza: walking }));
    advanceRun(run, 2.5);
    expect(travelled(run, 2)).toBeCloseTo(2 * 5 * 0.6, 6);
  });

  it('applies the strongest slow; a weaker one does not replace it', () => {
    // A Macrophage that slows by 20 % hits first, every second; the Neutrophil's 40 % slow replaces it
    // and outlasts the Macrophage's repeat hit at t ≈ 1.03.
    const cfg = arena({
      battlefieldRadius: 85,
      macrophage: { damage: 1, engulfThreshold: 0, attacksPerSecond: 1, range: 90, slow: { strength: 0.2, durationSeconds: 10 } },
      neutrophil: { attacksPerSecond: 0.25 },
      influenza: walking,
    });
    const run = createRun(cfg, 1, neutrophilUnlocked);
    placeImmuneCell(run, 0, 'macrophage');
    placeImmuneCell(run, 1, 'neutrophil');
    advanceRun(run, 0.5);
    expect(travelled(run, 1)).toBeCloseTo(1 * 5 * 0.6, 6);
  });

  it('levels up by the shared Level formula: damage and attack speed grow, range stays', () => {
    // Level 10 (a milestone): 10 × (1 + 9 × 25 %) × 2 damage, 1 × (1 + 9 × 5 %) attacks/s.
    expect(immuneCellLevelStats(config, 'neutrophil', 10)).toEqual({ damage: 65, damageMultiplier: 2, attacksPerSecond: 1.45, range: 80 });
  });

  it('kills by splash like any other kill: ATP reward, a destroyed Pathogen, and Candida-like splitting', () => {
    // Three Pathogens on one spot, 10 HP each, each splitting in two: one burst destroys all three.
    const run = withNeutrophil(
      arena({
        influenza: {
          hp: 10,
          spawnGroup: { size: 3, spread: 0 },
          split: { pathogenTypeId: 'candidaSpore', count: 2, distance: 12 },
        },
      }),
    );
    advanceRun(run, 0.5);
    expect(run.pathogensDestroyed).toBe(3);
    expect(run.atp).toBe(100 + 3 * 3);
    // The Pathogens split off are not hit by the burst that made them.
    expect(run.pathogens.map((p) => [p.pathogenTypeId, p.hp === p.maxHp])).toEqual(
      Array.from({ length: 6 }, () => ['candidaSpore', true]),
    );
  });

});

describe('Pathogen Types and themed Waves', () => {
  /** Still Pathogens, a passive Lymph Node and 1 s spawn budget per Streptococcus, so spawns pile up to be counted. */
  const stillPathogens = Object.fromEntries(
    Object.entries(config.pathogenTypes).map(([id, type]) => [id, { ...type, speed: 0 }]),
  ) as GameConfig['pathogenTypes'];
  const themed = (waves: Partial<GameConfig['waves']>) =>
    withConfig({
      lymphNode: { ...passiveLymphNode, maxHp: 1e9 },
      pathogenTypes: stillPathogens,
      waves: { durationSeconds: 1000, spawnIntervalSeconds: 1, spawnRateGrowth: 1, hpGrowth: 1, ...waves },
    });

  /** Pathogens spawned while advancing the Run by `seconds`. */
  const spawnedDuring = (run: ReturnType<typeof createRun>, seconds: number) => {
    const known = new Set(run.pathogens.map((p) => p.id));
    advanceRun(run, seconds);
    return run.pathogens.filter((p) => !known.has(p.id));
  };

  it('spawns only Streptococcus before the first themed Wave, then cycles Influenza → Streptococcus → Candida', () => {
    const cfg = themed({
      durationSeconds: 10,
      hpGrowth: 2,
      firstThemedWave: 2,
      themeCycle: ['influenza', 'streptococcus', 'candida'],
      themeShare: 1,
    });
    const run = createRun(cfg, 1);
    const typesAndHp = (pathogens: readonly { pathogenTypeId: string; maxHp: number }[]) =>
      [...new Set(pathogens.map((p) => `${p.pathogenTypeId} ${p.maxHp}`))];

    expect(typesAndHp(spawnedDuring(run, 9.9))).toEqual(['streptococcus 10']); // Wave 1
    expect(typesAndHp(spawnedDuring(run, 10))).toEqual(['influenza 6']); // Wave 2: 3 HP × 2
    expect(typesAndHp(spawnedDuring(run, 10))).toEqual(['streptococcus 40']); // Wave 3: 10 HP × 2²
    expect(typesAndHp(spawnedDuring(run, 10))).toEqual(['candida 320']); // Wave 4: 40 HP × 2³
    expect(typesAndHp(spawnedDuring(run, 10))).toEqual(['influenza 48']); // Wave 5: the cycle repeats
  });

  it('lists the Pathogen Types of a Wave: main type first, a split type after its parent, then the rest', () => {
    expect(wavePathogenTypes(config, 1)).toEqual(['streptococcus']);
    expect(wavePathogenTypes(config, 5)).toEqual(['streptococcus']);
    expect(wavePathogenTypes(config, 6)).toEqual(['influenza', 'streptococcus']);
    expect(wavePathogenTypes(config, 7)).toEqual(['streptococcus']);
    expect(wavePathogenTypes(config, 8)).toEqual(['candida', 'candidaSpore', 'streptococcus']);
    expect(wavePathogenTypes(config, 9)).toEqual(['influenza', 'streptococcus']);
    // A theme share of 1 leaves no room for the base type.
    expect(wavePathogenTypes(themed({ firstThemedWave: 1, themeCycle: ['candida'], themeShare: 1 }), 3)).toEqual([
      'candida',
      'candidaSpore',
    ]);
  });

  it('names the Pathogen Types that appear for the first time in the Run in a Wave', () => {
    const firstAppearances = Array.from({ length: 12 }, (_, i) => newPathogenTypes(config, i + 1));
    expect(firstAppearances).toEqual([
      ['streptococcus'],
      [],
      [],
      [],
      [],
      ['influenza'],
      [],
      ['candida', 'candidaSpore'],
      [],
      ['schistosoma'], // the first Boss Wave
      [],
      [],
    ]);
  });

  it('counts the seconds since the current Wave started', () => {
    const run = createRun(themed({ durationSeconds: 10 }), 1);
    expect(secondsIntoWave(run)).toBe(0);
    advanceRun(run, 4);
    expect(secondsIntoWave(run)).toBeCloseTo(4);
    advanceRun(run, 8);
    expect(run.wave).toBe(2);
    expect(secondsIntoWave(run)).toBeCloseTo(2);
  });

  it('spawns Influenza in groups of 5 around one point of the battlefield edge, one group per 2 spawn intervals', () => {
    const cfg = themed({ firstThemedWave: 1, themeCycle: ['influenza'], themeShare: 1 });
    const { radius } = cfg.battlefield;
    const { spread } = cfg.pathogenTypes.influenza.spawnGroup!;
    const run = createRun(cfg, 4);

    const group = spawnedDuring(run, 1.5);
    expect(group).toHaveLength(5);
    expect(group.every((p) => p.pathogenTypeId === 'influenza')).toBe(true);
    for (const a of group) {
      expect(Math.abs(distanceFromLymphNode(a) - radius)).toBeLessThanOrEqual(spread);
      for (const b of group) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThanOrEqual(2 * spread);
    }
    expect(new Set(group.map((p) => `${p.x},${p.y}`)).size).toBe(5);

    // A Streptococcus would spawn every second; an Influenza group weighs 2.
    expect(spawnedDuring(run, 2)).toHaveLength(5);
    expect(spawnedDuring(run, 4)).toHaveLength(10);
  });

  it('spawns a Candida only every 4 spawn intervals', () => {
    const run = createRun(themed({ firstThemedWave: 1, themeCycle: ['candida'], themeShare: 1 }), 4);
    expect(spawnedDuring(run, 20)).toHaveLength(5);
    expect(run.pathogens.every((p) => p.pathogenTypeId === 'candida' && p.maxHp === 40)).toBe(true);
  });

  it('makes the main Pathogen Type about the theme share of the spawns and Streptococcus the rest', () => {
    const run = createRun(themed({ firstThemedWave: 1, themeCycle: ['influenza'], themeShare: 0.7 }), 9);
    const spawned = spawnedDuring(run, 400);
    const influenzaGroups = spawned.filter((p) => p.pathogenTypeId === 'influenza').length / 5;
    const streptococci = spawned.filter((p) => p.pathogenTypeId === 'streptococcus').length;
    expect(Number.isInteger(influenzaGroups)).toBe(true);
    const share = influenzaGroups / (influenzaGroups + streptococci);
    expect(share).toBeGreaterThan(0.6);
    expect(share).toBeLessThan(0.8);
    // Spawn budget: 400 intervals ≈ 2 per Influenza group + 1 per Streptococcus.
    expect(2 * influenzaGroups + streptococci).toBeGreaterThanOrEqual(398);
    expect(2 * influenzaGroups + streptococci).toBeLessThanOrEqual(401);
  });
});

describe('Candida', () => {
  const macrophageOnly = { ...noAdaptations, macrophage: 1 };
  /** One Candida every 10 s next to a Macrophage at the Lymph Node centre; nothing moves, the Lymph Node never attacks. */
  const candidaArena = (macrophage: Partial<GameConfig['immuneCellTypes']['macrophage']>, waves: Partial<GameConfig['waves']> = {}) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: 60 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, atpGainMultiplier: 1, maxHp: 1e9 },
      immuneCellTypes: {
        macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 0, range: 90, attacksPerSecond: 1, ...macrophage },
      },
      pathogenTypes: {
        candida: { ...config.pathogenTypes.candida, speed: 0 },
        candidaSpore: { ...config.pathogenTypes.candidaSpore, speed: 0 },
      },
      waves: {
        durationSeconds: 1000,
        spawnIntervalSeconds: 10,
        spawnRateGrowth: 1,
        hpGrowth: 1,
        firstThemedWave: 1,
        themeCycle: ['candida'],
        themeShare: 1,
        ...waves,
      },
    });

  it('splits into 3 Candida Spores around it when destroyed; each pays its own ATP and counts as destroyed', () => {
    const cfg = candidaArena({ damage: 50, engulfThreshold: 0 });
    const run = createRun(cfg, 1, macrophageOnly);
    placeImmuneCell(run, 0, 'macrophage');

    advanceRun(run, 30.5); // the Candida spawns at t ≈ 30 and dies to one hit
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(105);
    expect(run.pathogens).toHaveLength(3);
    const centre = {
      x: run.pathogens.reduce((sum, p) => sum + p.x, 0) / 3,
      y: run.pathogens.reduce((sum, p) => sum + p.y, 0) / 3,
    };
    for (const spore of run.pathogens) {
      expect(spore).toMatchObject({ pathogenTypeId: 'candidaSpore', hp: 6, maxHp: 6, inContact: false });
      expect(Math.hypot(spore.x - centre.x, spore.y - centre.y)).toBeCloseTo(cfg.pathogenTypes.candida.split!.distance, 6);
    }
    expect(distanceFromLymphNode(centre)).toBeCloseTo(cfg.battlefield.radius, 6);

    advanceRun(run, 3); // one Spore per attack
    expect(run.pathogens).toEqual([]);
    expect(run.pathogensDestroyed).toBe(4);
    expect(run.atp).toBe(108);
  });

  it('splits when Engulfed too', () => {
    // 40 HP, 15 damage: 25 HP after the first hit, at or below 90 %, so the second attack Engulfs.
    const run = createRun(candidaArena({ damage: 15, engulfThreshold: 0.9 }), 1, macrophageOnly);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 31.5);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.atp).toBe(105);
    expect(run.pathogens.map((p) => p.pathogenTypeId)).toEqual(['candidaSpore', 'candidaSpore', 'candidaSpore']);
  });

  it('gives Candida Spores the HP of the Wave their Candida spawned in', () => {
    // The Candida spawns at t ≈ 30 in Wave 1 (31 s long) and is destroyed in Wave 2, once a Macrophage is placed.
    const run = createRun(candidaArena({ damage: 50, engulfThreshold: 0 }, { durationSeconds: 31, hpGrowth: 2 }), 1, macrophageOnly);
    advanceRun(run, 32);
    expect(run.wave).toBe(2);
    expect(run.pathogens.map((p) => [p.pathogenTypeId, p.maxHp])).toEqual([['candida', 40]]);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 0.5);
    expect(run.pathogens.map((p) => [p.pathogenTypeId, p.maxHp])).toEqual([
      ['candidaSpore', 6],
      ['candidaSpore', 6],
      ['candidaSpore', 6],
    ]);
  });
});

describe('B Cell', () => {
  const bCellUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, lymphVessel: 2 };
  /**
   * All Slots at the Lymph Node centre, a passive Lymph Node and still
   * Streptococci 100 away, one every `spawnIntervalSeconds`, so only the Immune Cells act.
   */
  const arena = (overrides: {
    bCell?: Partial<GameConfig['immuneCellTypes']['bCell']>;
    macrophage?: Partial<GameConfig['immuneCellTypes']['macrophage']>;
    neutrophil?: Partial<GameConfig['immuneCellTypes']['neutrophil']>;
    lymphNode?: Partial<GameConfig['lymphNode']>;
    pathogen?: Partial<GameConfig['pathogenTypes']['streptococcus']>;
    spawnIntervalSeconds?: number;
  }) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: 100 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, radius: 40, atpGainMultiplier: 1, maxHp: 1e9, ...overrides.lymphNode },
      immuneCellTypes: {
        macrophage: { ...config.immuneCellTypes.macrophage, placementCost: 0, engulfThreshold: 0, range: 0, ...overrides.macrophage },
        neutrophil: { ...config.immuneCellTypes.neutrophil, placementCost: 0, range: 0, ...overrides.neutrophil },
        bCell: {
          damageType: 'targeted',
          placementCost: 0,
          damage: 5,
          attacksPerSecond: 0.25,
          range: 170,
          projectileSpeed: 100,
          opsonization: { strength: 0.3, durationSeconds: 4 },
          ...overrides.bCell,
        },
      },
      pathogenTypes: {
        streptococcus: { radius: 10, hp: 100, speed: 0, contactDamagePerSecond: 0, atpReward: 3, spawnWeight: 1, ...overrides.pathogen },
      },
      waves: {
        durationSeconds: 1000,
        spawnIntervalSeconds: overrides.spawnIntervalSeconds ?? 100,
        spawnRateGrowth: 1,
        hpGrowth: 1,
        firstThemedWave: 1000,
      },
    });

  const withBCell = (cfg: GameConfig) => {
    const run = createRun(cfg, 1, bCellUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    return run;
  };

  it('fires antibodies: homing projectiles that deal its Targeted damage when they arrive', () => {
    // The Pathogen spawns 100 away in the first step; the antibody, fired (and moving) from the second, flies at 100/s.
    const run = withBCell(arena({}));
    advanceRun(run, 0.5);
    expect(run.pathogens[0]!.hp).toBe(100);
    expect(run.projectiles).toHaveLength(1);
    expect(run.projectiles[0]).toMatchObject({ targetId: run.pathogens[0]!.id, damage: 5, damageType: 'targeted' });
    expect(distanceFromLymphNode(run.projectiles[0]!)).toBeCloseTo(100 * (0.5 - config.simStepSeconds), 6);

    advanceRun(run, 1);
    expect(run.pathogens[0]!.hp).toBe(95);
    expect(run.projectiles).toEqual([]);
  });

  it('Opsonizes the Pathogen its antibody hits for 4 s', () => {
    // One attack every 10 s: the antibody lands at t ≈ 1.03, Opsonization runs out at t ≈ 5.03.
    const run = withBCell(arena({ bCell: { attacksPerSecond: 0.1 } }));
    advanceRun(run, 0.5);
    expect(run.pathogens[0]!.opsonization).toBeNull();
    advanceRun(run, 1);
    expect(run.pathogens[0]!.opsonization).toMatchObject({ strength: 0.3 });
    advanceRun(run, 3.4); // t = 4.9
    expect(run.pathogens[0]!.opsonization).not.toBeNull();
    advanceRun(run, 0.2); // t = 5.1
    expect(run.pathogens[0]!.opsonization).toBeNull();
  });

  it('an Opsonized Pathogen takes 30 % more damage from the antibodies too, but not from the hit that Opsonizes it', () => {
    // Antibodies fired every 2 s land at t ≈ 1.03 (5 damage, Opsonizes) and t ≈ 3.03 (5 × 1.3, refreshes).
    const run = withBCell(arena({ bCell: { attacksPerSecond: 0.5 } }));
    advanceRun(run, 1.5);
    expect(run.pathogens[0]!.hp).toBe(95);
    advanceRun(run, 2);
    expect(run.pathogens[0]!.hp).toBeCloseTo(88.5, 9);
  });

  it('levels up by the shared Level formula; Opsonization does not grow with Level', () => {
    // Level 10 (a milestone): 5 × (1 + 9 × 25 %) × 2 damage, 1.25 × (1 + 9 × 5 %) attacks/s.
    expect(immuneCellLevelStats(config, 'bCell', 10)).toMatchObject({ damage: 32.5, damageMultiplier: 2, range: 170 });
    expect(immuneCellLevelStats(config, 'bCell', 10).attacksPerSecond).toBeCloseTo(1.8125, 9);
    const run = withBCell(arena({ bCell: { attacksPerSecond: 0.1 } }));
    for (let i = 0; i < 4; i++) purchaseImmuneCellLevel(run, 0);
    expect(run.slots[0]!.immuneCell!.level).toBe(5);
    advanceRun(run, 1.5);
    expect(run.pathogens[0]!.opsonization).toMatchObject({ strength: 0.3 });
    expect(run.pathogens[0]!.opsonization!.secondsLeft).toBeGreaterThan(3.5);
    expect(run.pathogens[0]!.opsonization!.secondsLeft).toBeLessThanOrEqual(4);
  });

  it('aims at the nearest Pathogen in range not yet Opsonized; with all of them Opsonized, at the nearest', () => {
    // Three Pathogens on one spot (ties go to the earliest spawned); fast antibodies land within 0.1 s.
    const run = withBCell(arena({ bCell: { attacksPerSecond: 1, projectileSpeed: 1000 }, pathogen: { spawnGroup: { size: 3, spread: 0 } } }));
    advanceRun(run, 0.05); // the first antibody is on its way
    const [first, second, third] = run.pathogens;
    const targets: number[] = [run.projectiles[0]!.targetId];
    for (let i = 0; i < 3; i++) {
      advanceRun(run, 1);
      targets.push(run.projectiles[0]!.targetId);
    }
    expect(targets).toEqual([first!.id, second!.id, third!.id, first!.id]);
  });

  it('leaves a Pathogen that an antibody is already flying at to the next shot', () => {
    // Two B Cells fire in the same step at two Pathogens on one spot: one antibody each.
    const run = createRun(arena({ pathogen: { spawnGroup: { size: 2, spread: 0 } } }), 1, bCellUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    placeImmuneCell(run, 1, 'bCell');
    advanceRun(run, 0.5);
    expect(run.projectiles.map((p) => p.targetId)).toEqual(run.pathogens.map((p) => p.id));
  });

  it("an Opsonized Pathogen takes 30 % more from the Lymph Node's Neutral projectiles", () => {
    // Lymph Node: 10 damage every 2 s, landing at t ≈ 0.23 and t ≈ 2.23; the antibody lands at t ≈ 1.03.
    const run = withBCell(arena({ bCell: { attacksPerSecond: 0.1 }, lymphNode: { range: 200, damage: 10, attacksPerSecond: 0.5 } }));
    advanceRun(run, 2.5);
    expect(run.pathogens[0]!.hp).toBeCloseTo(100 - 10 - 5 - 13, 9);
  });

  it("an Opsonized Pathogen takes 30 % more from a Macrophage's strikes", () => {
    // Macrophage: 10 damage every 2 s, at t ≈ 0.03 and t ≈ 2.03; the antibody lands at t ≈ 1.03.
    const run = createRun(arena({ bCell: { attacksPerSecond: 0.1 }, macrophage: { damage: 10, attacksPerSecond: 0.5, range: 170 } }), 1, bCellUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    placeImmuneCell(run, 1, 'macrophage');
    advanceRun(run, 2.5);
    expect(run.pathogens[0]!.hp).toBeCloseTo(100 - 10 - 5 - 13, 9);
  });

  it("an Opsonized Pathogen takes 30 % more from a Neutrophil's burst, splash included", () => {
    // Two Pathogens on one spot. Antibodies (one per second) Opsonize both by t ≈ 2.03; the Neutrophil
    // bursts on the first at t ≈ 0.03 and t ≈ 2.53 (10 damage), its splash hitting the second.
    const cfg = arena({
      bCell: { attacksPerSecond: 1 },
      neutrophil: { damage: 10, attacksPerSecond: 0.4, range: 170, slow: { strength: 0, durationSeconds: 0 } },
      pathogen: { spawnGroup: { size: 2, spread: 0 } },
    });
    const run = createRun(cfg, 1, bCellUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    placeImmuneCell(run, 1, 'neutrophil');
    advanceRun(run, 2.9);
    expect(run.pathogens.map((p) => p.opsonization !== null)).toEqual([true, true]);
    for (const pathogen of run.pathogens) expect(pathogen.hp).toBeCloseTo(100 - 5 - 10 - 13, 9);
  });

  it('Engulf counts Opsonization when asking whether the hit alone would destroy the Pathogen', () => {
    // 40 HP; a Macrophage strike of 16 every 2.5 s with Engulf at 60 % (24 HP): 24 HP after the first strike.
    // Opsonized by an antibody (24 → 19), the second strike deals 20.8: a normal kill instead of an Engulf.
    const cfg = arena({
      bCell: { attacksPerSecond: 0.1 },
      macrophage: { damage: 16, attacksPerSecond: 0.4, range: 170, engulfThreshold: 0.6, digestionSeconds: 1 },
      pathogen: { hp: 40 },
    });
    const withoutBCell = createRun(cfg, 1, bCellUnlocked);
    placeImmuneCell(withoutBCell, 1, 'macrophage');
    advanceRun(withoutBCell, 3);
    expect(withoutBCell.slots[1]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });

    const run = createRun(cfg, 1, bCellUnlocked);
    placeImmuneCell(run, 0, 'bCell');
    placeImmuneCell(run, 1, 'macrophage');
    advanceRun(run, 3);
    expect(run.pathogensDestroyed).toBe(1);
    expect(run.slots[1]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
    expect(run.slots[1]!.immuneCell!.digestionSeconds).toBe(0);
  });
});

describe('Resistance and Mutation', () => {
  const twoDamageTypes = { ...noAdaptations, macrophage: 1, neutrophil: 1, lymphVessel: 2 };
  /**
   * All Slots at the Lymph Node centre, a passive Lymph Node and still
   * Streptococci 100 away, one every `spawnIntervalSeconds`; Waves last 2 s.
   */
  const arena = (overrides: {
    macrophage?: Partial<GameConfig['immuneCellTypes']['macrophage']>;
    neutrophil?: Partial<GameConfig['immuneCellTypes']['neutrophil']>;
    lymphNode?: Partial<GameConfig['lymphNode']>;
    pathogen?: Partial<GameConfig['pathogenTypes']['streptococcus']>;
    mutation?: Partial<GameConfig['mutation']>;
    spawnIntervalSeconds?: number;
    waveSeconds?: number;
  }) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: 100 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, radius: 40, atpGainMultiplier: 1, maxHp: 1e9, projectileSpeed: 500, ...overrides.lymphNode },
      immuneCellTypes: {
        macrophage: {
          damageType: 'phagocytosis',
          placementCost: 0,
          damage: 10,
          attacksPerSecond: 1,
          range: 170,
          engulfThreshold: 0,
          ...overrides.macrophage,
        },
        neutrophil: {
          damageType: 'chemical',
          placementCost: 0,
          damage: 10,
          attacksPerSecond: 1,
          range: 170,
          ...overrides.neutrophil,
        },
      },
      pathogenTypes: {
        streptococcus: { radius: 10, hp: 1e6, speed: 0, contactDamagePerSecond: 0, atpReward: 0, spawnWeight: 1, ...overrides.pathogen },
      },
      waves: {
        durationSeconds: overrides.waveSeconds ?? 2,
        spawnIntervalSeconds: overrides.spawnIntervalSeconds ?? 1000,
        spawnRateGrowth: 1,
        hpGrowth: 1,
        firstThemedWave: 1000,
      },
      mutation: { ...config.mutation, ...overrides.mutation },
    });

  const withImmuneCells = (cfg: GameConfig, ...types: ('macrophage' | 'neutrophil')[]) => {
    const run = createRun(cfg, 1, twoDamageTypes);
    types.forEach((type, slotIndex) => placeImmuneCell(run, slotIndex, type));
    return run;
  };

  it('is on only with two Immune Cell Types of a non-Neutral Damage Type unlocked', () => {
    expect(createRun(config, 1).mutationEnabled).toBe(false);
    expect(createRun(config, 1, { ...noAdaptations, macrophage: 1 }).mutationEnabled).toBe(false);
    expect(createRun(config, 1, { ...noAdaptations, macrophage: 1, neutrophil: 1 }).mutationEnabled).toBe(true);
    expect(createRun(config, 1, { ...noAdaptations, macrophage: 1, bCell: 1 }).mutationEnabled).toBe(true);
  });

  it('starts every Run with no Resistance and no Mutation yet', () => {
    const run = createRun(config, 1, twoDamageTypes);
    expect(run.resistance).toEqual({ phagocytosis: 0, chemical: 0, targeted: 0 });
    expect(run.lastMutation).toBeNull();
  });

  it('at the start of Wave 2, raises Resistance by 6 percentage points × the Damage Type share of the previous Wave', () => {
    // Wave 1: only the Macrophage deals damage (two strikes), so Phagocytosis has a share of 1.
    const run = withImmuneCells(arena({}), 'macrophage');
    advanceRun(run, 1.9);
    expect(run.resistance.phagocytosis).toBe(0);
    advanceRun(run, 0.105); // Wave 2 starts at t = 2
    expect(run.wave).toBe(2);
    expect(run.resistance).toEqual({ phagocytosis: 0.06, chemical: 0, targeted: 0 });
    expect(run.lastMutation).toEqual({ wave: 2, changes: { phagocytosis: 0.06, chemical: 0, targeted: 0 }, slowdown: 0 });
  });

  it('counts only HP actually removed, without overkill', () => {
    // One 40 HP Pathogen in Wave 1. The Macrophage (Slot 0) strikes first for 30, then the Neutrophil's 30 removes only 10.
    // Wave 1: Phagocytosis 30 and Chemical 10 of 40 HP removed, shares 0.75 and 0.25.
    const cfg = arena({
      macrophage: { damage: 30, attacksPerSecond: 0.1 },
      neutrophil: { damage: 30, attacksPerSecond: 0.1 },
      pathogen: { hp: 40 },
    });
    const run = withImmuneCells(cfg, 'macrophage', 'neutrophil');
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.06 * 0.75, 12);
    expect(run.resistance.chemical).toBe(0);
  });

  it('leaves Neutral damage out of the shares', () => {
    // Wave 1: the Lymph Node deals far more Neutral damage than the Macrophage, yet Phagocytosis has a share of 1.
    const cfg = arena({ lymphNode: { range: 200, damage: 1000, attacksPerSecond: 1 } });
    const run = withImmuneCells(cfg, 'macrophage');
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.06, 12);
  });

  it('changes nothing after a Wave with only Neutral damage', () => {
    // The Macrophage strikes once at the start (then waits 10 s); in Wave 2 only the Lymph Node deals damage.
    const cfg = arena({ macrophage: { attacksPerSecond: 0.1 }, lymphNode: { range: 200, damage: 10, attacksPerSecond: 1 } });
    const run = withImmuneCells(cfg, 'macrophage');
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.06, 12);
    advanceRun(run, 2);
    expect(run.wave).toBe(3);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.06, 12);
    expect(run.lastMutation).toEqual({ wave: 3, changes: { phagocytosis: 0, chemical: 0, targeted: 0 }, slowdown: 0 });
  });

  it('a Damage Type with a share below a third loses 2 percentage points instead, never below 0', () => {
    // Wave 1: Macrophage only. Wave 2: a Neutrophil 100× as strong joins, so Phagocytosis falls below a third:
    // two strikes of 1 × 0.94 (resisted) against two bursts of 100.
    const run = withImmuneCells(arena({ macrophage: { damage: 1 }, neutrophil: { damage: 100 } }), 'macrophage');
    advanceRun(run, 2.005);
    expect(run.resistance).toEqual({ phagocytosis: 0.06, chemical: 0, targeted: 0 });
    placeImmuneCell(run, 1, 'neutrophil');
    advanceRun(run, 2);
    expect(run.wave).toBe(3);
    expect(run.resistance.phagocytosis).toBeCloseTo(0.04, 12);
    expect(run.resistance.chemical).toBeCloseTo(0.06 * (200 / 201.88), 12);
    expect(run.resistance.targeted).toBe(0);
    expect(run.lastMutation!.wave).toBe(3);
    expect(run.lastMutation!.changes.phagocytosis).toBeCloseTo(-0.02, 12);
    expect(run.lastMutation!.changes.chemical).toBeCloseTo(0.06 * (200 / 201.88), 12);
    expect(run.lastMutation!.changes.targeted).toBe(0);
  });

  it('caps Resistance at 60 %', () => {
    const run = withImmuneCells(arena({ mutation: { resistancePerShare: 0.5 } }), 'macrophage');
    advanceRun(run, 2.005);
    expect(run.resistance.phagocytosis).toBe(0.5);
    advanceRun(run, 2);
    expect(run.resistance.phagocytosis).toBe(0.6);
    expect(run.lastMutation!.changes.phagocytosis).toBeCloseTo(0.1, 12);
  });

  it('stays off without two non-Neutral Immune Cell Types: Resistance stays 0', () => {
    const run = createRun(arena({}), 1, { ...noAdaptations, macrophage: 1 });
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 6.005);
    expect(run.wave).toBe(4);
    expect(run.resistance).toEqual({ phagocytosis: 0, chemical: 0, targeted: 0 });
    expect(run.lastMutation).toBeNull();
  });

  it('Resistance cuts the damage of its Damage Type; Neutral damage is never resisted', () => {
    // Wave 1: Macrophage strikes of 10 (all damage); Phagocytosis Resistance 6 % from Wave 2.
    const run = withImmuneCells(arena({}), 'macrophage');
    advanceRun(run, 2.005);
    const before = run.pathogens[0]!.hp;
    advanceRun(run, 1);
    expect(run.pathogens[0]!.hp).toBeCloseTo(before - 10 * 0.94, 9);

    const withLymphNode = withImmuneCells(arena({ macrophage: { range: 0 }, lymphNode: { range: 200, damage: 10, attacksPerSecond: 1 } }), 'macrophage');
    advanceRun(withLymphNode, 4.5);
    expect(withLymphNode.pathogens[0]!.hp).toBeCloseTo(1e6 - 50, 6);
  });

  it('Resistance applies before Opsonization, and both multiply', () => {
    // A harmless antibody Opsonizes the Pathogen (+75 %) for good at t ≈ 0.1. Neutrophil bursts of 10 at
    // t ≈ 0.03 and 1.03 build Chemical Resistance 6 % for Wave 2 (from 1.5 s); the burst at t ≈ 2.03 deals 10 × 0.94 × 1.75.
    const cfg = arena({ neutrophil: { slow: { strength: 0, durationSeconds: 0 } }, waveSeconds: 1.5 });
    const withBCell = withConfig({
      ...cfg,
      immuneCellTypes: {
        ...cfg.immuneCellTypes,
        bCell: { ...config.immuneCellTypes.bCell, placementCost: 0, damage: 0, attacksPerSecond: 0.1, projectileSpeed: 1000, opsonization: { strength: 0.75, durationSeconds: 100 } },
      },
    });
    const run = createRun(withBCell, 1, { ...twoDamageTypes, bCell: 1 });
    placeImmuneCell(run, 0, 'neutrophil');
    placeImmuneCell(run, 1, 'bCell');
    advanceRun(run, 1.505);
    expect(run.resistance.chemical).toBe(0.06);
    const hp = run.pathogens[0]!.hp;
    advanceRun(run, 0.6);
    expect(run.pathogens[0]!.hp).toBeCloseTo(hp - 10 * 0.94 * 1.75, 9);
  });

  it('Engulf asks whether the resisted hit would destroy the Pathogen', () => {
    // 19.7 HP, Macrophage strikes of 10 with Engulf at 50 %: 9.7 HP after the first strike in Wave 1 (1 s).
    // In Wave 2 the strike deals 10 × 0.94 = 9.4 < 9.7, so it Engulfs; without Mutation, 10 kills normally.
    const cfg = arena({ macrophage: { engulfThreshold: 0.5, digestionSeconds: 1 }, pathogen: { hp: 19.7 }, waveSeconds: 1 });
    const run = withImmuneCells(cfg, 'macrophage');
    advanceRun(run, 1.1);
    expect(run.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });
    expect(run.pathogensDestroyed).toBe(1);

    const withoutMutation = createRun(cfg, 1, { ...noAdaptations, macrophage: 1 });
    placeImmuneCell(withoutMutation, 0, 'macrophage');
    advanceRun(withoutMutation, 1.1);
    expect(withoutMutation.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: false });
    expect(withoutMutation.pathogensDestroyed).toBe(1);
  });

  it('reports the Resistance at Run End', () => {
    const run = withImmuneCells(arena({}), 'macrophage');
    advanceRun(run, 2.005);
    contract(run);
    expect(run.runEnd!.resistance).toEqual({ phagocytosis: 0.06, chemical: 0, targeted: 0 });
  });
});

describe('damage dealt', () => {
  /** A record of damage by source: these values, 0 for every other source. */
  const zeroElse = (bySource: Partial<Record<DamageSource, number>>) => ({
    ...Object.fromEntries(damageSources.map((source) => [source, 0])),
    ...bySource,
  });
  const allImmuneCellTypes = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, lymphVessel: 2 };
  /**
   * All Slots at the Lymph Node centre, a passive Lymph Node and still
   * Streptococci 100 away, one every `spawnIntervalSeconds`; Waves last 2 s.
   */
  const arena = (overrides: {
    macrophage?: Partial<GameConfig['immuneCellTypes']['macrophage']>;
    neutrophil?: Partial<GameConfig['immuneCellTypes']['neutrophil']>;
    bCell?: Partial<GameConfig['immuneCellTypes']['bCell']>;
    lymphNode?: Partial<GameConfig['lymphNode']>;
    pathogen?: Partial<GameConfig['pathogenTypes']['streptococcus']>;
    spawnIntervalSeconds?: number;
  }) =>
    withConfig({
      startingAtp: 100,
      battlefield: { radius: 100 },
      slots: { count: 8, ringRadius: 0 },
      lymphNode: { ...passiveLymphNode, radius: 40, atpGainMultiplier: 1, maxHp: 1e9, projectileSpeed: 500, ...overrides.lymphNode },
      immuneCellTypes: {
        macrophage: { damageType: 'phagocytosis', placementCost: 0, damage: 10, attacksPerSecond: 1, range: 170, engulfThreshold: 0, ...overrides.macrophage },
        neutrophil: { damageType: 'chemical', placementCost: 0, damage: 10, attacksPerSecond: 1, range: 170, ...overrides.neutrophil },
        bCell: { damageType: 'targeted', placementCost: 0, damage: 5, attacksPerSecond: 1, range: 170, projectileSpeed: 1000, ...overrides.bCell },
      },
      pathogenTypes: {
        streptococcus: { radius: 10, hp: 1e6, speed: 0, contactDamagePerSecond: 0, atpReward: 0, spawnWeight: 1, ...overrides.pathogen },
      },
      waves: { durationSeconds: 2, spawnIntervalSeconds: overrides.spawnIntervalSeconds ?? 1000, spawnRateGrowth: 1, hpGrowth: 1, firstThemedWave: 1000 },
      mutation: { ...config.mutation, resistancePerShare: 0 },
    });

  const withImmuneCells = (cfg: GameConfig, ...types: ('macrophage' | 'neutrophil' | 'bCell')[]) => {
    const run = createRun(cfg, 1, allImmuneCellTypes);
    types.forEach((type, slotIndex) => placeImmuneCell(run, slotIndex, type));
    return run;
  };

  it('starts every Run at zero for every source', () => {
    const run = createRun(config, 1);
    expect(run.damageThisRun).toEqual({
      bySource: zeroElse({ macrophage: 0, neutrophil: 0, bCell: 0, lymphNode: 0 }),
      pathogensDestroyed: 0,
    });
  });

  it('adds up the HP each Immune Cell Type and the Lymph Node removed over the Run', () => {
    // Two Macrophage strikes of 10 and two Lymph Node shots of 7 land within 1.5 s.
    const run = withImmuneCells(arena({ lymphNode: { range: 200, damage: 7, attacksPerSecond: 1 } }), 'macrophage');
    advanceRun(run, 1.5);
    expect(run.damageThisRun.bySource).toEqual(zeroElse({ macrophage: 20, neutrophil: 0, bCell: 0, lymphNode: 14 }));
  });

  it('credits antibodies to the B Cell that fired them', () => {
    // Antibodies fly 100 at 1000/s: two hits of 5 land within 1.5 s.
    const run = withImmuneCells(arena({}), 'bCell');
    advanceRun(run, 1.5);
    expect(run.damageThisRun.bySource).toEqual(zeroElse({ macrophage: 0, neutrophil: 0, bCell: 10, lymphNode: 0 }));
  });

  it('counts only HP actually removed: no overkill, an Engulf counts the HP left', () => {
    // One 40 HP Pathogen: the Macrophage strikes for 30, then the Neutrophil's 30 removes the last 10.
    const overkill = withImmuneCells(
      arena({ macrophage: { damage: 30, attacksPerSecond: 0.1 }, neutrophil: { damage: 30, attacksPerSecond: 0.1 }, pathogen: { hp: 40 } }),
      'macrophage',
      'neutrophil',
    );
    advanceRun(overkill, 1);
    expect(overkill.damageThisRun).toEqual({ bySource: zeroElse({ macrophage: 30, neutrophil: 10, bCell: 0, lymphNode: 0 }), pathogensDestroyed: 1 });

    // 25 HP, strikes of 10 with Engulf at 60 %: the second strike Engulfs the 15 HP left.
    const engulf = withImmuneCells(arena({ macrophage: { engulfThreshold: 0.6, digestionSeconds: 1 }, pathogen: { hp: 25 } }), 'macrophage');
    advanceRun(engulf, 1.5);
    expect(engulf.slots[0]!.immuneCell!.lastStrike).toMatchObject({ engulf: true });
    expect(engulf.damageThisRun).toEqual({ bySource: zeroElse({ macrophage: 25, neutrophil: 0, bCell: 0, lymphNode: 0 }), pathogensDestroyed: 1 });
  });

  it('keeps the previous Wave apart: none in Wave 1, then the damage and Pathogens destroyed of the Wave just completed', () => {
    // 25 HP Pathogens, Macrophage strikes of 10 per second. Wave 1 (strikes at about 0 and 1 s): 20 HP, nothing destroyed.
    // Wave 2 (about 2 and 3 s): the last 5 HP of the first Pathogen, then 10 on the next.
    const run = withImmuneCells(arena({ pathogen: { hp: 25 }, spawnIntervalSeconds: 0.5 }), 'macrophage');
    advanceRun(run, 1.9);
    expect(run.damageLastWave).toBeNull();
    advanceRun(run, 0.2); // Wave 2 starts at t = 2
    expect(run.wave).toBe(2);
    expect(run.damageLastWave).toEqual({ bySource: zeroElse({ macrophage: 20, neutrophil: 0, bCell: 0, lymphNode: 0 }), pathogensDestroyed: 0 });
    advanceRun(run, 1.8);
    expect(run.damageLastWave!.bySource.macrophage).toBe(20);
    advanceRun(run, 0.1); // Wave 3
    expect(run.damageLastWave).toEqual({ bySource: zeroElse({ macrophage: 15, neutrophil: 0, bCell: 0, lymphNode: 0 }), pathogensDestroyed: 1 });
    expect(run.damageThisRun).toEqual({ bySource: zeroElse({ macrophage: 35, neutrophil: 0, bCell: 0, lymphNode: 0 }), pathogensDestroyed: 1 });
  });

  it('keeps the damage of an Immune Cell removed by Apoptosis in the Run total', () => {
    const run = withImmuneCells(arena({}), 'macrophage');
    advanceRun(run, 1.5);
    triggerApoptosis(run, 0);
    advanceRun(run, 1);
    expect(run.damageThisRun.bySource.macrophage).toBe(20);
  });
});
