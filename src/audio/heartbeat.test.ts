import { describe, expect, it } from 'vitest';
import { heartbeat, HeartbeatScheduler } from './heartbeat';

describe('heartbeat', () => {
  it('is silent at full HP, with no HP left and while the Run is not running', () => {
    expect(heartbeat(1, true)).toBeNull();
    expect(heartbeat(0, true)).toBeNull();
    expect(heartbeat(0.5, false)).toBeNull();
  });

  it('beats faster and louder as HP falls', () => {
    const scratched = heartbeat(0.95, true)!;
    const half = heartbeat(0.5, true)!;
    const dying = heartbeat(0.05, true)!;
    expect(scratched.bpm).toBeLessThan(half.bpm);
    expect(half.bpm).toBeLessThan(dying.bpm);
    expect(scratched.gain).toBeLessThan(half.gain);
    expect(half.gain).toBeLessThan(dying.gain);
    expect(dying.gain).toBeLessThanOrEqual(1);
  });

  it('rises evenly in dB, about 8 dB from a scratch to the brink (swarm level to major level, docs/design/audio.md: M5-4: mix)', () => {
    const db = (hp: number) => 20 * Math.log10(heartbeat(hp, true)!.gain);
    expect(db(0.0001)).toBeCloseTo(0, 2);
    expect(db(0.9999)).toBeCloseTo(-8, 0);
    expect(db(0.5)).toBeCloseTo((db(0.9999) + db(0.0001)) / 2, 2);
  });

  it('stays within a resting and a racing pulse', () => {
    expect(heartbeat(0.999, true)!.bpm).toBeGreaterThanOrEqual(60);
    expect(heartbeat(0.001, true)!.bpm).toBeLessThanOrEqual(160);
  });
});

describe('HeartbeatScheduler', () => {
  const beat = { bpm: 60, gain: 0.5 };

  it('beats at once when the heartbeat starts, then a beat interval apart within the lookahead', () => {
    const scheduler = new HeartbeatScheduler(0.2);
    expect(scheduler.update(10, beat)).toEqual([10]);
    expect(scheduler.update(10.5, beat)).toEqual([]);
    expect(scheduler.update(10.85, beat)).toEqual([11]);
    expect(scheduler.update(10.9, beat)).toEqual([]);
  });

  it('applies a new tempo from the next interval', () => {
    const scheduler = new HeartbeatScheduler(0.2);
    scheduler.update(0, beat);
    expect(scheduler.update(0.9, { bpm: 120, gain: 0.5 })).toEqual([1]);
    expect(scheduler.update(1.4, { bpm: 120, gain: 0.5 })).toEqual([1.5]);
  });

  it('stops while silent and starts afresh afterwards', () => {
    const scheduler = new HeartbeatScheduler(0.2);
    scheduler.update(0, beat);
    expect(scheduler.update(0.5, null)).toEqual([]);
    expect(scheduler.update(0.7, beat)).toEqual([0.7]);
  });

  it('does not catch up with a burst of beats after a stall (e.g. a background tab)', () => {
    const scheduler = new HeartbeatScheduler(0.2);
    scheduler.update(0, beat);
    expect(scheduler.update(30, beat)).toEqual([30]);
  });
});
