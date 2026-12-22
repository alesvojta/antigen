import type { AudioCue } from './cues';

export interface AudioLimiterOptions {
  /** Most voices sounding at once; a cue over the cap is dropped. */
  readonly maxVoices: number;
  /** Shortest gap between two plays of the same cue, in real seconds. */
  readonly minIntervalSeconds: Partial<Record<AudioCue, number>>;
  /** Cues that ignore the voice cap (they still count towards it). */
  readonly priority: readonly AudioCue[];
}

/**
 * Decides whether a cue may play now (docs/design/audio.md: Limiter). Works in
 * real seconds, so a faster game speed does not mean more sounds.
 */
export class AudioLimiter {
  private readonly lastPlayed = new Map<AudioCue, number>();
  /** End times of the voices still sounding. */
  private voiceEnds: number[] = [];

  constructor(private readonly options: AudioLimiterOptions) {}

  /** True (and the voice is counted until `nowSeconds + durationSeconds`) if the cue may play. */
  tryPlay(cue: AudioCue, nowSeconds: number, durationSeconds: number): boolean {
    const interval = this.options.minIntervalSeconds[cue] ?? 0;
    const last = this.lastPlayed.get(cue);
    if (last !== undefined && nowSeconds - last < interval - 1e-9) return false;

    this.voiceEnds = this.voiceEnds.filter((end) => end > nowSeconds + 1e-9);
    if (this.voiceEnds.length >= this.options.maxVoices && !this.options.priority.includes(cue)) return false;

    this.lastPlayed.set(cue, nowSeconds);
    this.voiceEnds.push(nowSeconds + durationSeconds);
    return true;
  }
}

/**
 * The game's limits (docs/design/audio.md: Limiter). Rare, important cues and
 * the player's Ability casts take priority, so they are never lost in a swarm.
 */
export const cueLimiterOptions: AudioLimiterOptions = {
  maxVoices: 6,
  minIntervalSeconds: {
    pathogenDestroyed: 0.07,
    levelPurchased: 0.06,
    immuneCellPlaced: 0.1,
    apoptosis: 0.1,
  },
  priority: ['bossWave', 'bossDefeated', 'collapse', 'feverCast', 'inflammationCast', 'vaccinationCast'],
};
