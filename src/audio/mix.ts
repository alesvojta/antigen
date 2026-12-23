import type { AudioCue } from './cues';

/**
 * The mix's groups (docs/design/audio.md: M5-4: mix), loudest first: each
 * level of the hierarchy has one gain, so the mix is tuned per group, not per
 * sound. Recipes keep only their inner shape.
 */
export const audioGroups = ['critical', 'major', 'action', 'swarm', 'heartbeat', 'ambience'] as const;
export type AudioGroup = (typeof audioGroups)[number];
export type AudioMix = Readonly<Record<AudioGroup, number>>;

/** Gain of each group; the audition page tunes them by ear and prints this line. */
export const AUDIO_MIX: AudioMix = { critical: 2.8, major: 2, action: 1, swarm: 0.75, heartbeat: 1.65, ambience: 1 };

/** The group each cue plays through (the heartbeat and the ambient loop have their own). */
export const cueGroup: Readonly<Record<AudioCue, AudioGroup>> = {
  collapse: 'critical',
  bossWave: 'critical',
  bossDefeated: 'critical',
  feverCast: 'major',
  inflammationCast: 'major',
  vaccinationCast: 'major',
  differentiation: 'major',
  milestoneReached: 'major',
  mutation: 'major',
  immuneCellPlaced: 'action',
  levelPurchased: 'action',
  apoptosis: 'action',
  pathogenDestroyed: 'swarm',
};

const castCues: readonly AudioCue[] = ['feverCast', 'inflammationCast', 'vaccinationCast'];

/** Critical cues and Ability casts duck the ambient loop while they sound. */
export function ducksAmbience(cue: AudioCue): boolean {
  return cueGroup[cue] === 'critical' || castCues.includes(cue);
}

/** `pathogenDestroyed` thins out over this many real seconds of plays, down to `SWARM_THINNING_FLOOR_DB`. */
export const SWARM_THINNING_WINDOW_SECONDS = 0.5;
export const SWARM_THINNING_FLOOR_DB = -9;
/** Plays in the window at which the floor is reached. */
const SWARM_THINNING_FULL_COUNT = 8;

/**
 * Attenuation in dB of a `pathogenDestroyed` when `count` played in the last
 * window (this one included): −3 dB per doubling, so a denser swarm keeps
 * about the same power (rain, not a machine gun), down to the floor at 8+.
 */
export function swarmThinningDb(count: number): number {
  if (count <= 1) return 0;
  return SWARM_THINNING_FLOOR_DB * Math.min(1, Math.log2(count) / Math.log2(SWARM_THINNING_FULL_COUNT));
}

/** Remembers recent `pathogenDestroyed` plays (real seconds) and gives each new one its gain. */
export class SwarmThinning {
  private plays: number[] = [];

  /** Records a play at `nowSeconds`; returns its linear gain (1 = full). */
  play(nowSeconds: number): number {
    this.plays = this.plays.filter((time) => time > nowSeconds - SWARM_THINNING_WINDOW_SECONDS + 1e-9);
    this.plays.push(nowSeconds);
    return 10 ** (swarmThinningDb(this.plays.length) / 20);
  }
}

/**
 * Ducking of the ambient loop by critical cues and Ability casts: down by
 * `depthDb` (attack time constant), held while the cue sounds, back up
 * (release time constant). Applied with `setTargetAtTime`.
 */
export const AMBIENCE_DUCKING = { depthDb: -6, attackSeconds: 0.027, releaseSeconds: 0.5 } as const;

/** When the duck of the ambient loop releases; overlapping cues do not add up, the longest hold wins. */
export class AmbienceDucking {
  private releaseAt = -Infinity;

  /** A cue lasting `holdSeconds` starts at `nowSeconds`: the new release time, or null if an earlier duck already holds longer. */
  duck(nowSeconds: number, holdSeconds: number): { releaseAt: number } | null {
    const releaseAt = nowSeconds + holdSeconds;
    if (releaseAt <= this.releaseAt) return null;
    this.releaseAt = releaseAt;
    return { releaseAt };
  }
}

/**
 * Protection on the master: a limiter-like compressor (after the volume) that
 * only catches peaks when many sounds coincide. Browsers add an automatic
 * makeup gain to DynamicsCompressorNode (+2.9 dB at these settings, measured
 * offline in Chromium); `makeupTrimDb` after it takes that back, so below the
 * threshold the limiter is transparent and its ceiling stays near −6 dBFS.
 */
export const MASTER_LIMITER = { thresholdDb: -6, kneeDb: 3, ratio: 20, attackSeconds: 0.003, releaseSeconds: 0.25, makeupTrimDb: -2.9 } as const;
