// Pure helpers for the battlefield renderer (no Pixi), so they can be unit-tested.

/** Fraction of the half-canvas used by the battlefield radius; leaves a small margin. */
const FIT_MARGIN = 0.95;

/** Pixels per battlefield unit so the whole battlefield circle fits the canvas. */
export function fitScale(width: number, height: number, battlefieldRadius: number): number {
  if (width <= 0 || height <= 0 || battlefieldRadius <= 0) return 0;
  return (Math.min(width, height) / 2 / battlefieldRadius) * FIT_MARGIN;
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
