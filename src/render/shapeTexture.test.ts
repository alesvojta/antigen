import { describe, expect, it } from 'vitest';
import { shapeTextureFrame, shapeTextureResolution } from './shapeTexture';

describe('shapeTextureFrame', () => {
  it('pads the bounds and snaps them outward to whole units', () => {
    expect(shapeTextureFrame({ minX: -15.5, minY: -12, maxX: 18.5, maxY: 12 }, 2)).toMatchObject({
      x: -18,
      y: -14,
      width: 39,
      height: 28,
    });
  });

  it('anchors the texture so the shape origin stays at the sprite position', () => {
    const frame = shapeTextureFrame({ minX: -10, minY: -5, maxX: 30, maxY: 5 }, 0);
    expect(frame.anchorX).toBeCloseTo(0.25, 10);
    expect(frame.anchorY).toBeCloseTo(0.5, 10);
  });
});

describe('shapeTextureResolution', () => {
  it('bakes at least twice the device pixel ratio', () => {
    expect(shapeTextureResolution(2, 0.5)).toBe(4);
    expect(shapeTextureResolution(1, 1)).toBe(2);
  });

  it('keeps two texels per device pixel when the battlefield is zoomed in', () => {
    // 2 × 3.2 device pixels per unit → 6.4 → 7 (whole steps, so small resizes do not re-bake).
    expect(shapeTextureResolution(1, 3.2)).toBe(7);
    expect(shapeTextureResolution(2, 1.425)).toBe(6);
  });
});
