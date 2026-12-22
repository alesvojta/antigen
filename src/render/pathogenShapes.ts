// Pathogen silhouettes as plain drawing data, shared by the battlefield (PixiJS
// GraphicsContext) and the Pathogen legend icons (SVG), so both always show the
// same shape and colours. Visual only, no PixiJS or DOM here.
import type { PathogenTypeId } from '../data/config';
import { MAX_COCCI_CHAIN, MIN_COCCI_CHAIN } from './geometry';
import { palette } from './palette';

export interface ShapeFill {
  readonly color: number;
  readonly alpha: number;
}

export interface ShapeStroke extends ShapeFill {
  readonly width: number;
}

/** One drawing step, in drawing order: a path, then its fill and/or stroke. */
export type ShapePrimitive =
  | { readonly kind: 'circle'; readonly x: number; readonly y: number; readonly radius: number; readonly fill?: ShapeFill; readonly stroke?: ShapeStroke }
  | {
      readonly kind: 'ellipse';
      readonly x: number;
      readonly y: number;
      readonly radiusX: number;
      readonly radiusY: number;
      readonly fill?: ShapeFill;
      readonly stroke?: ShapeStroke;
    }
  | { readonly kind: 'line'; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly stroke: ShapeStroke }
  /** A closed outline through `points` (flat x, y pairs). */
  | { readonly kind: 'polygon'; readonly points: readonly number[]; readonly fill?: ShapeFill; readonly stroke?: ShapeStroke };

export type PathogenShape = readonly ShapePrimitive[];

/** Chain length of the Streptococcus drawn where a Pathogen id does not pick one (legend icons). */
export const ICON_COCCI_CHAIN = 3;

/**
 * The silhouette of a Pathogen Type, centred on the origin, in battlefield
 * units. Each Pathogen Type has its own shape, not just its own colour.
 * Streptococcus is a chain of `cocciChain` cocci.
 */
export function pathogenShape(pathogenTypeId: PathogenTypeId, cocciChain = ICON_COCCI_CHAIN): PathogenShape {
  switch (pathogenTypeId) {
    case 'streptococcus':
      return cocciShape(cocciChain);
    case 'influenza':
      return influenzaShape();
    case 'candida':
      return candidaShape();
    case 'candidaSpore':
      return candidaSporeShape();
    case 'schistosoma':
      return schistosomaShape(0);
  }
}

/** All Streptococcus chain lengths the battlefield draws. */
export const cocciChainLengths: readonly number[] = Array.from(
  { length: MAX_COCCI_CHAIN - MIN_COCCI_CHAIN + 1 },
  (_, i) => MIN_COCCI_CHAIN + i,
);

/** Axis-aligned bounds of a shape, including half of each stroke's width. */
export function shapeBounds(shape: PathogenShape): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const include = (x: number, y: number, extentX: number, extentY: number) => {
    minX = Math.min(minX, x - extentX);
    maxX = Math.max(maxX, x + extentX);
    minY = Math.min(minY, y - extentY);
    maxY = Math.max(maxY, y + extentY);
  };
  for (const primitive of shape) {
    const halfStroke = (primitive.stroke?.width ?? 0) / 2;
    switch (primitive.kind) {
      case 'circle':
        include(primitive.x, primitive.y, primitive.radius + halfStroke, primitive.radius + halfStroke);
        break;
      case 'ellipse':
        include(primitive.x, primitive.y, primitive.radiusX + halfStroke, primitive.radiusY + halfStroke);
        break;
      case 'line':
        include(primitive.x1, primitive.y1, halfStroke, halfStroke);
        include(primitive.x2, primitive.y2, halfStroke, halfStroke);
        break;
      case 'polygon':
        for (let i = 0; i + 1 < primitive.points.length; i += 2) include(primitive.points[i]!, primitive.points[i + 1]!, halfStroke, halfStroke);
        break;
    }
  }
  return { minX, minY, maxX, maxY };
}

