// How a Pathogen's statuses (Slow, Opsonization, Degranulation) are marked over
// it (docs/design/pathogens.md, Čitelné značky v roji). Visual only: reads the
// Pathogen, owns no logic.
import type { Pathogen, TimedStatus } from '../sim';

/** The Opsonized mark fades out over the Opsonization's last this many seconds. */
export const OPSONIZATION_FADE_SECONDS = 0.5;
/** The Slow mark fades out over a Slow's last this many seconds. */
export const SLOW_FADE_SECONDS = 0.3;
/** The Degranulation mark fades out over its last this many seconds. */
export const DEGRANULATION_FADE_SECONDS = 0.4;
/** Tiny Pathogens (Influenza, Candida Spore) get marks no smaller than for this radius, so they stay legible. */
export const MIN_MARKED_RADIUS = 7.5;

/** One status mark, drawn at `alpha` around the rim from `statusMarkRim`. */
export interface StatusMark {
  readonly alpha: number;
}

export interface StatusMarks {
  readonly slow: StatusMark | null;
  readonly opsonization: StatusMark | null;
  readonly degranulation: StatusMark | null;
}

/** The rim the marks of a Pathogen of body radius `pathogenRadius` sit on. */
export function statusMarkRim(pathogenRadius: number): number {
  return Math.max(pathogenRadius, MIN_MARKED_RADIUS);
}

/** The marks over a Pathogen, null for each status it does not have. */
export function statusMarks(pathogen: Pick<Pathogen, 'slow' | 'opsonization' | 'degranulation'>): StatusMarks {
  return {
    slow: mark(pathogen.slow, SLOW_FADE_SECONDS),
    opsonization: mark(pathogen.opsonization, OPSONIZATION_FADE_SECONDS),
    degranulation: mark(pathogen.degranulation, DEGRANULATION_FADE_SECONDS),
  };
}

function mark(status: TimedStatus | null, fadeSeconds: number): StatusMark | null {
  if (!status) return null;
  return { alpha: Math.min(1, status.secondsLeft / fadeSeconds) };
}
