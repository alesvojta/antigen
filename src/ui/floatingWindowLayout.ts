import type { FloatingWindowPlacement } from '../save';

export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Top-left corner of a window inside its area, in CSS pixels. */
export interface WindowPosition {
  readonly left: number;
  readonly top: number;
}

/**
 * A rectangle inside the area that windows must not cover (docs/design/progressive-reveal.md,
 * Rozhodnutí M5-1): the battlefield HUD at the top, the Ability Bar and the
 * Nudge line at the bottom. Same coordinates as `WindowPosition`.
 */
export interface KeepOutZone extends WindowPosition, Size {}

/**
 * Where a window with this placement sits in an area of `area` size, clamped
 * inside the area and out of the keep-out zones. A window larger than the
 * area keeps its top left corner (and so its title bar) in view.
 */
export function windowPosition(placement: FloatingWindowPlacement, area: Size, size: Size, keepOut: readonly KeepOutZone[] = []): WindowPosition {
  const { corner, offsetX, offsetY } = placement;
  const left = corner === 'topLeft' || corner === 'bottomLeft' ? offsetX : area.width - size.width - offsetX;
  const top = corner === 'topLeft' || corner === 'topRight' ? offsetY : area.height - size.height - offsetY;
  return clampPosition({ left, top }, area, size, keepOut);
}

/**
 * Moves a position so the window lies inside the area (or starts at its top
 * left if it does not fit) and covers no keep-out zone: a window over a zone
 * in the lower half of the area moves up above it, over one in the upper half
 * down below it. Where the window does not fit between the zones, staying
 * inside the area wins.
 */
export function clampPosition(position: WindowPosition, area: Size, size: Size, keepOut: readonly KeepOutZone[] = []): WindowPosition {
  const inside = (left: number, top: number): WindowPosition => ({
    left: clamp(left, 0, Math.max(area.width - size.width, 0)),
    top: clamp(top, 0, Math.max(area.height - size.height, 0)),
  });
  let current = inside(position.left, position.top);
  // Each move clears one zone; a window pushed into the next zone (e.g. from the Ability Bar into the Nudge line) moves again.
  for (let pass = 0; pass < keepOut.length; pass++) {
    const zone = keepOut.find((candidate) => overlaps(current, size, candidate));
    if (!zone) break;
    const below = zone.top + zone.height / 2 < area.height / 2;
    current = { left: current.left, top: below ? zone.top + zone.height : zone.top - size.height };
  }
  return inside(current.left, current.top);
}

const overlaps = (position: WindowPosition, size: Size, zone: KeepOutZone) =>
  position.left < zone.left + zone.width &&
  zone.left < position.left + size.width &&
  position.top < zone.top + zone.height &&
  zone.top < position.top + size.height;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * The placement of a window at this position (e.g. where a drag ended),
 * anchored to the area corner nearest the window's centre so it keeps its
 * distance from that corner when the area resizes. It ignores the keep-out
 * zones on purpose: it stores where the user put the window, and
 * `windowPosition` moves it out of the zones present at the time, so a window
 * dropped over the Nudge line comes back down once the Nudge is gone.
 */
export function placementAt(position: WindowPosition, area: Size, size: Size): FloatingWindowPlacement {
  const { left, top } = clampPosition(position, area, size);
  const right = area.width - size.width - left;
  const bottom = area.height - size.height - top;
  const onLeft = left + size.width / 2 <= area.width / 2;
  const onTop = top + size.height / 2 <= area.height / 2;
  return {
    corner: onTop ? (onLeft ? 'topLeft' : 'topRight') : onLeft ? 'bottomLeft' : 'bottomRight',
    offsetX: Math.max(onLeft ? left : right, 0),
    offsetY: Math.max(onTop ? top : bottom, 0),
  };
}
