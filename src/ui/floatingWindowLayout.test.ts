import { describe, expect, it } from 'vitest';
import { clampPosition, placementAt, windowPosition } from './floatingWindowLayout';

const area = { width: 800, height: 600 };
const size = { width: 200, height: 150 };

describe('windowPosition', () => {
  it('places a window its offsets away from its anchor corner', () => {
    expect(windowPosition({ corner: 'bottomLeft', offsetX: 12, offsetY: 12 }, area, size)).toEqual({ left: 12, top: 438 });
    expect(windowPosition({ corner: 'topRight', offsetX: 20, offsetY: 30 }, area, size)).toEqual({ left: 580, top: 30 });
  });

  it('keeps the window inside the area when the area shrinks below the stored offsets', () => {
    const small = { width: 300, height: 200 };
    expect(windowPosition({ corner: 'topLeft', offsetX: 500, offsetY: 400 }, small, size)).toEqual({ left: 100, top: 50 });
    expect(windowPosition({ corner: 'bottomRight', offsetX: 500, offsetY: 400 }, small, size)).toEqual({ left: 0, top: 0 });
  });

  it('pins a window larger than its area to the top left, so its title bar stays reachable', () => {
    expect(windowPosition({ corner: 'bottomRight', offsetX: 0, offsetY: 0 }, { width: 100, height: 100 }, size)).toEqual({ left: 0, top: 0 });
  });
});

describe('placementAt', () => {
  it('anchors a dropped window to the corner nearest its centre, measuring the offsets from that corner', () => {
    expect(placementAt({ left: 40, top: 30 }, area, size)).toEqual({ corner: 'topLeft', offsetX: 40, offsetY: 30 });
    expect(placementAt({ left: 550, top: 400 }, area, size)).toEqual({ corner: 'bottomRight', offsetX: 50, offsetY: 50 });
    expect(placementAt({ left: 10, top: 420 }, area, size)).toEqual({ corner: 'bottomLeft', offsetX: 10, offsetY: 30 });
  });

  it('keeps a window dropped near the bottom right corner at that distance from it after the area grows', () => {
    const placement = placementAt({ left: 550, top: 400 }, area, size);
    expect(windowPosition(placement, { width: 1000, height: 700 }, size)).toEqual({ left: 750, top: 500 });
  });

  it('clamps a position dragged past the edges before anchoring it', () => {
    expect(placementAt({ left: -80, top: 900 }, area, size)).toEqual({ corner: 'bottomLeft', offsetX: 0, offsetY: 0 });
  });
});

describe('keep-out zones', () => {
  // A narrow portrait battlefield: the Ability Bar bottom right, the Nudge line above it, the HUD top centre.
  const narrow = { width: 420, height: 520 };
  const damageWindow = { width: 304, height: 180 };
  const abilityBar = { left: 180, top: 448, width: 228, height: 60 };
  const nudgeLine = { left: 40, top: 405, width: 340, height: 34 };
  const hud = { left: 150, top: 8, width: 120, height: 30 };

  it('lifts a bottom window above the Ability Bar it would overlap', () => {
    expect(windowPosition({ corner: 'bottomLeft', offsetX: 12, offsetY: 12 }, narrow, damageWindow, [abilityBar])).toEqual({ left: 12, top: 268 });
  });

  it('lifts it above the Nudge line too when that sits right above the Ability Bar', () => {
    expect(windowPosition({ corner: 'bottomLeft', offsetX: 12, offsetY: 12 }, narrow, damageWindow, [abilityBar, nudgeLine])).toEqual({ left: 12, top: 225 });
  });

  it('leaves a window where it is when the zones are beside it', () => {
    const wide = { width: 1100, height: 800 };
    const centredBar = { left: 435, top: 728, width: 230, height: 60 };
    expect(windowPosition({ corner: 'bottomLeft', offsetX: 12, offsetY: 12 }, wide, damageWindow, [centredBar])).toEqual({ left: 12, top: 608 });
  });

  it('pushes a top window below the HUD it would overlap', () => {
    const legend = { width: 248, height: 120 };
    expect(windowPosition({ corner: 'topLeft', offsetX: 12, offsetY: 12 }, narrow, legend, [hud])).toEqual({ left: 12, top: 38 });
  });

  it('keeps a dragged window out of the zones, so it cannot be dropped under the Ability Bar', () => {
    expect(clampPosition({ left: 20, top: 400 }, narrow, damageWindow, [abilityBar])).toEqual({ left: 20, top: 268 });
  });

  it('stores where a window was dropped over a zone, so it comes back down once the zone is gone', () => {
    const placement = placementAt({ left: 20, top: 300 }, narrow, damageWindow);
    expect(placement).toEqual({ corner: 'bottomLeft', offsetX: 20, offsetY: 40 });
    expect(windowPosition(placement, narrow, damageWindow, [abilityBar, nudgeLine])).toEqual({ left: 20, top: 225 });
    expect(windowPosition(placement, narrow, damageWindow, [abilityBar])).toEqual({ left: 20, top: 268 });
    expect(windowPosition(placement, narrow, damageWindow, [])).toEqual({ left: 20, top: 300 });
  });

  it('keeps the title bar in view when the window does not fit between the zones', () => {
    const tall = { width: 304, height: 500 };
    expect(windowPosition({ corner: 'bottomLeft', offsetX: 0, offsetY: 0 }, narrow, tall, [hud, abilityBar]).top).toBeGreaterThanOrEqual(0);
  });
});
