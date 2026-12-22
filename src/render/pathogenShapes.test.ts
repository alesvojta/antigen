import { describe, expect, it } from 'vitest';
import { pathogenShape, schistosomaShape, shapeBounds } from './pathogenShapes';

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

describe('Schistosoma shape', () => {
  const width = (shape: ReturnType<typeof pathogenShape>) => {
    const { minX, maxX } = shapeBounds(shape);
    return maxX - minX;
  };

  it('is a long body, about 2.5× as long as Candida, lying along the x axis', () => {
    const shape = pathogenShape('schistosoma');
    const ratio = width(shape) / width(pathogenShape('candida'));
    expect(ratio).toBeGreaterThan(2.2);
    expect(ratio).toBeLessThan(2.8);
    const { minY, maxY } = shapeBounds(shape);
    expect(maxY - minY).toBeLessThan(width(shape) / 2);
  });

  it('bends into an S: the front half bulges to one side, the back half to the other', () => {
    const body = pathogenShape('schistosoma').find((primitive) => primitive.kind === 'polygon');
    expect(body).toBeDefined();
    const points = body!.kind === 'polygon' ? body!.points : [];
    const meanY = (side: (x: number) => boolean) => {
      const ys = points.filter((_, i) => i % 2 === 1 && side(points[i - 1]!));
      return ys.reduce((sum, y) => sum + y, 0) / ys.length;
    };
    expect(Math.sign(meanY((x) => x > 5))).toBe(-Math.sign(meanY((x) => x < -5)));
  });

  it('has two suckers (oral and ventral) on its front part', () => {
    const suckers = pathogenShape('schistosoma').filter((primitive) => primitive.kind === 'circle' && primitive.stroke);
    expect(suckers).toHaveLength(2);
    const { maxX } = shapeBounds(pathogenShape('schistosoma'));
    for (const sucker of suckers) expect(sucker.kind === 'circle' ? sucker.x : -Infinity).toBeGreaterThan(maxX * 0.3);
  });

  it('undulates: another phase moves the body', () => {
    expect(schistosomaShape(1)).not.toEqual(schistosomaShape(0));
  });

  it('adds a pale surface layer while regenerating, fainter at a lower pulse', () => {
    const layers = (pulse: number) => schistosomaShape(0, pulse).length;
    expect(layers(0.5)).toBe(layers(0) + 1);
    // The surface layer is drawn last, over the whole body.
    const surface = (pulse: number) => {
      const last = schistosomaShape(0, pulse).at(-1)!;
      return last.kind === 'polygon' ? last.fill!.alpha : null;
    };
    expect(surface(1)).toBeGreaterThan(surface(0.2)!);
  });
});

describe('shapeBounds of a polygon', () => {
  it('spans its points', () => {
    expect(shapeBounds([{ kind: 'polygon', points: [0, 0, 4, -2, 1, 3] }])).toEqual({ minX: 0, minY: -2, maxX: 4, maxY: 3 });
  });
});
