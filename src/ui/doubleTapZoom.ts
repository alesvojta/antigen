/** Two taps closer together than this can be a double tap; Safari's own limit is shorter. */
const DOUBLE_TAP_MS = 500;
/** A finger that moved further than this scrolled or dragged; it did not tap. */
const TAP_MOVE_PX = 10;

/** Decides which taps would complete a double tap. Times are in ms, positions in CSS pixels. */
export class DoubleTapDetector {
  private start: { x: number; y: number } | null = null;
  private lastTapAt = Number.NEGATIVE_INFINITY;

  touchStart(touchCount: number, x: number, y: number): void {
    // Two fingers pinch or scroll: never a tap, until all fingers lift and a new touch starts.
    this.start = touchCount === 1 ? { x, y } : null;
  }

  /** True when this finger lift is a tap that follows another one quickly. */
  touchEnd(x: number, y: number, now: number): boolean {
    const { start } = this;
    this.start = null;
    if (!start || Math.hypot(x - start.x, y - start.y) > TAP_MOVE_PX) {
      this.lastTapAt = Number.NEGATIVE_INFINITY;
      return false;
    }
    const isDoubleTap = now - this.lastTapAt < DOUBLE_TAP_MS;
    this.lastTapAt = now;
    return isDoubleTap;
  }
}

/**
 * Safari on the iPad zooms on a double tap even with `touch-action:
 * manipulation`. Cancelling the second tap's touchend stops it, but also the
 * tap's click, so the click is sent by hand and fast tapping of a button still
 * counts every tap. Pixi listens to pointer events, which stay untouched.
 */
export function preventDoubleTapZoom(target: Window = window): void {
  const detector = new DoubleTapDetector();
  target.addEventListener('touchstart', (event) => {
    const touch = event.touches[0];
    if (touch) detector.touchStart(event.touches.length, touch.clientX, touch.clientY);
  }, { capture: true, passive: true });
  target.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0];
    if (!touch || !detector.touchEnd(touch.clientX, touch.clientY, event.timeStamp)) return;
    // Form fields need the browser's own tap (focus, caret, picker).
    if (!event.cancelable || !(event.target instanceof Element) || event.target.closest('input, select, textarea')) return;
    event.preventDefault();
    // A hand-sent click on a label inside a disabled button would still reach the button's handler.
    if (event.target.closest('button:disabled')) return;
    event.target.dispatchEvent(new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: target,
      // A pointer's click; 0 would mean the keyboard.
      detail: 1,
      clientX: touch.clientX,
      clientY: touch.clientY,
    }));
  }, { capture: true, passive: false });
}
