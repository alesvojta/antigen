import { describe, expect, it } from 'vitest';
import { holdNoticeTimer, releaseNoticeTimer, startNoticeTimer } from './noticeTimer';

describe('notice timer', () => {
  it('runs from the start when the game is not paused', () => {
    expect(startNoticeTimer(3000, 10_000, false)).toEqual({ remainingMs: 3000, runningSince: 10_000 });
  });

  it('waits with the whole time when the notice comes while the game is paused', () => {
    const timer = startNoticeTimer(3000, 10_000, true);
    expect(timer).toEqual({ remainingMs: 3000, runningSince: null });
    expect(releaseNoticeTimer(timer, 60_000, 1000)).toEqual({ remainingMs: 3000, runningSince: 60_000 });
  });

  it('keeps the time left when the game pauses and goes on from it after the pause', () => {
    const held = holdNoticeTimer(startNoticeTimer(3000, 10_000, false), 11_200);
    expect(held).toEqual({ remainingMs: 1800, runningSince: null });
    expect(releaseNoticeTimer(held, 50_000, 1000)).toEqual({ remainingMs: 1800, runningSince: 50_000 });
  });

  it('leaves at least the minimum after a hold, so the notice does not vanish at once', () => {
    const held = holdNoticeTimer(startNoticeTimer(3000, 10_000, false), 12_900);
    expect(releaseNoticeTimer(held, 20_000, 1000)).toEqual({ remainingMs: 1000, runningSince: 20_000 });
  });

  it('ignores a second hold or release', () => {
    const running = startNoticeTimer(3000, 10_000, false);
    expect(releaseNoticeTimer(running, 11_000, 1000)).toBe(running);
    const held = holdNoticeTimer(running, 11_000);
    expect(holdNoticeTimer(held, 12_000)).toBe(held);
  });
});
