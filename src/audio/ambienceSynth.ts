import { RandomEventScheduler, type AmbienceParams } from './ambience';
import { MelodyScheduler, type MelodyMood, type MelodyNote } from './melody';
import { growl, squelch } from './sounds';

/**
 * The ambient loop, "the body from inside" (docs/design/audio.md: M5-4):
 * a deep hum (low detuned oscillators on F#1 and B1 over a dark bed of brown
 * noise), the tissue slowly breathing (two slow LFOs on the level and filter,
 * so the cycle is a little irregular), now and then distant wet bubbling or a
 * click, a sparse generative melody in B, and for a Boss Wave a low, far-off
 * growl. Web Audio only, untested: the pure logic lives in ambience.ts and
 * melody.ts.
 */

/** The loop's full level, deep in the background: about the quietest `pathogenDestroyed`. */
const AMBIENCE_LEVEL = 0.08;

/** Level of each layer inside the loop; the audition page tunes them by ear (`setMix`). */
export interface AmbienceMix {
  readonly hum: number;
  readonly noise: number;
  readonly bubbles: number;
  readonly melody: number;
}
export const AMBIENCE_MIX: AmbienceMix = { hum: 2, noise: 0.7, bubbles: 10, melody: 0.2 };

/** Low-pass cutoff of the noise bed in Hz: `NOISE_CUTOFF_DARK + NOISE_CUTOFF_RANGE × brightness`, opened a little by thickness. */
const NOISE_CUTOFF_DARK = 60;
const NOISE_CUTOFF_RANGE = 70;
const THICKNESS_CUTOFF_BOOST = 0.2;

/** Drone oscillators: two sines on F#1 beating slowly (0.35 Hz) against each other and a soft triangle on B1, the key's root. */
const DRONE = [
  { type: 'sine', frequency: 46.25, gain: 0.3 },
  { type: 'sine', frequency: 46.6, gain: 0.3 },
  { type: 'triangle', frequency: 61.74, gain: 0.08 },
] as const;
const DRONE_CUTOFF = 140;

/** The busier hum of many Pathogens: an octave above the drone (F#2), two sines beating, level `× thickness`. */
const THICK_DRONE = [
  { frequency: 92.5, gain: 0.14 },
  { frequency: 92.9, gain: 0.14 },
] as const;
const THICK_DRONE_CUTOFF = 220;

/** Breathing: two slow LFOs (periods in seconds) on the noise filter (Hz) and the level; together they never repeat exactly. */
const BREATHS = [
  { periodSeconds: 10, cutoffDepth: 25, gainDepth: 0.14 },
  { periodSeconds: 23, cutoffDepth: 12, gainDepth: 0.07 },
] as const;
/** At full thickness the breathing runs this much faster (1 + this) and deeper. */
const THICK_BREATH_SPEEDUP = 0.8;
const THICK_BREATH_DEEPEN = 0.5;

/** Distant bubbling and clicks: mean gap in seconds from calm to fully thickened, softened by a low-pass. */
const BUBBLE_INTERVAL_CALM = 4;
const BUBBLE_INTERVAL_THICK = 1.5;
const BUBBLE_CUTOFF = 2000;
const CLICK_SHARE = 0.2;

/** Melody voice: a sine with a faint triangle, slow attack, long release, slight vibrato, through a soft low-pass and an echo. */
const MELODY_VOICE = {
  triangle: 0.12,
  attack: 0.6,
  /** Time constant of the release; the tail lasts about four of them. */
  release: 0.9,
  vibratoHz: 4.6,
  vibratoCents: 4,
  cutoff: 1400,
} as const;
/** A small wet space for the melody: a feedback delay, darker with each repeat. */
const MELODY_ECHO = { seconds: 0.43, feedback: 0.42, cutoff: 1100, wet: 0.55 } as const;

