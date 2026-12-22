import type { AudioSettings } from '../save';
import type { AmbienceParams } from './ambience';
import { AmbienceSynth, type AmbienceMix } from './ambienceSynth';
import type { AudioCue } from './cues';
import { HeartbeatScheduler, type Heartbeat } from './heartbeat';
import { AudioLimiter } from './limiter';
import type { MelodyMood } from './melody';
import { playHeartbeat, soundRecipes } from './sounds';

/** Docs/design/audio.md: Limiter. */
const limiterOptions = {
  maxVoices: 6,
  minIntervalSeconds: {
    pathogenDestroyed: 0.07,
    levelPurchased: 0.06,
    immuneCellPlaced: 0.1,
    apoptosis: 0.1,
  },
  priority: ['bossWave', 'bossDefeated', 'collapse'],
} as const;

/** Share of the signal sent to the reverb: only a little damp space, not a cave. */
const REVERB_SEND = 0.15;
const REVERB_SECONDS = 1.1;
/** How far ahead of the audio clock heartbeats are scheduled. */
const HEARTBEAT_LOOKAHEAD_SECONDS = 0.15;

/**
 * Plays cues through Web Audio. The AudioContext is created on the first
 * `unlock()` (call it from a user gesture: browser autoplay policy); until
 * then, and while muted, cues are dropped.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  /** Into the reverb and the mix. */
  private input: GainNode | null = null;
  /** Straight into the mix (all but `wet` recipes, the heartbeat). */
  private dryInput: GainNode | null = null;
  /** The ambient loop; straight into the master, past the limiter and the reverb. */
  private ambience: AmbienceSynth | null = null;
  private readonly heartbeatScheduler = new HeartbeatScheduler(HEARTBEAT_LOOKAHEAD_SECONDS);
  private readonly limiter = new AudioLimiter(limiterOptions);

  constructor(private settings: AudioSettings) {}

  /** Creates or resumes the AudioContext; harmless to call on every gesture. */
  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) this.build(new AudioContext());
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  setSettings(settings: AudioSettings): void {
    this.settings = settings;
    this.applyVolume();
  }

  play(cue: AudioCue): void {
    const { ctx, input, dryInput } = this;
    if (!ctx || !input || !dryInput || !this.audible()) return;
    const recipe = soundRecipes[cue];
    const now = ctx.currentTime;
    if (!this.limiter.tryPlay(cue, now, recipe.duration)) return;
    recipe.play(ctx, recipe.wet ? input : dryInput, now + 0.005);
  }

  /** Call every frame with the current heartbeat (null = silent); beats are scheduled slightly ahead. */
  setHeartbeat(beat: Heartbeat | null): void {
    const { ctx, dryInput } = this;
    if (!ctx || !dryInput) return;
    const audibleBeat = this.audible() ? beat : null;
    for (const time of this.heartbeatScheduler.update(ctx.currentTime, audibleBeat)) {
      playHeartbeat(ctx, dryInput, time, audibleBeat!.gain, audibleBeat!.bpm);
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

  private audible(): boolean {
    return this.ctx?.state === 'running' && !this.settings.muted && this.settings.volume > 0;
  }

  private build(ctx: AudioContext): void {
    this.ctx = ctx;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -14;
    compressor.ratio.value = 4;
    const master = ctx.createGain();
    master.connect(compressor).connect(ctx.destination);

    const dryInput = ctx.createGain();
    dryInput.connect(master);
    const input = ctx.createGain();
    input.connect(master);
    const reverb = ctx.createConvolver();
    reverb.buffer = impulseResponse(ctx, REVERB_SECONDS);
    const send = ctx.createGain();
    send.gain.value = REVERB_SEND;
    input.connect(send).connect(reverb).connect(master);

    this.master = master;
    this.input = input;
    this.dryInput = dryInput;
    this.ambience = new AmbienceSynth(ctx, master);
    this.applyVolume();
  }

  private applyVolume(): void {
    if (!this.master || !this.ctx) return;
    const { muted, volume } = this.settings;
    // Squared, so the slider feels even to the ear.
    this.master.gain.setTargetAtTime(muted ? 0 : volume * volume, this.ctx.currentTime, 0.02);
  }
}

/** Decaying stereo noise: a soft, wet room, a bit like listening through fluid. */
function impulseResponse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
  }
  return buffer;
}
