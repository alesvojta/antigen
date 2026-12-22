import { describe, expect, it } from 'vitest';
import { startOfflineClock, type OfflineClockPage, type OfflineClockTimer } from './offlineClock';

/** A page, clock and interval timer the test drives by hand. */
function fakeEnvironment(startMs: number) {
  let nowMs = startMs;
  let visible = true;
  const visibilityListeners = new Set<() => void>();
  const pageHideListeners = new Set<() => void>();
  const intervals = new Map<number, { callback: () => void; everyMs: number; nextMs: number }>();
  let nextHandle = 1;

  const page: OfflineClockPage = {
    isVisible: () => visible,
    onVisibilityChange: (listener) => {
      visibilityListeners.add(listener);
      return () => visibilityListeners.delete(listener);
    },
    onPageHide: (listener) => {
      pageHideListeners.add(listener);
      return () => pageHideListeners.delete(listener);
    },
  };
  const timer: OfflineClockTimer = {
    setInterval: (callback, everyMs) => {
      const handle = nextHandle++;
      intervals.set(handle, { callback, everyMs, nextMs: nowMs + everyMs });
      return handle;
    },
    clearInterval: (handle) => void intervals.delete(handle),
  };

  return {
    page,
    timer,
    now: () => nowMs,
    /** Moves the clock on, firing due intervals in order. */
    advance(ms: number) {
      const endMs = nowMs + ms;
      for (;;) {
        const due = [...intervals.values()].filter((entry) => entry.nextMs <= endMs).sort((a, b) => a.nextMs - b.nextMs)[0];
        if (!due) break;
        nowMs = due.nextMs;
        due.nextMs += due.everyMs;
        due.callback();
      }
      nowMs = endMs;
    },
    hide() {
      visible = false;
      for (const listener of visibilityListeners) listener();
    },
    show() {
      visible = true;
      for (const listener of visibilityListeners) listener();
    },
    pageHide() {
      for (const listener of pageHideListeners) listener();
    },
    get activeIntervals() {
      return intervals.size;
    },
  };
}

const HOUR_MS = 3600_000;
const T0 = 1_700_000_000_000;

function startClock(env: ReturnType<typeof fakeEnvironment>, lastSeenAt: number | null) {
  const away: number[] = [];
  const writes: number[] = [];
  const clock = startOfflineClock({
    now: env.now,
    page: env.page,
    timer: env.timer,
    lastSeenAt,
    onAway: (seconds) => away.push(seconds),
    saveLastSeenAt: (at) => writes.push(at),
  });
  return { clock, away, writes };
}

describe('offline clock', () => {
  it('on start, reports the time since the game was last seen and marks it seen now', () => {
    const env = fakeEnvironment(T0 + 3 * HOUR_MS);
    const { away, writes } = startClock(env, T0);
    expect(away).toEqual([3 * 3600]);
    expect(writes).toEqual([T0 + 3 * HOUR_MS]);
  });

  it('reports nothing on the very first start', () => {
    const env = fakeEnvironment(T0);
    const { away, writes } = startClock(env, null);
    expect(away).toEqual([]);
    expect(writes).toEqual([T0]);
  });

  it('marks the game seen every 30 s while the page is visible', () => {
    const env = fakeEnvironment(T0);
    const { writes } = startClock(env, null);
    env.advance(95_000);
    expect(writes).toEqual([T0, T0 + 30_000, T0 + 60_000, T0 + 90_000]);
  });

  it('marks the game seen when the page is hidden or unloaded, and stops marking while hidden', () => {
    const env = fakeEnvironment(T0);
    const { writes } = startClock(env, null);
    env.advance(10_000);
    env.hide();
    env.pageHide();
    env.advance(HOUR_MS);
    expect(writes).toEqual([T0, T0 + 10_000, T0 + 10_000]);
  });

  it('on becoming visible again, reports the time hidden and resumes marking', () => {
    const env = fakeEnvironment(T0);
    const { away, writes } = startClock(env, null);
    env.advance(10_000);
    env.hide();
    env.advance(2 * HOUR_MS);
    env.show();
    expect(away).toEqual([2 * 3600]);
    expect(writes.at(-1)).toBe(T0 + 10_000 + 2 * HOUR_MS);

    env.advance(30_000);
    expect(writes.at(-1)).toBe(T0 + 10_000 + 2 * HOUR_MS + 30_000);
  });

  it('stops listening and marking when stopped', () => {
    const env = fakeEnvironment(T0);
    const { clock, away, writes } = startClock(env, null);
    clock.stop();
    env.hide();
    env.advance(HOUR_MS);
    env.show();
    expect(away).toEqual([]);
    expect(writes).toEqual([T0]);
    expect(env.activeIntervals).toBe(0);
  });
});
