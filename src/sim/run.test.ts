import { describe, expect, it } from 'vitest';
import { adaptationIds, config, runUpgradeIds, type AdaptationConfig, type GameConfig, type RunUpgradeId } from '../data/config';
import { noAdaptations, type AdaptationLevels } from './metaProgress';
import {
  advanceRun,
  createRun,
  immuneCellLevelStats,
  nextMilestoneLevel,
  placeImmuneCell,
  purchaseImmuneCellLevel,
  purchaseRunUpgrade,
  retreat,
} from './run';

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
    const adaptation: AdaptationConfig = { branch: 'body', baseCost: 1, costGrowth: 1, effectPerLevel: 0, maxLevel: Infinity };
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

  it('Retreat ends the Run at once with the same kind of summary', () => {
    const run = createRun(withConfig({ waves: { durationSeconds: 20 } }), 1);
    advanceRun(run, 45);
    retreat(run);

    expect(run.runEnd).toEqual({
      reason: 'retreat',
      waveReached: 3,
      pathogensDestroyed: run.pathogensDestroyed,
      durationSeconds: run.elapsedSeconds,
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
      const allSlots = { ...noAdaptations, macrophage: 1, lymphVessel: 7, atpReserve: 100 };
      const a = createRun(config, 42, allSlots);
      const b = createRun(config, 42, allSlots);
      for (const run of [a, b]) for (let slot = 0; slot < 4; slot++) placeImmuneCell(run, slot, 'macrophage');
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
    retreat(run);
    expect(placeImmuneCell(run, 0, 'macrophage')).toEqual({ ok: false, reason: 'runEnded' });
  });
});

describe('Immune Cell Levels', () => {
  const levels = (partial: Partial<AdaptationLevels>): AdaptationLevels => ({ ...noAdaptations, ...partial });
  const adaptation: AdaptationConfig = { branch: 'body', baseCost: 1, costGrowth: 1, effectPerLevel: 0, maxLevel: Infinity };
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
    retreat(run);
    expect(purchaseImmuneCellLevel(run, 0)).toEqual({ ok: false, reason: 'runEnded' });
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
        streptococcus: { radius: 10, hp: 100, speed: 0, contactDamagePerSecond: 0, atpReward: 3, ...overrides.pathogen },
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
