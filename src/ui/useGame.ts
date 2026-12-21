import { useEffect, useReducer } from 'preact/hooks';
import type { GameController } from '../game/controller';

/**
 * Re-renders the calling component whenever the controller notifies
 * (throttled ~10 Hz while running, immediately on player actions).
 * The Run is mutated in place, so components read it directly on render.
 */
export function useGameUpdates(controller: GameController): void {
  const [, forceUpdate] = useReducer((version: number) => version + 1, 0);
  useEffect(() => controller.subscribe(() => forceUpdate(undefined)), [controller]);
}
