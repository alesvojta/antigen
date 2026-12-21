import { describe, expect, it } from 'vitest';
import { placementAt, windowPosition } from './floatingWindowLayout';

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
