// How strongly the battlefield shows an Ability's effect (docs/design/abilities.md).
// Visual only: reads the effect time left from the Run, owns no logic.

/** The effect fades in over its first this many game seconds… */
export const ABILITY_EFFECT_FADE_IN_SECONDS = 0.4;
/** …and out over its last this many. */
export const ABILITY_EFFECT_FADE_OUT_SECONDS = 1;
/** Inflammation's glow pulses at this rate (radians per real second). */
const INFLAMMATION_PULSE_SPEED = 4;
/** The pulse never drops below this share of the intensity. */
const INFLAMMATION_PULSE_FLOOR = 0.55;

/**
 * 0–1 strength of an Ability's effect on screen, from its game seconds left
 * of `durationSeconds`: eased in after the cast and out before it ends; 0
 * without the effect (and at the very moment of casting, e.g. while paused).
 */
export function abilityEffectIntensity(secondsLeft: number, durationSeconds: number): number {
  if (secondsLeft <= 0 || durationSeconds <= 0) return 0;
  const elapsed = durationSeconds - secondsLeft;
  const linear = Math.min(elapsed / ABILITY_EFFECT_FADE_IN_SECONDS, secondsLeft / ABILITY_EFFECT_FADE_OUT_SECONDS, 1);
  const clamped = Math.max(linear, 0);
  return clamped * clamped * (3 - 2 * clamped);
}

/** Inflammation's glow at real `time`: a slow pulse between a floor and the full `intensity`. */
export function inflammationGlow(intensity: number, time: number): number {
  const pulse = 0.5 + 0.5 * Math.sin(time * INFLAMMATION_PULSE_SPEED);
  return intensity * (INFLAMMATION_PULSE_FLOOR + (1 - INFLAMMATION_PULSE_FLOOR) * pulse);
}