/** Influenza: a small sphere with a fringe of knobbed radial spikes, ~6 units radius overall. */
function influenzaShape(): PathogenShape {
  const coreRadius = 3.8;
  const spikeLength = 2.4;
  const spikes = 12;
  const shape: ShapePrimitive[] = [
    { kind: 'circle', x: 0, y: 0, radius: coreRadius + spikeLength + 1, fill: { color: palette.influenza, alpha: 0.1 } },
  ];
  for (let i = 0; i < spikes; i++) {
    const angle = (i / spikes) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const tip = coreRadius + spikeLength;
    shape.push(
      {
        kind: 'line',
        x1: cos * coreRadius,
        y1: sin * coreRadius,
        x2: cos * tip,
        y2: sin * tip,
        stroke: { color: palette.influenzaSpike, alpha: 0.85, width: 0.8 },
      },
      { kind: 'circle', x: cos * tip, y: sin * tip, radius: 0.7, fill: { color: palette.influenzaSpike, alpha: 0.9 } },
    );
  }
  shape.push(
    {
      kind: 'circle',
      x: 0,
      y: 0,
      radius: coreRadius,
      fill: { color: palette.influenza, alpha: 0.6 },
      stroke: { color: palette.influenzaSpike, alpha: 0.9, width: 1 },
    },
    { kind: 'circle', x: -coreRadius * 0.3, y: -coreRadius * 0.3, radius: coreRadius * 0.35, fill: { color: 0xffffff, alpha: 0.25 } },
  );
  return shape;
}

/** Candida: a large oval yeast cell with a smaller bud on one end, ~16 units radius overall. */
function candidaShape(): PathogenShape {
  return [
    { kind: 'ellipse', x: 1.5, y: 0, radiusX: 17, radiusY: 12, fill: { color: palette.candida, alpha: 0.1 } },
    // The bud first, so the mother cell's membrane overlaps the neck between them.
    {
      kind: 'ellipse',
      x: 10.5,
      y: -2,
      radiusX: 5.5,
      radiusY: 4.2,
      fill: { color: palette.candida, alpha: 0.5 },
      stroke: { color: palette.candidaMembrane, alpha: 0.85, width: 1 },
    },
    {
      kind: 'ellipse',
      x: -2.5,
      y: 0.5,
      radiusX: 11,
      radiusY: 8.5,
      fill: { color: palette.candida, alpha: 0.5 },
      stroke: { color: palette.candidaMembrane, alpha: 0.9, width: 1.2 },
    },
    { kind: 'circle', x: -3.5, y: 1.5, radius: 3, fill: { color: palette.candidaNucleus, alpha: 0.45 } },
    { kind: 'ellipse', x: -6, y: -3.5, radiusX: 3, radiusY: 1.6, fill: { color: 0xffffff, alpha: 0.22 } },
  ];
}

/** Candida Spore: a small plain oval, ~5 units radius. */
function candidaSporeShape(): PathogenShape {
  return [
    { kind: 'ellipse', x: 0, y: 0, radiusX: 6.5, radiusY: 5, fill: { color: palette.candida, alpha: 0.12 } },
    {
      kind: 'ellipse',
      x: 0,
      y: 0,
      radiusX: 5,
      radiusY: 3.4,
      fill: { color: palette.candida, alpha: 0.6 },
      stroke: { color: palette.candidaMembrane, alpha: 0.9, width: 1 },
    },
    { kind: 'circle', x: -1.4, y: -1, radius: 1, fill: { color: 0xffffff, alpha: 0.25 } },
  ];
}

/** Streptococcus: a short chain of cocci (spheres) along the local x axis, ~10 units radius overall. */
function cocciShape(length: number): PathogenShape {
  const beadRadius = 4.6;
  const spacing = beadRadius * 1.75;
  const start = (-(length - 1) * spacing) / 2;
  const beads = Array.from({ length }, (_, bead) => start + bead * spacing);
  // Faint halo (capsule) around the chain, then the beads, then highlights.
  return [
    ...beads.map((x): ShapePrimitive => ({ kind: 'circle', x, y: 0, radius: beadRadius * 1.45, fill: { color: palette.streptococcus, alpha: 0.12 } })),
    ...beads.map(
      (x): ShapePrimitive => ({
        kind: 'circle',
        x,
        y: 0,
        radius: beadRadius,
        fill: { color: palette.streptococcus, alpha: 0.55 },
        stroke: { color: palette.streptococcusMembrane, alpha: 0.85, width: 1 },
      }),
    ),
    ...beads.map(
      (x): ShapePrimitive => ({
        kind: 'circle',
        x: x - beadRadius * 0.3,
        y: -beadRadius * 0.3,
        radius: beadRadius * 0.35,
        fill: { color: 0xffffff, alpha: 0.25 },
      }),
    ),
  ];
}

/** Schistosoma: half the length of its body along the local x axis (the head at +x). */
const SCHISTOSOMA_HALF_LENGTH = 40;
/** Sideways bend of the S. */
const SCHISTOSOMA_BEND = 9;
/** Half the width of the body at its widest. */
const SCHISTOSOMA_HALF_WIDTH = 6.5;
const SCHISTOSOMA_SAMPLES = 28;
const SCHISTOSOMA_STRIATIONS = 15;

