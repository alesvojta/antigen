import type { GameConfig } from '../data/config';
import { advanceRun, createRun, retreat, type Run, type RunEndSummary } from './run';

/** A scripted player for headless Runs (balancing, smoke checks). */
export interface Strategy {
  /** Game time between decisions. */
  readonly decisionIntervalSeconds: number;
  /** Called at the start and then every interval; may purchase Run Upgrades or Retreat. */
  decide(run: Run): void;
}

/**
 * Plays a whole Run without rendering. If the Run is still going after
 * `maxSeconds` of game time, the strategy is considered stalled and Retreats.
 */
export function simulateRun(
  config: GameConfig,
  seed: number,
  strategy: Strategy,
  maxSeconds: number,
): RunEndSummary {
  const run = createRun(config, seed);
  while (!run.runEnd) {
    if (run.elapsedSeconds >= maxSeconds) {
      retreat(run);
      break;
    }
    strategy.decide(run);
    advanceRun(run, strategy.decisionIntervalSeconds);
  }
  return run.runEnd!;
}
