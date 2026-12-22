import { describe, expect, it } from 'vitest';
import { DIFFERENTIATION_ARMING_MS, differentiationArmed } from './differentiationArming';

describe('differentiationArmed', () => {
  it('waits 0.6 s of real time after the choice appears before it accepts clicks', () => {
    expect(DIFFERENTIATION_ARMING_MS).toBe(600);
    expect(differentiationArmed(1000, 1000)).toBe(false);
    expect(differentiationArmed(1000, 1599)).toBe(false);
    expect(differentiationArmed(1000, 1600)).toBe(true);
    expect(differentiationArmed(1000, 5000)).toBe(true);
  });
});