/**
 * Schistosoma (the boss): a long translucent S-shaped larva, about 2.5× as
 * long as Candida, head at +x. Near the head sit the oral and the ventral
 * sucker; fine transverse ridges cross the body. `phase` (radians) sends a
 * small ripple along it, so the battlefield can make it undulate slowly.
 * `pulse` (0–1) lays a pale surface layer over the body, the renewing tegument
 * while it regenerates; 0 draws none.
 */
export function schistosomaShape(phase: number, pulse = 0): PathogenShape {
  const spine = Array.from({ length: SCHISTOSOMA_SAMPLES + 1 }, (_, i) => {
    // t: 0 at the tail, 1 at the head; s: −1 … 1 along the body.
    const t = i / SCHISTOSOMA_SAMPLES;
    const s = t * 2 - 1;
    const y = (x: number) => {
      const u = x / SCHISTOSOMA_HALF_LENGTH;
      return SCHISTOSOMA_BEND * (1 + 0.12 * Math.sin(phase)) * Math.sin(Math.PI * u) + 1.3 * Math.sin(2 * Math.PI * u - phase);
    };
    const x = s * SCHISTOSOMA_HALF_LENGTH;
    const slope = (y(x + 0.01) - y(x - 0.01)) / 0.02;
    const length = Math.hypot(1, slope);
    // Tapering to a thin tail, a little blunter at the head.
    const halfWidth = SCHISTOSOMA_HALF_WIDTH * Math.max(0.15, Math.sin(Math.PI * (0.03 + 0.9 * t)) ** 0.6);
    return { t, x, y: y(x), nx: -slope / length, ny: 1 / length, halfWidth };
  });
  const outline = (scale: number, extra: number): number[] => {
    const left = spine.flatMap((p) => [p.x + p.nx * (p.halfWidth * scale + extra), p.y + p.ny * (p.halfWidth * scale + extra)]);
    const right = [...spine]
      .reverse()
      .flatMap((p) => [p.x - p.nx * (p.halfWidth * scale + extra), p.y - p.ny * (p.halfWidth * scale + extra)]);
    return [...left, ...right];
  };
  const at = (t: number) => spine[Math.round(t * SCHISTOSOMA_SAMPLES)]!;
  const body = outline(1, 0);

  const shape: ShapePrimitive[] = [
    { kind: 'polygon', points: outline(1.5, 2), fill: { color: palette.schistosoma, alpha: 0.1 } },
    {
      kind: 'polygon',
      points: body,
      fill: { color: palette.schistosoma, alpha: 0.42 },
      stroke: { color: palette.schistosomaMembrane, alpha: 0.85, width: 1.2 },
    },
  ];
  // Fine transverse ridges of the tegument, between the tail tip and the ventral sucker.
  for (let i = 0; i < SCHISTOSOMA_STRIATIONS; i++) {
    const p = at(0.08 + (i / (SCHISTOSOMA_STRIATIONS - 1)) * 0.64);
    const reach = p.halfWidth * 0.8;
    shape.push({
      kind: 'line',
      x1: p.x + p.nx * reach,
      y1: p.y + p.ny * reach,
      x2: p.x - p.nx * reach,
      y2: p.y - p.ny * reach,
      stroke: { color: palette.schistosomaMembrane, alpha: 0.32, width: 0.6 },
    });
  }
  const ventral = at(0.79);
  const oral = at(0.96);
  shape.push(
    {
      kind: 'circle',
      x: ventral.x,
      y: ventral.y,
      radius: 3.4,
      fill: { color: palette.schistosomaSucker, alpha: 0.45 },
      stroke: { color: palette.schistosomaMembrane, alpha: 0.9, width: 1 },
    },
    {
      kind: 'circle',
      x: oral.x,
      y: oral.y,
      radius: 2.5,
      fill: { color: palette.schistosomaSucker, alpha: 0.5 },
      stroke: { color: palette.schistosomaMembrane, alpha: 0.9, width: 1 },
    },
    { kind: 'ellipse', x: at(0.45).x, y: at(0.45).y - 2, radiusX: 6, radiusY: 1.4, fill: { color: 0xffffff, alpha: 0.16 } },
  );
  if (pulse > 0) shape.push({ kind: 'polygon', points: body, fill: { color: palette.schistosomaSurface, alpha: 0.08 + 0.22 * pulse } });
  return shape;
}
