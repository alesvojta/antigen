import { useEffect, useRef } from 'preact/hooks';
import { holdNoticeTimer, releaseNoticeTimer, startNoticeTimer, type NoticeTimer } from './noticeTimer';

/**
 * Ends the notice `id` (calls `onEnd` with it) `durationMs` after it appears,
 * counting only while the game runs and the pointer is not over the notice:
 * spread the returned handlers on the notice. After a hold it stays at least
 * `minRemainingMs`.
 */
export function useNoticeTimer<Id>(
  id: Id | null,
  durationMs: number,
  paused: boolean,
  minRemainingMs: number,
  onEnd: (id: Id) => void,
): { onMouseEnter: () => void; onMouseLeave: () => void } {
  const state = useRef<{ timer: NoticeTimer | null; handle: ReturnType<typeof setTimeout> | null; hovered: boolean; paused: boolean }>({
    timer: null,
    handle: null,
    hovered: false,
    paused,
  });
  const latest = useRef({ id, onEnd });
  latest.current = { id, onEnd };

  const clear = () => {
    if (state.current.handle !== null) clearTimeout(state.current.handle);
    state.current.handle = null;
  };
  const schedule = () => {
    clear();
    const { timer } = state.current;
    if (!timer || timer.runningSince === null) return;
    state.current.handle = setTimeout(() => {
      state.current.handle = null;
      state.current.timer = null;
      const { id: current, onEnd: end } = latest.current;
      if (current !== null) end(current);
    }, timer.remainingMs);
  };
  const update = () => {
    const { timer, hovered, paused: isPaused } = state.current;
    if (!timer) return;
    const now = performance.now();
    state.current.timer = hovered || isPaused ? holdNoticeTimer(timer, now) : releaseNoticeTimer(timer, now, minRemainingMs);
    schedule();
  };

  useEffect(() => {
    if (id === null) return;
    state.current.timer = startNoticeTimer(durationMs, performance.now(), state.current.hovered || state.current.paused);
    schedule();
    return () => {
      clear();
      state.current.timer = null;
    };
  }, [id, durationMs]);

  useEffect(() => {
    if (state.current.paused === paused) return;
    state.current.paused = paused;
    update();
  }, [paused]);

  return {
    onMouseEnter: () => {
      state.current.hovered = true;
      update();
    },
    onMouseLeave: () => {
      state.current.hovered = false;
      update();
    },
  };
}
