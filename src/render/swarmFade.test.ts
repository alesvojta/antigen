import { describe, expect, it } from 'vitest';
import { createSwarmFade, SWARM_FADE_MIN_ALPHA, SWARM_FADE_OUTER, SWARM_FADE_SECONDS } from './swarmFade';

const slots = [
  { index: 0, x: 90, y: 0 },
  { index: 1, x: -90, y: 0 },
];
const none = new Set<number>();

describe('swarm fade', () => {
  it('leaves the swarm alone while no Slot is focused', () => {
    const fade = createSwarmFade();
    fade.update(slots, none, 1);
    expect(fade.alphaAt(90, 0, 10)).toBe(1);
  });

  it('fades Pathogens over the focused Slot, less with distance, and none beyond its reach or at other Slots', () => {
    const fade = createSwarmFade();
    fade.update(slots, new Set([0]), 1);
    expect(fade.alphaAt(90, 0, 10)).toBeCloseTo(SWARM_FADE_MIN_ALPHA);
    const near = fade.alphaAt(90 + 40, 0, 10);
    const farther = fade.alphaAt(90 + 55, 0, 10);
    expect(near).toBeGreaterThan(SWARM_FADE_MIN_ALPHA);
    expect(farther).toBeGreaterThan(near);
    expect(fade.alphaAt(90 + SWARM_FADE_OUTER + 10, 0, 10)).toBe(1);
    expect(fade.alphaAt(-90, 0, 10)).toBe(1);
  });

  it('measures from the rim, so a large Pathogen fades from farther away', () => {
    const fade = createSwarmFade();
    fade.update(slots, new Set([0]), 1);
    expect(fade.alphaAt(90 + 60, 0, 26)).toBeLessThan(fade.alphaAt(90 + 60, 0, 6));
  });

  it('comes and goes gradually', () => {
    const fade = createSwarmFade();
    fade.update(slots, new Set([0]), SWARM_FADE_SECONDS / 2);
    const half = fade.alphaAt(90, 0, 10);
    expect(half).toBeCloseTo((1 + SWARM_FADE_MIN_ALPHA) / 2);
    fade.update(slots, new Set([0]), SWARM_FADE_SECONDS);
    expect(fade.alphaAt(90, 0, 10)).toBeCloseTo(SWARM_FADE_MIN_ALPHA);
    fade.update(slots, none, SWARM_FADE_SECONDS / 2);
    expect(fade.alphaAt(90, 0, 10)).toBeCloseTo(half);
    fade.update(slots, none, SWARM_FADE_SECONDS);
    expect(fade.alphaAt(90, 0, 10)).toBe(1);
  });
});
