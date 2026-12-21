import { describe, expect, it, vi } from 'vitest';
import { config } from '../data/config';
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

const createController = () => {
  let seed = 1;
  return new GameController({ config, nextSeed: () => seed++, scheduler: manualScheduler() });
};

describe('GameController', () => {
  it('advances the Run by real time scaled by speed', () => {
    const controller = createController();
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
    const controller = createController();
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
});
