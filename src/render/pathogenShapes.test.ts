import { describe, expect, it } from 'vitest';
import { pathogenShape, shapeBounds } from './pathogenShapes';

describe('shapeBounds', () => {
  it('spans every circle, ellipse and line including half of each stroke', () => {
    expect(
      shapeBounds([
        { kind: 'circle', x: 2, y: 0, radius: 3, stroke: { color: 0, alpha: 1, width: 2 } },
        { kind: 'ellipse', x: -1, y: 1, radiusX: 4, radiusY: 1 },
        { kind: 'line', x1: 0, y1: -6, x2: 0, y2: 0, stroke: { color: 0, alpha: 1, width: 1 } },
      ]),
    ).toEqual({ minX: -5, minY: -6.5, maxX: 6, maxY: 4 });
  });

  it('frames Candida by its faint outer halo', () => {
    expect(shapeBounds(pathogenShape('candida'))).toEqual({ minX: -15.5, minY: -12, maxX: 18.5, maxY: 12 });
  });
});
