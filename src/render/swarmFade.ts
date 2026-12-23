// Fades the swarm around the Slot the player is aiming at, so the Immune Cell
// under it can be recognised and picked (docs/design/pathogens.md). Visual only.

/** A Pathogen whose rim is this close to the Slot (battlefield units) is faded the most… */
export const SWARM_FADE_INNER = 20;
/** …and beyond this distance not at all. */
export const SWARM_FADE_OUTER = 55;
/** Opacity left to the most faded Pathogens: still there, but the Immune Cell reads through them. */
export const SWARM_FADE_MIN_ALPHA = 0.15;
/** Real seconds the fade takes to come and go. */
export const SWARM_FADE_SECONDS = 0.15;

interface FadeSpot {
  x: number;
  y: number;
  /** 0–1: how far the fade has come in. */
  strength: number;
}

export interface SwarmFade {
  /** Moves the fades by `realSeconds` towards the Slots the player is aiming at now. */
  update(slots: readonly { readonly index: number; readonly x: number; readonly y: number }[], focused: ReadonlySet<number>, realSeconds: number): void;
  /** Opacity of a Pathogen of `radius` at (x, y): 1 away from every focused Slot. */
  alphaAt(x: number, y: number, radius: number): number;
  /** Drops every fade at once (a new Run). */
  reset(): void;
}

export function createSwarmFade(): SwarmFade {
  const spots = new Map<number, FadeSpot>();
  return {
    update(slots, focused, realSeconds) {
      const step = realSeconds / SWARM_FADE_SECONDS;
      for (const { index, x, y } of slots) {
        const spot = spots.get(index);
        if (focused.has(index)) {
          if (spot) spot.strength = Math.min(1, spot.strength + step);
          else spots.set(index, { x, y, strength: Math.min(1, step) });
        } else if (spot) {
          spot.strength -= step;
          if (spot.strength <= 0) spots.delete(index);
        }
      }
    },
    alphaAt(x, y, radius) {
      let alpha = 1;
      for (const spot of spots.values()) {
        const distance = Math.hypot(x - spot.x, y - spot.y) - radius;
        const away = Math.min(Math.max((distance - SWARM_FADE_INNER) / (SWARM_FADE_OUTER - SWARM_FADE_INNER), 0), 1);
        const eased = away * away * (3 - 2 * away);
        alpha = Math.min(alpha, 1 - (1 - SWARM_FADE_MIN_ALPHA) * (1 - eased) * spot.strength);
      }
      return alpha;
    },
    reset() {
      spots.clear();
    },
  };
}
