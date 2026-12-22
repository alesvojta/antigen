/**
 * The ambient loop's generative melody (docs/design/audio.md: M5-4, Po prvním
 * poslechu loopu): sparse phrases of a random walk on a dark modal scale, with
 * long silences between them. Pure: the synth plays the notes it hands out.
 * The key is B, so the hum (F#1 and B1) sits on its fifth and root.
 */

import type { AmbienceState } from './ambience';

/** Calm in the Run, sparser still on the Memory Tree and the Run End, tense and lower in a Boss Wave. */
export type MelodyMood = 'calm' | 'still' | 'dread';

/**
 * The melody's mood for the given state. It does not react to the Pathogens or
 * the pause (the loop's level already does); the loop's silence after a
 * Collapse silences it too (the synth schedules nothing at zero level).
 */
export function melodyMood(state: AmbienceState): MelodyMood {
  if (state.screen !== 'run') return 'still';
  return state.bossOnBattlefield ? 'dread' : 'calm';
}

export interface MelodyNote {
  /** Audio clock seconds. */
  readonly time: number;
  readonly duration: number;
  /** Hz. */
  readonly frequency: number;
}

interface MoodShape {
  /** Semitones of each scale degree above the root. */
  readonly scale: readonly number[];
  /** Hz of degree 0. */
  readonly root: number;
  /** Lowest and highest degree (may be negative: below the root). */
  readonly range: readonly [number, number];
  /** Degrees a phrase may start on. */
  readonly starts: readonly number[];
  readonly phraseNotes: readonly [number, number];
  readonly noteSeconds: readonly [number, number];
  /** Silence between phrases. */
  readonly restSeconds: readonly [number, number];
}

const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
/** B2. */
const ROOT = 123.47;

const MOODS: Record<MelodyMood, MoodShape> = {
  // A2–A4 (110–440 Hz), starting on the root, third, fifth or the octave.
  calm: { scale: AEOLIAN, root: ROOT, range: [-1, 13], starts: [0, 2, 4, 7], phraseNotes: [3, 6], noteSeconds: [1.5, 4], restSeconds: [6, 12] },
  still: { scale: AEOLIAN, root: ROOT, range: [-1, 13], starts: [0, 2, 4, 7], phraseNotes: [3, 4], noteSeconds: [2, 4], restSeconds: [11, 18] },
  // G2–B3 (98–247 Hz), leaning on the minor second.
  dread: { scale: PHRYGIAN, root: ROOT, range: [-4, 7], starts: [0, 1, -3], phraseNotes: [3, 5], noteSeconds: [2, 4], restSeconds: [5, 10] },
};

/** Chances of a step of one degree, of two; the rest is a leap of three to five. */
const STEP_ONE = 0.55;
const STEP_TWO = 0.25;

export class MelodyScheduler {
  private mood: MelodyMood | null = null;
  private nextTime: number | null = null;
  private degree = 0;
  /** Notes left in the current phrase; 0 = the next note starts a new one. */
  private left = 0;

  constructor(
    private readonly lookaheadSeconds: number,
    private readonly random: () => number = Math.random,
  ) {}

  /** Notes to schedule now (audio clock seconds); none while `mood` is null (the loop is silent). */
  update(nowSeconds: number, mood: MelodyMood | null): MelodyNote[] {
    if (mood === null) {
      this.mood = null;
      this.nextTime = null;
      return [];
    }
    if (mood !== this.mood) {
      this.mood = mood;
      this.left = 0;
    }
    const shape = MOODS[mood];
    if (this.nextTime === null || this.nextTime < nowSeconds) {
      // Fresh, or after a stall: half a rest from now, a new phrase, nothing caught up.
      this.nextTime = nowSeconds + this.between(shape.restSeconds) / 2;
      this.left = 0;
    }
    const notes: MelodyNote[] = [];
    while (this.nextTime < nowSeconds + this.lookaheadSeconds) {
      const note = this.note(shape, this.nextTime);
      notes.push(note);
      this.nextTime = note.time + note.duration + (this.left === 0 ? this.between(shape.restSeconds) : 0);
    }
    return notes;
  }

  private note(shape: MoodShape, time: number): MelodyNote {
    if (this.left === 0) {
      this.left = Math.round(this.between([shape.phraseNotes[0] - 0.49, shape.phraseNotes[1] + 0.49]));
      this.degree = shape.starts[Math.floor(this.random() * shape.starts.length)]!;
    } else {
      this.degree = this.walk(shape, this.degree);
    }
    this.left--;
    return { time, duration: this.between(shape.noteSeconds), frequency: frequencyOf(shape, this.degree) };
  }

  /** Mostly a step of one or two degrees, now and then a leap; turns back at the edges of the range. */
  private walk(shape: MoodShape, degree: number): number {
    const roll = this.random();
    const size = roll < STEP_ONE ? 1 : roll < STEP_ONE + STEP_TWO ? 2 : 3 + Math.floor(this.random() * 3);
    const up = this.random() < 0.5;
    const [low, high] = shape.range;
    let next = degree + (up ? size : -size);
    if (next > high || next < low) next = degree + (up ? -size : size);
    return Math.min(high, Math.max(low, next));
  }

  private between([low, high]: readonly [number, number]): number {
    return low + (high - low) * this.random();
  }
}

function frequencyOf(shape: MoodShape, degree: number): number {
  const steps = shape.scale.length;
  const octave = Math.floor(degree / steps);
  const semitones = 12 * octave + shape.scale[degree - octave * steps]!;
  return shape.root * 2 ** (semitones / 12);
}
