import type { AudioCue } from './cues';
import { AMBIENCE_DUCKING, AmbienceDucking, AUDIO_MIX, audioGroups, cueGroup, ducksAmbience, MASTER_LIMITER, SwarmThinning, type AudioGroup, type AudioMix } from './mix';
import { soundRecipes } from './sounds';

/** Share of the signal sent to the reverb: only a little damp space, not a cave. */
const REVERB_SEND = 0.15;
const REVERB_SECONDS = 1.1;
const MIX_GLIDE_SECONDS = 0.05;

/**
 * The audio graph (docs/design/audio.md: M5-4: mix): every sound goes through
 * its group's gain (`AUDIO_MIX`), `wet` recipes also into a small reverb; the
 * ambient loop through its own group and a ducking gain; then the volume and a
 * protective limiter. Applies the swarm thinning of `pathogenDestroyed` and
 * the ducking of the loop. Web Audio only; works on an OfflineAudioContext too
 * (offline measurements of the mix).
 */
export class AudioMixer {
  /** Volume (and mute), before the limiter. */
  readonly master: GainNode;
  readonly limiter: DynamicsCompressorNode;
  /** After the limiter and its makeup trim: what reaches the speakers. */
  readonly output: GainNode;
  /** Input of the heartbeat (dry). */
  readonly heartbeat: GainNode;
  /** Input of the ambient loop (past the voice limiter and the reverb). */
  readonly ambience: GainNode;
  private readonly dry: Record<AudioGroup, GainNode>;
  private readonly wet: Record<AudioGroup, GainNode>;
  private readonly duck: GainNode;
  private readonly thinning = new SwarmThinning();
  private readonly ducking = new AmbienceDucking();

  constructor(
    private readonly ctx: BaseAudioContext,
    destination: AudioNode = ctx.destination,
    mix: AudioMix = AUDIO_MIX,
  ) {
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = MASTER_LIMITER.thresholdDb;
    this.limiter.knee.value = MASTER_LIMITER.kneeDb;
    this.limiter.ratio.value = MASTER_LIMITER.ratio;
    this.limiter.attack.value = MASTER_LIMITER.attackSeconds;
    this.limiter.release.value = MASTER_LIMITER.releaseSeconds;
    const trim = ctx.createGain();
    trim.gain.value = 10 ** (MASTER_LIMITER.makeupTrimDb / 20);
    this.limiter.connect(trim).connect(destination);
    this.output = trim;
    this.master = ctx.createGain();
    this.master.connect(this.limiter);

    const reverbInput = ctx.createGain();
    reverbInput.connect(this.master);
    const reverb = ctx.createConvolver();
    reverb.buffer = impulseResponse(ctx, REVERB_SECONDS);
    const send = ctx.createGain();
    send.gain.value = REVERB_SEND;
    reverbInput.connect(send).connect(reverb).connect(this.master);

    this.duck = ctx.createGain();
    this.duck.connect(this.master);
    const bus = (group: AudioGroup, to: AudioNode) => {
      const gain = ctx.createGain();
      gain.gain.value = mix[group];
      gain.connect(to);
      return gain;
    };
    this.dry = Object.fromEntries(audioGroups.map((group) => [group, bus(group, group === 'ambience' ? this.duck : this.master)])) as Record<AudioGroup, GainNode>;
    this.wet = Object.fromEntries(audioGroups.map((group) => [group, bus(group, reverbInput)])) as Record<AudioGroup, GainNode>;
    this.heartbeat = this.dry.heartbeat;
    this.ambience = this.dry.ambience;
  }

  /**
   * Where `cue`, starting at `start`, should play: its group (and the reverb
   * for `wet` recipes). A `pathogenDestroyed` gets its thinning gain; a
   * critical cue or an Ability cast ducks the loop while it sounds. Call once
   * per play that goes ahead.
   */
  cueInput(cue: AudioCue, start: number): AudioNode {
    const recipe = soundRecipes[cue];
    const group = cueGroup[cue];
    const bus = recipe.wet ? this.wet[group] : this.dry[group];
    if (ducksAmbience(cue)) this.duckAmbience(start, recipe.duration);
    if (cue !== 'pathogenDestroyed') return bus;
    const voice = this.ctx.createGain();
    voice.gain.value = this.thinning.play(start);
    voice.connect(bus);
    return voice;
  }

  /** Gain of each group (the audio rendition of `AUDIO_MIX`; the audition page tunes it live). */
  setMix(mix: AudioMix): void {
    for (const group of audioGroups) {
      for (const bus of [this.dry[group], this.wet[group]]) bus.gain.setTargetAtTime(mix[group], this.ctx.currentTime, MIX_GLIDE_SECONDS);
    }
  }

  private duckAmbience(start: number, holdSeconds: number): void {
    const hold = this.ducking.duck(start, holdSeconds);
    if (!hold) return;
    const gain = this.duck.gain;
    gain.cancelScheduledValues(start);
    gain.setTargetAtTime(10 ** (AMBIENCE_DUCKING.depthDb / 20), start, AMBIENCE_DUCKING.attackSeconds);
    gain.setTargetAtTime(1, hold.releaseAt, AMBIENCE_DUCKING.releaseSeconds);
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
