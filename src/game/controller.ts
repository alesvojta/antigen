import type { GameConfig, RunUpgradeId } from '../data/config';
import { advanceRun, createRun, purchaseRunUpgrade, retreat, type PurchaseResult, type Run } from '../sim';

/** Game speed multipliers the player can pick (2× becomes an Adaptation later). */
export type GameSpeed = 1 | 2;

/** Longest real frame time fed to the simulation, so a backgrounded tab doesn't fast-forward. */
export const MAX_FRAME_SECONDS = 0.25;
/** UI listeners are notified at most this often while the simulation runs. */
export const UI_NOTIFY_INTERVAL_SECONDS = 0.1;

export interface FrameScheduler {
  request(callback: (timeMs: number) => void): number;
  cancel(handle: number): void;
}

export interface GameControllerOptions {
  readonly config: GameConfig;
  /** Seed for each new Run. Outside src/sim, so wall-clock/Math.random sources are fine. */
  readonly nextSeed?: () => number;
  /** Defaults to requestAnimationFrame. Injectable for tests. */
  readonly scheduler?: FrameScheduler;
}

type Listener = () => void;
/** Called every animation frame after the simulation advanced, with real seconds since the last frame. */
type FrameListener = (run: Run, realSeconds: number) => void;

const defaultSeed = () => (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;

const animationFrameScheduler: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * Owns the current Run, the frame loop, pause and speed. Rendering subscribes
 * per frame (`onFrame`), the UI subscribes to throttled change notifications
 * (`subscribe`). Neither owns game logic; all of it stays in src/sim.
 */
export class GameController {
  private currentRun: Run;
  private currentSpeed: GameSpeed = 1;
  private isPaused = false;
  private readonly listeners = new Set<Listener>();
  private readonly frameListeners = new Set<FrameListener>();
  private readonly config: GameConfig;
  private readonly nextSeed: () => number;
  private readonly scheduler: FrameScheduler;
  private frameHandle: number | null = null;
  private lastFrameMs: number | null = null;
  private secondsSinceNotify = 0;

  constructor(options: GameControllerOptions) {
    this.config = options.config;
    this.nextSeed = options.nextSeed ?? defaultSeed;
    this.scheduler = options.scheduler ?? animationFrameScheduler;
    this.currentRun = createRun(this.config, this.nextSeed());
  }

  get run(): Run {
    return this.currentRun;
  }

  get speed(): GameSpeed {
    return this.currentSpeed;
  }

  get paused(): boolean {
    return this.isPaused;
  }

  start(): void {
    if (this.frameHandle !== null) return;
    this.lastFrameMs = null;
    this.frameHandle = this.scheduler.request(this.onAnimationFrame);
  }

  stop(): void {
    if (this.frameHandle !== null) this.scheduler.cancel(this.frameHandle);
    this.frameHandle = null;
  }

  /**
   * Advances the game by `realSeconds` of wall time (clamped, scaled by speed,
   * zero while paused), notifies frame listeners and, throttled, UI listeners.
   */
  tick(realSeconds: number): void {
    const frameSeconds = Math.min(Math.max(realSeconds, 0), MAX_FRAME_SECONDS);
    const run = this.currentRun;
    const wasRunning = run.runEnd === null;
    if (!this.isPaused) advanceRun(run, frameSeconds * this.currentSpeed);

    for (const listener of this.frameListeners) listener(run, frameSeconds);

    this.secondsSinceNotify += frameSeconds;
    const justEnded = wasRunning && run.runEnd !== null;
    if (justEnded || this.secondsSinceNotify >= UI_NOTIFY_INTERVAL_SECONDS - 1e-9) this.notify();
  }

  setPaused(paused: boolean): void {
    if (this.isPaused === paused) return;
    this.isPaused = paused;
    this.notify();
  }

  togglePause(): void {
    this.setPaused(!this.isPaused);
  }

  setSpeed(speed: GameSpeed): void {
    if (this.currentSpeed === speed) return;
    this.currentSpeed = speed;
    this.notify();
  }

  purchaseRunUpgrade(upgradeId: RunUpgradeId): PurchaseResult {
    const result = purchaseRunUpgrade(this.currentRun, upgradeId);
    if (result.ok) this.notify();
    return result;
  }

  retreat(): void {
    if (this.currentRun.runEnd) return;
    retreat(this.currentRun);
    this.notify();
  }

  /** Replaces the current Run with a fresh one and unpauses. */
  newRun(): void {
    this.currentRun = createRun(this.config, this.nextSeed());
    this.isPaused = false;
    this.notify();
  }

  /** Throttled change notifications for the UI. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Per-frame callbacks for the renderer. Returns an unsubscribe function. */
  onFrame(listener: FrameListener): () => void {
    this.frameListeners.add(listener);
    return () => this.frameListeners.delete(listener);
  }

  private notify(): void {
    this.secondsSinceNotify = 0;
    for (const listener of this.listeners) listener();
  }

  private readonly onAnimationFrame = (timeMs: number): void => {
    const realSeconds = this.lastFrameMs === null ? 0 : (timeMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = timeMs;
    this.frameHandle = this.scheduler.request(this.onAnimationFrame);
    this.tick(realSeconds);
  };
}
