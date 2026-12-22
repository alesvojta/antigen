import { describe, expect, it } from 'vitest';
import { abilityEffectIntensity, inflammationGlow } from './abilityEffects';

describe('abilityEffectIntensity', () => {
  it('is 0 without the effect', () => {
    expect(abilityEffectIntensity(0, 8)).toBe(0);
  });

  it('is 0 at the moment of casting (paused: nothing has acted yet) and rises over the onset', () => {
    expect(abilityEffectIntensity(8, 8)).toBe(0);
    const early = abilityEffectIntensity(7.9, 8);
    expect(early).toBeGreaterThan(0);
    expect(early).toBeLessThan(1);
  });

  it('is full in the middle of the effect', () => {
    expect(abilityEffectIntensity(4, 8)).toBe(1);
  });

  it('fades out over the last second', () => {
    const late = abilityEffectIntensity(0.5, 8);
    expect(late).toBeGreaterThan(0);
    expect(late).toBeLessThan(1);
    expect(abilityEffectIntensity(0.2, 8)).toBeLessThan(late);
  });
});

describe('inflammationGlow', () => {
  it('is 0 without Inflammation', () => {
    expect(inflammationGlow(0, 1.3)).toBe(0);
  });

  it('pulses between a floor and the full intensity', () => {
    const samples = Array.from({ length: 50 }, (_, i) => inflammationGlow(1, i * 0.05));
    expect(Math.max(...samples)).toBeCloseTo(1, 1);
    expect(Math.min(...samples)).toBeGreaterThan(0.4);
    expect(Math.min(...samples)).toBeLessThan(0.8);
  });

  it('scales with the intensity', () => {
    expect(inflammationGlow(0.5, 0.7)).toBeCloseTo(inflammationGlow(1, 0.7) / 2);
  });
});