/** Dread: a sub tone pulsing slowly and a far-off growl every few seconds, all through a dark low-pass. */
const DREAD_SUB_FREQUENCY = 34;
const DREAD_PULSE_HZ = 0.6;
const DREAD_GROWL_INTERVAL = 6;
const DREAD_CUTOFF = 320;
const DREAD_LEVEL = 0.9;

/** Time constants (seconds) of the glide towards each target. */
const GLIDE = { gain: 1.2, silence: 0.25, brightness: 2.5, thickness: 3, dread: 2.5, mix: 0.05 } as const;

/** Occasional sounds and melody notes are scheduled this far ahead of the audio clock. */
const LOOKAHEAD_SECONDS = 0.2;

/** Smaller changes are not worth another automation event (the gain creeps back after a Collapse every frame). */
const PARAM_EPSILON = 0.005;

export class AmbienceSynth {
  private readonly out: GainNode;
  private readonly noiseFilter: BiquadFilterNode;
  private readonly layers: Record<keyof AmbienceMix, GainNode>;
  private readonly thickDrone: GainNode;
  private readonly breathLfos: { lfo: OscillatorNode; cutoff: GainNode; gain: GainNode; periodSeconds: number; cutoffDepth: number; gainDepth: number }[] = [];
  private readonly melodyBus: GainNode;
  private readonly dreadBus: GainNode;
  private readonly dread: GainNode;
  private readonly bubbleScheduler = new RandomEventScheduler(LOOKAHEAD_SECONDS);
  private readonly growlScheduler = new RandomEventScheduler(LOOKAHEAD_SECONDS);
  private readonly melodyScheduler = new MelodyScheduler(LOOKAHEAD_SECONDS);
  private applied: AmbienceParams | null = null;

  constructor(
    private readonly ctx: BaseAudioContext,
    destination: AudioNode,
  ) {
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    this.out.connect(destination);
    this.layers = {
      hum: level(ctx, AMBIENCE_MIX.hum),
      noise: level(ctx, AMBIENCE_MIX.noise),
      bubbles: level(ctx, AMBIENCE_MIX.bubbles),
      melody: level(ctx, AMBIENCE_MIX.melody),
    };

    // The breathing level: the hum and the noise bed pass through it.
    const breath = ctx.createGain();
    breath.connect(this.out);
    this.layers.hum.connect(breath);
    this.layers.noise.connect(breath);

    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = 'lowpass';
    this.noiseFilter.Q.value = 0.5;
    this.noiseFilter.frequency.value = NOISE_CUTOFF_DARK + NOISE_CUTOFF_RANGE;
    loop(ctx, brownNoise(ctx)).connect(this.noiseFilter).connect(this.layers.noise);

    const droneFilter = lowpass(ctx, DRONE_CUTOFF);
    droneFilter.connect(this.layers.hum);
    for (const { type, frequency, gain } of DRONE) oscillator(ctx, frequency, type).connect(level(ctx, gain)).connect(droneFilter);

    this.thickDrone = level(ctx, 0);
    this.thickDrone.connect(lowpass(ctx, THICK_DRONE_CUTOFF)).connect(this.layers.hum);
    for (const { frequency, gain } of THICK_DRONE) oscillator(ctx, frequency).connect(level(ctx, gain)).connect(this.thickDrone);

    for (const { periodSeconds, cutoffDepth, gainDepth } of BREATHS) {
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 1 / periodSeconds;
      const cutoff = level(ctx, cutoffDepth);
      const gain = level(ctx, gainDepth);
      lfo.connect(cutoff).connect(this.noiseFilter.frequency);
      lfo.connect(gain).connect(breath.gain);
      lfo.start(ctx.currentTime + Math.random() * periodSeconds);
      this.breathLfos.push({ lfo, cutoff, gain, periodSeconds, cutoffDepth, gainDepth });
    }

    const bubbleFilter = lowpass(ctx, BUBBLE_CUTOFF);
    bubbleFilter.connect(this.out);
    this.layers.bubbles.connect(bubbleFilter);

    // The melody: dry, plus an echo whose repeats darken (delay → low-pass → feedback).
    this.melodyBus = ctx.createGain();
    this.melodyBus.connect(this.layers.melody).connect(this.out);
    const delay = ctx.createDelay(1);
    delay.delayTime.value = MELODY_ECHO.seconds;
    const echoFilter = lowpass(ctx, MELODY_ECHO.cutoff);
    this.melodyBus.connect(delay).connect(echoFilter);
    echoFilter.connect(level(ctx, MELODY_ECHO.feedback)).connect(delay);
    echoFilter.connect(level(ctx, MELODY_ECHO.wet)).connect(this.layers.melody);

    const dreadFilter = lowpass(ctx, DREAD_CUTOFF);
    this.dread = level(ctx, 0);
    dreadFilter.connect(this.dread).connect(this.out);
    this.dreadBus = level(ctx, 1);
    this.dreadBus.connect(dreadFilter);
    const pulse = level(ctx, 0.35);
    oscillator(ctx, DREAD_SUB_FREQUENCY).connect(pulse).connect(this.dreadBus);
    oscillator(ctx, DREAD_PULSE_HZ).connect(level(ctx, 0.25)).connect(pulse.gain);
  }

