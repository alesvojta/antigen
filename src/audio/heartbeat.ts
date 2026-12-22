/** The Lymph Node's heartbeat (docs/design/audio.md: Srdeční tep). */
export interface Heartbeat {
  readonly bpm: number;
  /** 0–1, relative to the loudest beat. */
  readonly gain: number;
}

const RESTING_BPM = 64;
const RACING_BPM = 150;
const QUIETEST_GAIN = 0.3;

/**
 * Tempo and loudness for the Lymph Node's HP fraction: silent at full HP and
 * while the Run is not running (paused, ended); the lower the HP, the faster and louder.
 */
export function heartbeat(hpFraction: number, running: boolean): Heartbeat | null {
  if (!running || hpFraction >= 1 || hpFraction <= 0) return null;
  const danger = 1 - hpFraction;
  return {
    bpm: RESTING_BPM + (RACING_BPM - RESTING_BPM) * danger,
    gain: QUIETEST_GAIN + (1 - QUIETEST_GAIN) * danger,
  };
}

/**
 * Turns the current heartbeat into beat start times, a little ahead of the
 * audio clock (`lookaheadSeconds`), so beats stay even although frames are not.
 */
export class HeartbeatScheduler {
  private nextBeat: number | null = null;

  constructor(private readonly lookaheadSeconds: number) {}

  /** Beat times (audio clock seconds) to schedule now; none while `beat` is null. */
  update(nowSeconds: number, beat: Heartbeat | null): number[] {
    if (!beat) {
      this.nextBeat = null;
      return [];
    }
    // A fresh start, or a stall that left the next beat behind: beat now rather than catch up.
    if (this.nextBeat === null || this.nextBeat < nowSeconds) this.nextBeat = nowSeconds;
    const beats: number[] = [];
    while (this.nextBeat < nowSeconds + this.lookaheadSeconds) {
      beats.push(this.nextBeat);
      this.nextBeat += 60 / beat.bpm;
    }
    return beats;
  }
}
