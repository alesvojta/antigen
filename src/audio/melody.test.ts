import { describe, expect, it } from 'vitest';
import type { AmbienceState } from './ambience';
import { melodyMood, MelodyScheduler, type MelodyMood, type MelodyNote } from './melody';

/** A small seeded generator, so long runs are repeatable. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Everything the scheduler hands out over `seconds`, polled every 50 ms like a frame loop. */
function play(mood: MelodyMood, seconds: number, seed = 1): MelodyNote[] {
  const scheduler = new MelodyScheduler(0.2, seeded(seed));
  const notes: MelodyNote[] = [];
  for (let now = 0; now < seconds; now += 0.05) notes.push(...scheduler.update(now, mood));
  return notes;
}

/** Notes grouped into phrases: within a phrase each note starts as the previous one ends. */
function phrases(notes: MelodyNote[]): MelodyNote[][] {
  const groups: MelodyNote[][] = [];
  for (const note of notes) {
    const last = groups.at(-1)?.at(-1);
    if (last && Math.abs(last.time + last.duration - note.time) < 1e-6) groups.at(-1)!.push(note);
    else groups.push([note]);
  }
  return groups;
}

/** B aeolian (B C# D E F# G A), A2 to A4 in Hz: the hum (F#1, B1) is the fifth and root of the key. */
const B_AEOLIAN = [110, 123.47, 138.59, 146.83, 164.81, 185, 196, 220, 246.94, 277.18, 293.66, 329.63, 369.99, 392, 440];
/** B phrygian (B C D E F# G A), with the minor second C. */
const B_PHRYGIAN_PITCHES = ['B', 'C', 'D', 'E', 'F#', 'G', 'A'];
const PITCH_NAMES = ['A', 'A#', 'B', 'C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#'];
const pitchName = (frequency: number) => PITCH_NAMES[((Math.round(12 * Math.log2(frequency / 110)) % 12) + 12) % 12]!;
const degreeIn = (scale: number[], frequency: number) => scale.findIndex((pitch) => Math.abs(pitch - frequency) < 0.05);

