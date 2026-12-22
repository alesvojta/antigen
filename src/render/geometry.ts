// Pure helpers for the battlefield renderer (no Pixi), so they can be unit-tested.

/** Hit radius of a Slot on the battlefield, in battlefield units (also where the Slot menu starts). */
export const SLOT_HIT_RADIUS = 20;

/** Fraction of the half-canvas used by the battlefield radius; leaves a small margin. */
const FIT_MARGIN = 0.95;

/** Pixels per battlefield unit so the whole battlefield circle fits the canvas. */
export function fitScale(width: number, height: number, battlefieldRadius: number): number {
  if (width <= 0 || height <= 0 || battlefieldRadius <= 0) return 0;
  return (Math.min(width, height) / 2 / battlefieldRadius) * FIT_MARGIN;
}

/**
 * Where the battlefield sits in a canvas of `width` × `height` CSS pixels:
 * the Lymph Node (origin) at the canvas centre, `scale` pixels per unit.
 * The renderer lays out its world with it; HTML overlays (the Slot menu) use
 * it through `battlefieldToScreen` to sit next to things on the battlefield.
 */
export interface BattlefieldTransform {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

export function battlefieldTransform(width: number, height: number, battlefieldRadius: number): BattlefieldTransform {
  return { x: width / 2, y: height / 2, scale: fitScale(width, height, battlefieldRadius) };
}

/** A battlefield position (units) in canvas CSS pixels from the canvas's top-left corner. */
export function battlefieldToScreen(
  transform: BattlefieldTransform,
  point: { readonly x: number; readonly y: number },
): { x: number; y: number } {
  return { x: transform.x + point.x * transform.scale, y: transform.y + point.y * transform.scale };
}

/** Cheap integer hash (stable across sessions) for per-entity visual variation. */
export function hashId(id: number): number {
  let x = id | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return (x ^ (x >>> 16)) >>> 0;
}

export const MIN_COCCI_CHAIN = 2;
export const MAX_COCCI_CHAIN = 4;

/** Streptococcus chain length (2–4 cocci), derived deterministically from the Pathogen id. */
export function cocciChainLength(id: number): number {
  return MIN_COCCI_CHAIN + (hashId(id) % (MAX_COCCI_CHAIN - MIN_COCCI_CHAIN + 1));
}

/** Stable pseudo-random value in [0, 1) for an id and a salt. */
export function idUnit(id: number, salt: number): number {
  return hashId(id * 31 + salt) / 0x100000000;
}

/** Linear interpolation between two 0xRRGGBB colours. */
export function lerpColor(from: number, to: number, amount: number): number {
  const t = Math.min(Math.max(amount, 0), 1);
  const channel = (shift: number) => {
    const a = (from >> shift) & 0xff;
    const b = (to >> shift) & 0xff;
    return Math.round(a + (b - a) * t) << shift;
  };
  return channel(16) | channel(8) | channel(0);
}

/** Strands in one NET mesh. */
const NET_STRAND_COUNT = 10;

/**
 * The strands of a NET (GLOSSARY: NET) as line segments [x1, y1, x2, y2]
 * around its centre: irregular chords that cross one another like a loose
 * fibrous mesh, all inside `radius`. Stable per NET (`seed`, e.g. its id).
 */
export function netStrands(seed: number, radius: number): [number, number, number, number][] {
  const strands: [number, number, number, number][] = [];
  for (let i = 0; i < NET_STRAND_COUNT; i++) {
    const start = ((i + idUnit(seed, 60 + i) * 0.8) / NET_STRAND_COUNT) * Math.PI * 2;
    // Long chords (more than a quarter turn apart) so most strands cross the middle and each other.
    const end = start + Math.PI * (0.55 + 0.4 * idUnit(seed, 80 + i));
    const r1 = radius * (0.8 + 0.2 * idUnit(seed, 100 + i));
    const r2 = radius * (0.8 + 0.2 * idUnit(seed, 120 + i));
    strands.push([Math.cos(start) * r1, Math.sin(start) * r1, Math.cos(end) * r2, Math.sin(end) * r2]);
  }
  return strands;
}

/** A NET fades in over this long when laid… */
const NET_FADE_IN_SECONDS = 0.15;
/** …and fades out over its last this many seconds. */
const NET_FADE_OUT_SECONDS = 1;

/** Opacity of a NET (0–1): a quick fade-in when laid, a fade-out over its last second. */
export function netOpacity(net: { readonly secondsLeft: number; readonly durationSeconds: number }): number {
  const fadeIn = (net.durationSeconds - net.secondsLeft) / NET_FADE_IN_SECONDS;
  const fadeOut = net.secondsLeft / NET_FADE_OUT_SECONDS;
  return Math.max(0, Math.min(1, fadeIn, fadeOut));
}

/**
 * Start and end angles (radians) of the dashes of a dashed circle: dashes of
 * about `dashLength` px with `gapLength` px gaps, rounded to a whole number of
 * periods so the pattern closes up evenly. PixiJS draws no dashed strokes.
 */
export function dashedCircleArcs(radius: number, dashLength: number, gapLength: number): [number, number][] {
  const period = dashLength + gapLength;
  const count = Math.max(1, Math.round((2 * Math.PI * radius) / period));
  const step = (2 * Math.PI) / count;
  const dash = step * (dashLength / period);
  return Array.from({ length: count }, (_, index): [number, number] => [index * step, index * step + dash]);
}
