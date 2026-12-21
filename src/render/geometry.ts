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
