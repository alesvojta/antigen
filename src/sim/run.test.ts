import { describe, expect, it } from 'vitest';
import { adaptationIds, config, runUpgradeIds, type AdaptationConfig, type GameConfig, type RunUpgradeId } from '../data/config';
import { noAdaptations, type AdaptationLevels } from './metaProgress';
import { advanceRun, createRun, purchaseRunUpgrade, retreat } from './run';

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
        strongerLymphNode: { ...adaptation, effectPerLevel: 2 },
        resilience: { ...adaptation, effectPerLevel: 20 },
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

    it('raise the starting Lymph Node stats and starting ATP by effect × level', () => {
      const run = createRun(
        adaptationConfig,
        1,
        levels({ strongerLymphNode: 2, resilience: 1, healing: 3, atpReserve: 2, efficientMetabolism: 2 }),
      );
      expect(run.lymphNode.damage).toBe(14);
      expect(run.lymphNode.maxHp).toBe(120);
      expect(run.lymphNode.hp).toBe(120);
      expect(run.lymphNode.regenerationPerSecond).toBe(1.5);
      expect(run.lymphNode.atpGainMultiplier).toBeCloseTo(1.2, 9);
      expect(run.atp).toBe(25);
    });

    it('Run Upgrades add on top of the Adaptation bonus', () => {
      const run = createRun(adaptationConfig, 1, levels({ strongerLymphNode: 2, resilience: 1, atpReserve: 10 }));
      purchaseRunUpgrade(run, 'damage');
      purchaseRunUpgrade(run, 'maxHp');
      expect(run.lymphNode.damage).toBe(15);
      expect(run.lymphNode.maxHp).toBe(121);
      expect(run.lymphNode.hp).toBe(121);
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
      runEnd: run.runEnd,
    });

    it('gives the same Run for the same seed', () => {
      const a = createRun(config, 42);
      const b = createRun(config, 42);
      advanceRun(a, 60);
      advanceRun(b, 60);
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
