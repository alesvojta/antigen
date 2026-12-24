import type { AudioSettings } from '../save';
import type { AmbienceParams } from './ambience';
import { AmbienceSynth, type AmbienceMix } from './ambienceSynth';
import type { AudioCue } from './cues';
import { HeartbeatScheduler, type Heartbeat } from './heartbeat';
import { AudioLimiter, cueLimiterOptions } from './limiter';
import type { MelodyMood } from './melody';
import type { AudioMix } from './mix';
import { AudioMixer } from './mixer';
import { playHeartbeat, soundRecipes } from './sounds';
import { resumeStoppedAudio } from './unlock';

/** How far ahead of the audio clock heartbeats are scheduled. */
const HEARTBEAT_LOOKAHEAD_SECONDS = 0.15;

/**
 * Plays cues through Web Audio. The AudioContext is created on the first
 * `unlock()` (call it from a user gesture: browser autoplay policy); until
 * then, and while muted, cues are dropped.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  /** Groups, reverb, ducking, volume and the master limiter (mixer.ts). */
  private mixer: AudioMixer | null = null;
  /** The ambient loop, through the mixer's ambience group (past the voice limiter and the reverb). */
  private ambience: AmbienceSynth | null = null;
  private readonly heartbeatScheduler = new HeartbeatScheduler(HEARTBEAT_LOOKAHEAD_SECONDS);
  private readonly limiter = new AudioLimiter(cueLimiterOptions);

  constructor(private settings: AudioSettings) {}

  /** Creates or resumes the AudioContext; harmless to call on every gesture. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.build(new AudioContext());
    if (this.ctx) resumeStoppedAudio(this.ctx);
  }

  setSettings(settings: AudioSettings): void {
    this.settings = settings;
    this.applyVolume();
  }

  play(cue: AudioCue): void {
    const { ctx, mixer } = this;
    if (!ctx || !mixer || !this.audible()) return;
    const recipe = soundRecipes[cue];
    const now = ctx.currentTime;
    if (!this.limiter.tryPlay(cue, now, recipe.duration)) return;
    const start = now + 0.005;
    recipe.play(ctx, mixer.cueInput(cue, start), start);
  }

  /** Call every frame with the current heartbeat (null = silent); beats are scheduled slightly ahead. */
  setHeartbeat(beat: Heartbeat | null): void {
    const { ctx, mixer } = this;
    if (!ctx || !mixer) return;
    const audibleBeat = this.audible() ? beat : null;
    for (const time of this.heartbeatScheduler.update(ctx.currentTime, audibleBeat)) {
      playHeartbeat(ctx, mixer.heartbeat, time, audibleBeat!.gain, audibleBeat!.bpm);
    }
  }

  /** Call every frame with the ambient loop's target (ambience.ts) and the melody's mood (melody.ts, null = none); the loop glides towards it. */
  setAmbience(target: AmbienceParams, melody: MelodyMood | null): void {
    this.ambience?.update(target, melody, this.audible());
  }

  /** Levels of the loop's layers; for tuning by ear on the audition page (no-op before `unlock()`). */
  setAmbienceMix(mix: AmbienceMix): void {
    this.ambience?.setMix(mix);
  }

  /** Gain of each mix group; for tuning by ear on the audition page (no-op before `unlock()`). */
  setMix(mix: AudioMix): void {
    this.mixer?.setMix(mix);
  }

  private audible(): boolean {
    return this.ctx?.state === 'running' && !this.settings.muted && this.settings.volume > 0;
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    this.mixer = new AudioMixer(ctx);
    this.ambience = new AmbienceSynth(ctx, this.mixer.ambience);
    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.mixer || !this.ctx) return;
    const { muted, volume } = this.settings;
    // Squared, so the slider feels even to the ear.
    this.mixer.master.gain.setTargetAtTime(muted ? 0 : volume * volume, this.ctx.currentTime, 0.02);
  }
}