  /**
   * Call every frame: glides towards `target`, schedules the occasional sounds
   * and plays the melody in `melody`'s mood (null = no melody). Nothing is
   * scheduled while inaudible.
   */
  update(target: AmbienceParams, melody: MelodyMood | null, audible: boolean): void {
    const now = this.ctx.currentTime;
    this.glide(target, now);
    const bubbleInterval = BUBBLE_INTERVAL_CALM + (BUBBLE_INTERVAL_THICK - BUBBLE_INTERVAL_CALM) * target.thickness;
    const playing = audible && target.gain > 0;
    for (const time of this.bubbleScheduler.update(now, playing ? bubbleInterval : null)) this.bubble(time);
    for (const time of this.growlScheduler.update(now, playing && target.dread > 0.05 ? DREAD_GROWL_INTERVAL : null)) this.growl(time);
    for (const note of this.melodyScheduler.update(now, playing ? melody : null)) this.note(note);
  }

  /** Sets the level of each layer (the audition page; the game keeps `AMBIENCE_MIX`). */
  setMix(mix: AmbienceMix): void {
    for (const key of Object.keys(this.layers) as (keyof AmbienceMix)[]) {
      this.layers[key].gain.setTargetAtTime(mix[key], this.ctx.currentTime, GLIDE.mix);
    }
  }

  private glide(target: AmbienceParams, now: number): void {
    const before = this.applied;
    const changed = (key: keyof AmbienceParams) => !before || Math.abs(before[key] - target[key]) > PARAM_EPSILON || (target[key] === 0 && before[key] !== 0);
    if (changed('gain')) {
      this.out.gain.setTargetAtTime(AMBIENCE_LEVEL * target.gain, now, target.gain === 0 ? GLIDE.silence : GLIDE.gain);
    }
    if (changed('brightness') || changed('thickness')) {
      const cutoff = (NOISE_CUTOFF_DARK + NOISE_CUTOFF_RANGE * target.brightness) * (1 + THICKNESS_CUTOFF_BOOST * target.thickness);
      this.noiseFilter.frequency.setTargetAtTime(cutoff, now, GLIDE.brightness);
    }
    if (changed('thickness')) {
      const { thickness } = target;
      this.thickDrone.gain.setTargetAtTime(thickness, now, GLIDE.thickness);
      for (const { lfo, cutoff, gain, periodSeconds, cutoffDepth, gainDepth } of this.breathLfos) {
        lfo.frequency.setTargetAtTime((1 + THICK_BREATH_SPEEDUP * thickness) / periodSeconds, now, GLIDE.thickness);
        cutoff.gain.setTargetAtTime(cutoffDepth * (1 + THICK_BREATH_DEEPEN * thickness), now, GLIDE.thickness);
        gain.gain.setTargetAtTime(gainDepth * (1 + THICK_BREATH_DEEPEN * thickness), now, GLIDE.thickness);
      }
    }
    if (changed('dread')) this.dread.gain.setTargetAtTime(DREAD_LEVEL * target.dread, now, GLIDE.dread);
    this.applied = {
      gain: changed('gain') ? target.gain : before!.gain,
      brightness: changed('brightness') ? target.brightness : before!.brightness,
      thickness: changed('thickness') ? target.thickness : before!.thickness,
      dread: changed('dread') ? target.dread : before!.dread,
    };
  }

