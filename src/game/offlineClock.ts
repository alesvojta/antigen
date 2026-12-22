/**
 * Wall-clock side of the Offline Gain (docs/design/offline-gain.md: Čas). The
 * simulation never reads the clock (ADR 0001); this module measures how long
 * the game was away and hands the seconds to `onAway`.
 *
 * The game counts as seen while its page is visible: it writes "last seen"
 * on start, every 30 s while visible, and when the page is hidden or
 * unloaded. Away time is measured on start (from the saved last seen time)
 * and when a hidden page becomes visible again (from the last write), since
 * the browser does not simulate a Run in a hidden tab anyway.
 */

/** How often "last seen" is written while the page is visible. */
export const LAST_SEEN_HEARTBEAT_SECONDS = 30;

/** The page events the clock listens to (injectable for tests). */
export interface OfflineClockPage {
  isVisible(): boolean;
  /** Returns an unsubscribe function. */
  onVisibilityChange(listener: () => void): () => void;
  /** The page is being unloaded (or put in the back-forward cache). Returns an unsubscribe function. */
  onPageHide(listener: () => void): () => void;
}

export interface OfflineClockTimer {
  setInterval(callback: () => void, everyMs: number): number;
  clearInterval(handle: number): void;
}

export interface OfflineClockOptions {
  /** Epoch milliseconds. */
  readonly now: () => number;
  /** When the game was last seen according to the save (epoch ms), or null. */
  readonly lastSeenAt: number | null;
  /** Persists the last seen time (epoch ms). */
  readonly saveLastSeenAt: (at: number) => void;
  /** Called with the seconds the game was away; may be negative if the clock moved back. */
  readonly onAway: (awaySeconds: number) => void;
  readonly page?: OfflineClockPage;
  readonly timer?: OfflineClockTimer;
}

export interface OfflineClock {
  stop(): void;
}

export function startOfflineClock(options: OfflineClockOptions): OfflineClock {
  const { now, saveLastSeenAt, onAway, page = browserPage, timer = browserTimer } = options;
  let lastSeenAt = options.lastSeenAt;
  let heartbeat: number | null = null;

  const markSeen = () => {
    lastSeenAt = now();
    saveLastSeenAt(lastSeenAt);
  };
  const reportAway = () => {
    if (lastSeenAt !== null) onAway((now() - lastSeenAt) / 1000);
  };
  const startHeartbeat = () => {
    if (heartbeat === null) heartbeat = timer.setInterval(markSeen, LAST_SEEN_HEARTBEAT_SECONDS * 1000);
  };
  const stopHeartbeat = () => {
    if (heartbeat !== null) timer.clearInterval(heartbeat);
    heartbeat = null;
  };

  const onVisibilityChange = () => {
    if (page.isVisible()) {
      reportAway();
      markSeen();
      startHeartbeat();
    } else {
      markSeen();
      stopHeartbeat();
    }
  };

  reportAway();
  markSeen();
  if (page.isVisible()) startHeartbeat();
  const unsubscribeVisibility = page.onVisibilityChange(onVisibilityChange);
  const unsubscribePageHide = page.onPageHide(markSeen);

  return {
    stop() {
      stopHeartbeat();
      unsubscribeVisibility();
      unsubscribePageHide();
    },
  };
}

const browserPage: OfflineClockPage = {
  isVisible: () => document.visibilityState === 'visible',
  onVisibilityChange: (listener) => {
    document.addEventListener('visibilitychange', listener);
    return () => document.removeEventListener('visibilitychange', listener);
  },
  onPageHide: (listener) => {
    window.addEventListener('pagehide', listener);
    return () => window.removeEventListener('pagehide', listener);
  },
};

const browserTimer: OfflineClockTimer = {
  setInterval: (callback, everyMs) => window.setInterval(callback, everyMs),
  clearInterval: (handle) => window.clearInterval(handle),
};
