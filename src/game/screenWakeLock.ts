/**
 * Keeps the screen awake while a Run is being played (docs/design/accessibility.md):
 * the game plays itself for long stretches, so a tablet would dim and lock.
 * Paused, after Run End and on the Memory Tree the device may sleep as usual.
 * Browsers without the Screen Wake Lock API (or a page without HTTPS) keep their default.
 */
export interface ScreenWakeLock {
  /** Whether the screen should stay awake now; cheap to call often. */
  setWanted(wanted: boolean): void;
  /** Tries again if the lock is wanted but missing: the browser drops it with a hidden page and may want a gesture first. */
  retry(): void;
}

/** The part of the browser's WakeLockSentinel used here. */
export interface WakeLockHandle {
  readonly released: boolean;
  release(): Promise<void>;
}

export function createScreenWakeLock(request: () => Promise<WakeLockHandle>): ScreenWakeLock {
  let wanted = false;
  let pending = false;
  let handle: WakeLockHandle | null = null;

  const release = () => {
    const held = handle;
    handle = null;
    if (held && !held.released) held.release().catch(() => {});
  };
  const acquire = async () => {
    if (!wanted || pending || (handle && !handle.released)) return;
    pending = true;
    try {
      handle = await request();
      if (!wanted) release();
    } catch {
      // Refused (hidden page, low battery, no gesture yet): the next retry asks again.
    } finally {
      pending = false;
    }
  };

  return {
    setWanted(next) {
      if (next === wanted) return;
      wanted = next;
      if (wanted) void acquire();
      else release();
    },
    retry: () => void acquire(),
  };
}

/** The browser's wake lock, retried when the page shows again and on every tap; null where unsupported. */
export function browserScreenWakeLock(): ScreenWakeLock | null {
  if (!('wakeLock' in navigator)) return null;
  const lock = createScreenWakeLock(() => navigator.wakeLock.request('screen'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') lock.retry();
  });
  window.addEventListener('pointerup', () => lock.retry());
  return lock;
}
