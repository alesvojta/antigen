import { describe, expect, it } from 'vitest';
import { DoubleTapDetector } from './doubleTapZoom';

function tap(detector: DoubleTapDetector, at: number, x = 100, y = 100): boolean {
  detector.touchStart(1, x, y);
  return detector.touchEnd(x, y, at);
}

describe('DoubleTapDetector', () => {
  it('lets a single tap through and catches every quick tap after it', () => {
    const detector = new DoubleTapDetector();
    expect([tap(detector, 0), tap(detector, 200), tap(detector, 400)]).toEqual([false, true, true]);
  });

  it('lets slow taps through', () => {
    const detector = new DoubleTapDetector();
    expect([tap(detector, 0), tap(detector, 600)]).toEqual([false, false]);
  });

  it('ignores a scroll, also as the first half of a double tap', () => {
    const detector = new DoubleTapDetector();
    tap(detector, 0);
    detector.touchStart(1, 100, 100);
    expect(detector.touchEnd(100, 160, 200)).toBe(false);
    expect(tap(detector, 300)).toBe(false);
  });

  it('leaves a two-finger pinch alone', () => {
    const detector = new DoubleTapDetector();
    tap(detector, 0);
    detector.touchStart(1, 100, 100);
    detector.touchStart(2, 100, 100);
    expect(detector.touchEnd(100, 100, 100)).toBe(false);
    expect(detector.touchEnd(100, 100, 120)).toBe(false);
  });
});