describe('MelodyScheduler', () => {
  it('plays a calm Run on B aeolian between A2 and A4', () => {
    const notes = play('calm', 600);
    expect(notes.length).toBeGreaterThan(50);
    for (const note of notes) expect(degreeIn(B_AEOLIAN, note.frequency)).not.toBe(-1);
  });

  it('plays phrases of 3 to 6 notes of 1.5 to 4 s, with 6 to 12 s of silence between them', () => {
    const groups = phrases(play('calm', 900));
    expect(groups.length).toBeGreaterThan(20);
    for (const phrase of groups) {
      expect(phrase.length).toBeGreaterThanOrEqual(3);
      expect(phrase.length).toBeLessThanOrEqual(6);
      for (const note of phrase) {
        expect(note.duration).toBeGreaterThanOrEqual(1.5);
        expect(note.duration).toBeLessThanOrEqual(4);
      }
    }
    expect(new Set(groups.map((phrase) => phrase.length)).size).toBe(4);
    for (let i = 1; i < groups.length; i++) {
      const end = groups[i - 1]!.at(-1)!;
      const rest = groups[i]![0]!.time - (end.time + end.duration);
      expect(rest).toBeGreaterThanOrEqual(6);
      expect(rest).toBeLessThanOrEqual(12);
    }
  });

  it('walks mostly in steps of one or two degrees, with an occasional leap', () => {
    const moves = phrases(play('calm', 3000)).flatMap((phrase) =>
      phrase.slice(1).map((note, i) => Math.abs(degreeIn(B_AEOLIAN, note.frequency) - degreeIn(B_AEOLIAN, phrase[i]!.frequency))),
    );
    const steps = moves.filter((move) => move >= 1 && move <= 2).length / moves.length;
    expect(steps).toBeGreaterThan(0.7);
    expect(steps).toBeLessThan(0.95);
    expect(Math.max(...moves)).toBeLessThanOrEqual(5);
    expect(moves).not.toContain(0);
  });

  it('turns tense and lower in a Boss Wave: B phrygian with its minor second, below the calm melody', () => {
    const notes = play('dread', 900);
    const names = new Set(notes.map((note) => pitchName(note.frequency)));
    expect([...names].every((name) => B_PHRYGIAN_PITCHES.includes(name))).toBe(true);
    expect(names.has('C')).toBe(true);
    const average = (list: MelodyNote[]) => list.reduce((sum, note) => sum + Math.log2(note.frequency), 0) / list.length;
    expect(average(notes)).toBeLessThan(average(play('calm', 900)) - 0.3);
    expect(Math.max(...notes.map((note) => note.frequency))).toBeLessThan(260);
  });

  it('is sparser on the Memory Tree and the Run End, on the calm scale', () => {
    const still = play('still', 1800);
    for (const note of still) expect(degreeIn(B_AEOLIAN, note.frequency)).not.toBe(-1);
    expect(still.length).toBeLessThan(play('calm', 1800).length * 0.7);
  });

  it('plays nothing while the loop is silent, and waits a while before the first phrase', () => {
    const scheduler = new MelodyScheduler(0.2, seeded(3));
    expect(scheduler.update(0, null)).toEqual([]);
    expect(scheduler.update(5, null)).toEqual([]);
    expect(scheduler.update(5.05, 'calm')).toEqual([]);
    expect(scheduler.update(7.9, 'calm')).toEqual([]);
  });

  it('hands each note out once, a little ahead of its time', () => {
    const scheduler = new MelodyScheduler(0.2, seeded(4));
    const seen: MelodyNote[] = [];
    for (let now = 0; now < 120; now += 0.05) {
      for (const note of scheduler.update(now, 'calm')) {
        expect(note.time).toBeGreaterThanOrEqual(now);
        expect(note.time).toBeLessThan(now + 0.2);
        seen.push(note);
      }
    }
    expect(new Set(seen.map((note) => note.time)).size).toBe(seen.length);
  });

  it('does not catch up after a stall (a tab in the background): no burst, a fresh phrase after a rest', () => {
    const scheduler = new MelodyScheduler(0.2, seeded(5));
    for (let now = 0; now < 60; now += 0.05) scheduler.update(now, 'calm');
    expect(scheduler.update(600, 'calm')).toEqual([]);
    const after: MelodyNote[] = [];
    for (let now = 600.05; now < 640; now += 0.05) after.push(...scheduler.update(now, 'calm'));
    expect(after[0]!.time).toBeGreaterThan(603);
  });

  it('switches scale with the mood from the next note on', () => {
    const scheduler = new MelodyScheduler(0.2, seeded(6));
    let now = 0;
    for (; now < 300; now += 0.05) scheduler.update(now, 'calm');
    const dread: MelodyNote[] = [];
    for (; now < 900; now += 0.05) dread.push(...scheduler.update(now, 'dread'));
    expect(dread.every((note) => B_PHRYGIAN_PITCHES.includes(pitchName(note.frequency)))).toBe(true);
  });
});

describe('melodyMood', () => {
  const state = (overrides: Partial<AmbienceState> = {}): AmbienceState => ({
    screen: 'run',
    paused: false,
    bossOnBattlefield: false,
    pathogensOnBattlefield: 0,
    secondsSinceCollapse: null,
    ...overrides,
  });

  it('is calm in the Run, paused or not, however many Pathogens', () => {
    expect(melodyMood(state())).toBe('calm');
    expect(melodyMood(state({ paused: true, pathogensOnBattlefield: 200 }))).toBe('calm');
  });

  it('turns to dread while a boss is on the battlefield', () => {
    expect(melodyMood(state({ bossOnBattlefield: true }))).toBe('dread');
    expect(melodyMood(state({ bossOnBattlefield: true, paused: true }))).toBe('dread');
  });

  it.each(['memoryTree', 'runEnd'] as const)('is still on %s, whatever is left on the battlefield', (screen) => {
    expect(melodyMood(state({ screen, bossOnBattlefield: true, pathogensOnBattlefield: 200 }))).toBe('still');
  });
});
