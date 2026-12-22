/**
 * Real time (ms) after the Differentiation choice appears before its buttons
 * accept clicks, so a player rapidly clicking Level up does not differentiate
 * by accident when the choice opens under the cursor (docs/design/differentiation.md, "Ochrana
 * proti nechtěné volbě"). A UI concern, so not in src/data.
 */
export const DIFFERENTIATION_ARMING_MS = 600;

/** Whether choice buttons shown at `shownAtMs` accept clicks at `nowMs` (both real time). */
export function differentiationArmed(shownAtMs: number, nowMs: number): boolean {
  return nowMs - shownAtMs >= DIFFERENTIATION_ARMING_MS;
}
