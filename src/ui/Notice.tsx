import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/** How long a notice stays on screen. */
export const NOTICE_DURATION_MS = 3000;
/** After hovering, a notice stays at least this long, so it does not vanish the moment the pointer leaves. */
const NOTICE_MIN_REMAINING_MS = 1000;

/**
 * A short message to show above the battlefield (Mutation now; later Boss
 * Wave, unlocks…): a title and an optional smaller detail (text or markup,
 * e.g. Damage Type icons with hover names). `id` identifies the event: a new
 * `id` shows the notice again, even with the same text, and the content may
 * be re-translated while it is shown.
 */
export interface NoticeContent {
  readonly id: unknown;
  readonly title: string;
  readonly detail?: ComponentChildren;
}

/**
 * Shows the latest notice for `durationMs` after its `id` changes. The time
 * stops while the pointer is over the notice, so its hover hints can be read.
 */
export function Notice({ notice, durationMs = NOTICE_DURATION_MS }: { notice: NoticeContent | null; durationMs?: number }) {
  const [shownId, setShownId] = useState<unknown>(null);
  const id = notice?.id ?? null;
  const timer = useRef<{ handle: ReturnType<typeof setTimeout> | null; endsAt: number; remaining: number }>({
    handle: null,
    endsAt: 0,
    remaining: 0,
  });

  const stop = () => {
    if (timer.current.handle !== null) clearTimeout(timer.current.handle);
    timer.current.handle = null;
  };
  const start = (shown: unknown, ms: number) => {
    stop();
    timer.current.endsAt = Date.now() + ms;
    timer.current.handle = setTimeout(() => {
      timer.current.handle = null;
      setShownId((current: unknown) => (current === shown ? null : current));
    }, ms);
  };

  useEffect(() => {
    if (id === null) return;
    setShownId(id);
    start(id, durationMs);
    return stop;
  }, [id, durationMs]);

  const pause = () => {
    if (timer.current.handle === null) return;
    stop();
    timer.current.remaining = Math.max(timer.current.endsAt - Date.now(), 0);
  };
  const resume = () => {
    if (timer.current.handle !== null || shownId === null) return;
    start(shownId, Math.max(timer.current.remaining, NOTICE_MIN_REMAINING_MS));
  };

  const visible = notice !== null && shownId === notice.id;
  return (
    <div class="notice-area" role="status" aria-live="polite">
      {visible && (
        <div class="notice" onMouseEnter={pause} onMouseLeave={resume}>
          <div class="notice-title">{notice.title}</div>
          {notice.detail && <div class="notice-detail">{notice.detail}</div>}
        </div>
      )}
    </div>
  );
}
