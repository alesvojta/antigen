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
 * Where a window with this placement sits in an area of `area` size, clamped
 * inside the area. A window larger than the area keeps its top left corner
 * (and so its title bar) in view.
 */
export function windowPosition(placement: FloatingWindowPlacement, area: Size, size: Size): WindowPosition {
  const { corner, offsetX, offsetY } = placement;
  const left = corner === 'topLeft' || corner === 'bottomLeft' ? offsetX : area.width - size.width - offsetX;
  const top = corner === 'topLeft' || corner === 'topRight' ? offsetY : area.height - size.height - offsetY;
  return clampPosition({ left, top }, area, size);
}

/** Moves a position so the window lies inside the area (or starts at its top left if it does not fit). */
export function clampPosition(position: WindowPosition, area: Size, size: Size): WindowPosition {
  return {
    left: clamp(position.left, 0, Math.max(area.width - size.width, 0)),
    top: clamp(position.top, 0, Math.max(area.height - size.height, 0)),
  };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * The placement of a window at this position (e.g. where a drag ended),
 * anchored to the area corner nearest the window's centre so it keeps its
 * distance from that corner when the area resizes.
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
