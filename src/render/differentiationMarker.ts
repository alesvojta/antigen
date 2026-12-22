/** How long the ring around an Immune Cell pulses once its Differentiation choice opens, in Run seconds. */
export const DIFFERENTIATION_PULSE_SECONDS = 3;

/** How an Immune Cell with an open Differentiation choice is marked: the quiet diamond always, plus a fading ring. */
export interface DifferentiationMarker {
  /** Strength of the attention ring, 1 when the choice opens, fading to 0 after the pulse; 0 = diamond only. */
  readonly ring: number;
}

export interface DifferentiationMarkers {
  /**
   * Marks for the Immune Cells on the battlefield at Run time `runSeconds`,
   * by Immune Cell id; only those whose choice is open get one.
   */
  update(
    immuneCells: readonly { readonly id: number; readonly canDifferentiate: boolean }[],
    runSeconds: number,
  ): ReadonlyMap<number, DifferentiationMarker>;
}

/**
 * Presentation state for the battlefield marker of an open Differentiation
 * choice. The renderer, not the sim, remembers when it first saw each choice
 * open: when the pulse ran is a purely visual fact, so it stays out of the
 * sim state and the save. Time is Run time, so a paused game does not use
 * the pulse up. Run time going backwards means a new Run, which forgets all.
 * A choice already open when a save loads pulses once on load, as a reminder.
 */
export function createDifferentiationMarkers(): DifferentiationMarkers {
  let openedAt = new Map<number, number>();
  let lastRunSeconds = -Infinity;
  return {
    update(immuneCells, runSeconds) {
      const previous = runSeconds < lastRunSeconds ? new Map<number, number>() : openedAt;
      lastRunSeconds = runSeconds;
      openedAt = new Map();
      const markers = new Map<number, DifferentiationMarker>();
      for (const { id, canDifferentiate } of immuneCells) {
        if (!canDifferentiate) continue;
        const since = previous.get(id) ?? runSeconds;
        openedAt.set(id, since);
        const t = Math.min(1, (runSeconds - since) / DIFFERENTIATION_PULSE_SECONDS);
        markers.set(id, { ring: t >= 1 ? 0 : 0.5 + 0.5 * Math.cos(Math.PI * t) });
      }
      return markers;
    },
  };
}
