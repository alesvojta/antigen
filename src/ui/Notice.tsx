import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { useNoticeTimer } from './useNoticeTimer';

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
 * stops while the game is paused (also under the open Immunopedia) and while
 * the pointer is over the notice, so its hover hints can be read.
 */
export function Notice({
  notice,
  durationMs = NOTICE_DURATION_MS,
  paused = false,
}: {
  notice: NoticeContent | null;
  durationMs?: number;
  paused?: boolean;
}) {
  const [shownId, setShownId] = useState<unknown>(null);
  const id = notice?.id ?? null;
  useEffect(() => {
    if (id !== null) setShownId(id);
  }, [id]);
  const hold = useNoticeTimer(id, durationMs, paused, NOTICE_MIN_REMAINING_MS, (ended) =>
    setShownId((current: unknown) => (current === ended ? null : current)),
  );

  const visible = notice !== null && shownId === notice.id;
  return (
    <div class="notice-area" role="status" aria-live="polite">
      {visible && (
        <div class="notice" {...hold}>
          <div class="notice-title">{notice.title}</div>
          {notice.detail && <div class="notice-detail">{notice.detail}</div>}
        </div>
      )}
    </div>
  );
}