  /** One soft melody note: slow attack, held, a long fading release; a faint vibrato keeps it alive. */
  private note({ time, duration, frequency }: MelodyNote): void {
    const { ctx } = this;
    const { attack, release, triangle, vibratoHz, vibratoCents, cutoff } = MELODY_VOICE;
    const end = time + duration;
    const stop = end + release * 5;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(1, time + attack);
    envelope.gain.setTargetAtTime(0.75, time + attack, duration / 3);
    envelope.gain.setTargetAtTime(0, end, release);
    const filter = lowpass(ctx, cutoff);
    envelope.connect(filter).connect(this.melodyBus);
    const vibrato = ctx.createOscillator();
    vibrato.frequency.value = vibratoHz;
    const vibratoDepth = level(ctx, vibratoCents);
    vibrato.connect(vibratoDepth);
    for (const [type, gain] of [['sine', 1], ['triangle', triangle]] as const) {
      const voice = ctx.createOscillator();
      voice.type = type;
      voice.frequency.value = frequency;
      vibratoDepth.connect(voice.detune);
      voice.connect(level(ctx, gain)).connect(envelope);
      voice.start(time);
      voice.stop(stop);
    }
    vibrato.start(time);
    vibrato.stop(stop);
  }

  /** Distant wet bubbling, or now and then a faint click. */
  private bubble(time: number): void {
    if (Math.random() < CLICK_SHARE) {
      squelch(this.ctx, this.layers.bubbles, time, { grains: 1 + Math.round(Math.random()), spread: 0.08, low: 900, high: 1800, peak: 0.25, q: 9, grainSeconds: [0.004, 0.01] });
    } else {
      squelch(this.ctx, this.layers.bubbles, time, { grains: 3 + Math.floor(Math.random() * 4), spread: 0.3, low: 160, high: 600, peak: 0.5, q: 3.5, grainSeconds: [0.03, 0.09] });
    }
  }

  /** Something huge, far off: a slow, rough growl sinking a little. */
  private growl(time: number): void {
    const frequency = 38 + Math.random() * 8;
    growl(this.ctx, this.dreadBus, time, {
      frequency,
      glideTo: frequency * 0.85,
      roughness: 11 + Math.random() * 4,
      formants: [[260, 200], [520, 420]],
      breath: 0.5,
      attack: 1.4,
      decay: 3,
      peak: 0.6,
    });
  }
}

function level(ctx: BaseAudioContext, gain: number): GainNode {
  const node = ctx.createGain();
  node.gain.value = gain;
  return node;
}

function lowpass(ctx: BaseAudioContext, frequency: number): BiquadFilterNode {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  return filter;
}

/** A running oscillator. */
function oscillator(ctx: BaseAudioContext, frequency: number, type: OscillatorType = 'sine'): OscillatorNode {
  const node = ctx.createOscillator();
  node.type = type;
  node.frequency.value = frequency;
  node.start();
  return node;
}

function loop(ctx: BaseAudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(ctx.currentTime);
  return source;
}

/** Seconds of brown noise to loop; long enough that the repeat is not heard under the filter. */
const BROWN_NOISE_SECONDS = 6;

/** Brown (integrated, leaky) noise, tilted so its end meets its start: the loop has no click. */
function brownNoise(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * BROWN_NOISE_SECONDS);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.5;
  }
  const drift = data[length - 1]! - data[0]!;
  for (let i = 0; i < length; i++) data[i]! -= (drift * i) / (length - 1);
  return buffer;
}
