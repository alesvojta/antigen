/**
 * How long a notice (a Run notice, the notice about new Immunopedia Entries)
 * still stays. The time runs only while nothing holds it: the pointer over the
 * notice, or the paused game (also under the open Immunopedia). Times in ms
 * from any monotonic clock.
 */
export interface NoticeTimer {
  /** Time left when it was last held (or at the start). */
  readonly remainingMs: number;
  /** When it last started running, or null while held. */
  readonly runningSince: number | null;
}

export function startNoticeTimer(durationMs: number, now: number, held: boolean): NoticeTimer {
  return { remainingMs: durationMs, runningSince: held ? null : now };
}

export function holdNoticeTimer(timer: NoticeTimer, now: number): NoticeTimer {
  if (timer.runningSince === null) return timer;
  return { remainingMs: Math.max(timer.remainingMs - (now - timer.runningSince), 0), runningSince: null };
}

/** Runs again with the time left, but at least `minRemainingMs`, so a notice does not vanish the moment it is released. */
export function releaseNoticeTimer(timer: NoticeTimer, now: number, minRemainingMs: number): NoticeTimer {
  if (timer.runningSince !== null) return timer;
  return { remainingMs: Math.max(timer.remainingMs, minRemainingMs), runningSince: now };
}
