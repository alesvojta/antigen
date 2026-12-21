import { describe, expect, it, vi } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { memoryPayout, newMetaProgress, noAdaptations, type MetaProgress } from '../sim';
import { GameController, MAX_FRAME_SECONDS, type FrameScheduler } from './controller';

const manualScheduler = (): FrameScheduler & { fire(timeMs: number): void } => {
  let pending: ((timeMs: number) => void) | null = null;
  return {
    request: (callback) => {
      pending = callback;
      return 1;
    },
    cancel: () => {
      pending = null;
    },
    fire: (timeMs) => pending?.(timeMs),
  };
};

const accelerated: MetaProgress = { ...newMetaProgress(), adaptations: { ...noAdaptations, acceleration: 1 } };

const createController = (
  options: { progress?: MetaProgress; onProgressChange?: (progress: MetaProgress) => void; config?: GameConfig } = {},
) => {
  let seed = 1;
  return new GameController({ config, ...options, nextSeed: () => seed++, scheduler: manualScheduler() });
};

/** A Lymph Node that never attacks and Collapses at the first contact. */
const fragileConfig: GameConfig = {
  ...config,
  lymphNode: { ...config.lymphNode, range: 0, maxHp: 0.01, regenerationPerSecond: 0 },
};

describe('GameController', () => {
  it('advances the Run by real time scaled by speed', () => {
    const controller = createController({ progress: accelerated });
    controller.tick(0.1);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
    controller.setSpeed(2);
    controller.tick(0.1);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.3, 5);
  });

  it('does not advance while paused', () => {
    const controller = createController();
    controller.togglePause();
    controller.tick(0.2);
    expect(controller.run.elapsedSeconds).toBe(0);
    controller.togglePause();
    controller.tick(0.2);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.2, 5);
  });

  it('clamps long frames so a backgrounded tab does not fast-forward', () => {
    const controller = createController();
    controller.tick(30);
    expect(controller.run.elapsedSeconds).toBeCloseTo(MAX_FRAME_SECONDS, 5);
  });

  it('notifies UI listeners throttled, not every frame', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.subscribe(listener);
    for (let frame = 0; frame < 60; frame++) controller.tick(1 / 60);
    expect(listener.mock.calls.length).toBeGreaterThanOrEqual(9);
    expect(listener.mock.calls.length).toBeLessThanOrEqual(11);
  });

  it('notifies frame listeners every frame', () => {
    const controller = createController();
    const frame = vi.fn();
    controller.onFrame(frame);
    controller.tick(1 / 60);
    controller.tick(1 / 60);
    expect(frame).toHaveBeenCalledTimes(2);
  });

  it('notifies immediately on actions and Run End', () => {
    const controller = createController({ progress: accelerated });
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.setSpeed(2);
    controller.retreat();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(controller.run.runEnd?.reason).toBe('retreat');
  });

  it('starts a fresh Run with a new seed', () => {
    const controller = createController();
    const first = controller.run;
    controller.togglePause();
    controller.retreat();
    controller.newRun();
    expect(controller.run).not.toBe(first);
    expect(controller.run.seed).not.toBe(first.seed);
    expect(controller.run.runEnd).toBeNull();
    expect(controller.paused).toBe(false);
  });

  it('drives ticks from the frame scheduler', () => {
    const scheduler = manualScheduler();
    const controller = new GameController({ config, nextSeed: () => 1, scheduler });
    controller.start();
    scheduler.fire(1000);
    scheduler.fire(1100);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
    controller.stop();
    scheduler.fire(1200);
    expect(controller.run.elapsedSeconds).toBeCloseTo(0.1, 5);
  });

  describe('meta progression', () => {
    it('refuses 2× speed until Acceleration is bought', () => {
      const controller = createController();
      expect(controller.maxSpeed).toBe(1);
      expect(controller.setSpeed(2)).toBe(false);
      expect(controller.speed).toBe(1);

      const accelerating = createController({ progress: accelerated });
      expect(accelerating.maxSpeed).toBe(2);
      expect(accelerating.setSpeed(2)).toBe(true);
      expect(accelerating.speed).toBe(2);
    });

    it('pays out Memory and records the Best Wave once at Run End, and saves', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ progress: { ...newMetaProgress(), memory: 5 }, onProgressChange: (p) => saved.push(p) });
      for (let i = 0; i < 4 * 40; i++) controller.tick(0.25); // 40 s: Wave 2
      controller.retreat();
      controller.retreat();
      controller.tick(0.25);

      const payout = memoryPayout(config, 2, noAdaptations);
      expect(controller.runEndRecord).toEqual({
        progress: { memory: 5 + payout, adaptations: noAdaptations, bestWave: 2 },
        memoryPayout: payout,
        isNewBestWave: true,
      });
      expect(controller.progress).toEqual({ memory: 5 + payout, adaptations: noAdaptations, bestWave: 2 });
      expect(saved).toEqual([controller.progress]);
    });

    it('also records a Collapse detected during a frame', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ config: fragileConfig, onProgressChange: (p) => saved.push(p) });
      const listener = vi.fn();
      controller.subscribe(listener);
      for (let i = 0; i < 40 && !controller.run.runEnd; i++) controller.tick(0.25);

      expect(controller.run.runEnd?.reason).toBe('collapse');
      expect(controller.runEndRecord?.memoryPayout).toBe(memoryPayout(fragileConfig, 1, noAdaptations));
      expect(controller.progress.bestWave).toBe(1);
      expect(saved).toHaveLength(1);
      expect(listener).toHaveBeenCalled();
    });

    it('buys Adaptations with Memory, saves, and applies them to the next Run', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ progress: { ...newMetaProgress(), memory: 1000 }, onProgressChange: (p) => saved.push(p) });
      const listener = vi.fn();
      controller.subscribe(listener);

      expect(controller.purchaseAdaptation('resilience')).toEqual({ ok: true });
      expect(controller.progress.adaptations.resilience).toBe(1);
      expect(controller.progress.memory).toBe(1000 - config.adaptations.resilience.baseCost);
      expect(saved).toEqual([controller.progress]);
      expect(listener).toHaveBeenCalledTimes(1);

      controller.retreat();
      controller.newRun();
      expect(controller.runEndRecord).toBeNull();
      expect(controller.run.lymphNode.maxHp).toBe(config.lymphNode.maxHp + config.adaptations.resilience.effectPerLevel);
    });

    it('fails an Adaptation purchase cleanly without enough Memory', () => {
      const saved: MetaProgress[] = [];
      const controller = createController({ onProgressChange: (p) => saved.push(p) });
      expect(controller.purchaseAdaptation('resilience')).toEqual({ ok: false, reason: 'insufficientMemory' });
      expect(controller.progress).toEqual(newMetaProgress());
      expect(saved).toEqual([]);
    });
  });
});
