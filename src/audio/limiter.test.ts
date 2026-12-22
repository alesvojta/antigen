import { describe, expect, it } from 'vitest';
import { AudioLimiter, cueLimiterOptions } from './limiter';

const limiter = () =>
  new AudioLimiter({
    maxVoices: 2,
    minIntervalSeconds: { pathogenDestroyed: 0.1, collapse: 0 },
    priority: ['collapse'],
  });

describe('AudioLimiter', () => {
  it('lets a cue through, then holds the same cue back until its interval passed', () => {
    const l = limiter();
    expect(l.tryPlay('pathogenDestroyed', 0, 0.05)).toBe(true);
    expect(l.tryPlay('pathogenDestroyed', 0.05, 0.05)).toBe(false);
    expect(l.tryPlay('pathogenDestroyed', 0.1, 0.05)).toBe(true);
  });

  it('does not count a refused cue towards its interval', () => {
    const l = limiter();
    l.tryPlay('pathogenDestroyed', 0, 0.05);
    l.tryPlay('pathogenDestroyed', 0.09, 0.05);
    expect(l.tryPlay('pathogenDestroyed', 0.1, 0.05)).toBe(true);
  });

  it('caps voices sounding at once, freeing them when they end', () => {
    const l = limiter();
    expect(l.tryPlay('apoptosis', 0, 1)).toBe(true);
    expect(l.tryPlay('mutation', 0, 1)).toBe(true);
    expect(l.tryPlay('levelPurchased', 0.5, 1)).toBe(false);
    expect(l.tryPlay('levelPurchased', 1, 1)).toBe(true);
  });

  it('lets priority cues past the voice cap', () => {
    const l = limiter();
    l.tryPlay('apoptosis', 0, 1);
    l.tryPlay('mutation', 0, 1);
    expect(l.tryPlay('collapse', 0.1, 2)).toBe(true);
  });

  it('applies no interval to cues without one', () => {
    const l = new AudioLimiter({ maxVoices: 10, minIntervalSeconds: {}, priority: [] });
    expect(l.tryPlay('levelPurchased', 0, 0.1)).toBe(true);
    expect(l.tryPlay('levelPurchased', 0, 0.1)).toBe(true);
  });

  it('in the game, lets Ability casts past a full voice cap ', () => {
    const l = new AudioLimiter(cueLimiterOptions);
    for (let i = 0; i < cueLimiterOptions.maxVoices; i++) l.tryPlay('mutation', 0, 2);
    expect(l.tryPlay('feverCast', 0.1, 1.5)).toBe(true);
    expect(l.tryPlay('inflammationCast', 0.1, 1.8)).toBe(true);
    expect(l.tryPlay('vaccinationCast', 0.1, 1.2)).toBe(true);
  });
});
