import type { AudioCue } from './cues';

/**
 * Procedural recipes for each cue (docs/design/audio.md: Charakter): organic,
 * wet and visceral, the alien of biological horror (a hive, a creature), not of
 * space. Built from wet noise grains (`squelch`), a rough throat (`growl`) and
 * low thumps; no high gliding tones. Web Audio only, untested: the pure logic
 * lives in cues.ts, limiter.ts, heartbeat.ts and ambience.ts. `squelch` and
 * `growl` are shared with the ambient loop (ambienceSynth.ts).
 */
export interface SoundRecipe {
  /** How long the sound lasts, in seconds (for the voice limiter). */
  readonly duration: number;
  /** Sent to the (small) reverb too, for believable space. Off for frequent sounds, whose tails would smear into a wash. */
  readonly wet?: boolean;
  play(ctx: BaseAudioContext, destination: AudioNode, start: number): void;
}

/** Quiet enough for an exponential ramp to end on (it cannot reach 0). */
const SILENT = 0.0001;

interface Envelope {
  readonly attack: number;
  readonly decay: number;
  readonly peak: number;
  /** Seconds after `start` the attack begins. */
  readonly delay?: number;
}

/** A gain node shaped attack → exponential decay, connected to `destination`. */
function envelope(ctx: BaseAudioContext, destination: AudioNode, start: number, { attack, decay, peak, delay = 0 }: Envelope): GainNode {
  const gain = ctx.createGain();
  const begin = start + delay;
  gain.gain.setValueAtTime(SILENT, begin);
  gain.gain.exponentialRampToValueAtTime(peak, begin + attack);
  gain.gain.exponentialRampToValueAtTime(SILENT, begin + attack + decay);
  gain.connect(destination);
  return gain;
}

interface ToneOptions extends Envelope {
  readonly type?: OscillatorType;
  readonly frequency: number;
  /** Frequency at the end of the glide; none = steady. */
  readonly glideTo?: number;
  /** Glide length in seconds (defaults to the whole sound). */
  readonly glide?: number;
  readonly detune?: number;
}

function tone(ctx: BaseAudioContext, destination: AudioNode, start: number, options: ToneOptions): OscillatorNode {
  const { type = 'sine', frequency, glideTo, glide, detune = 0, delay = 0 } = options;
  const begin = start + delay;
  const end = begin + options.attack + options.decay;
  const oscillator = ctx.createOscillator();
  oscillator.type = type;
  oscillator.detune.value = detune;
  oscillator.frequency.setValueAtTime(frequency, begin);
  if (glideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(glideTo, begin + (glide ?? end - begin));
  oscillator.connect(envelope(ctx, destination, start, options));
  oscillator.start(begin);
  oscillator.stop(end + 0.05);
  return oscillator;
}

let noiseBuffer: AudioBuffer | null = null;

function whiteNoise(ctx: BaseAudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

interface NoiseOptions extends Envelope {
  readonly filter: BiquadFilterType;
  readonly frequency: number;
  readonly sweepTo?: number;
  readonly q?: number;
}

/** Filtered white noise, the filter optionally sweeping: breath, squelch, wash. */
function noise(ctx: BaseAudioContext, destination: AudioNode, start: number, options: NoiseOptions): void {
  const { filter: filterType, frequency, sweepTo, q = 1, delay = 0 } = options;
  const begin = start + delay;
  const end = begin + options.attack + options.decay;
  const source = ctx.createBufferSource();
  source.buffer = whiteNoise(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(frequency, begin);
  if (sweepTo !== undefined) filter.frequency.exponentialRampToValueAtTime(sweepTo, end);
  source.connect(filter).connect(envelope(ctx, destination, start, options));
  source.start(begin, Math.random() * 0.5);
  source.stop(end + 0.05);
}

/** A random factor in [1 − spread, 1 + spread], so repeated cues don't sound mechanical. */
const vary = (spread: number) => 1 + (Math.random() * 2 - 1) * spread;

interface SquelchOptions {
  /** Number of wet noise grains. */
  readonly grains: number;
  /** Grains start within this many seconds (after `delay`), denser at the beginning. */
  readonly spread: number;
  /** Band each grain's filter picks from, in Hz. */
  readonly low: number;
  readonly high: number;
  readonly peak: number;
  readonly q?: number;
  /** Shortest and longest grain, in seconds. */
  readonly grainSeconds?: readonly [number, number];
  readonly delay?: number;
}

/** Wet flesh: short bursts of narrow-band noise, each falling in pitch, at random moments. */
export function squelch(ctx: BaseAudioContext, destination: AudioNode, start: number, options: SquelchOptions): void {
  const { grains, spread, low, high, peak, q = 6, grainSeconds = [0.015, 0.045], delay = 0 } = options;
  for (let i = 0; i < grains; i++) {
    const frequency = low * (high / low) ** Math.random();
    noise(ctx, destination, start, {
      filter: 'bandpass',
      frequency,
      sweepTo: frequency * 0.55,
      q,
      attack: 0.002,
      decay: grainSeconds[0] + Math.random() * (grainSeconds[1] - grainSeconds[0]),
      peak: peak * (0.5 + 0.5 * Math.random()),
      delay: delay + spread * Math.random() ** 1.5,
    });
  }
}

interface GrowlOptions extends Envelope {
  /** Pitch of the throat, in Hz, and where it ends. */
  readonly frequency: number;
  readonly glideTo?: number;
  /** Rate of the rough flutter (amplitude modulation), in Hz. */
  readonly roughness: number;
  /** Formant bands (the creature's "vowel"): start and end frequency of each, in Hz. */
  readonly formants: readonly (readonly [number, number])[];
  /** Share of breathy noise mixed into the throat, 0–1. */
  readonly breath?: number;
}

/** A creature's throat: a rough, fluttering sawtooth (and breath) through moving formants. */
export function growl(ctx: BaseAudioContext, destination: AudioNode, start: number, options: GrowlOptions): void {
  const { frequency, glideTo, roughness, formants, breath = 0, delay = 0 } = options;
  const begin = start + delay;
  const end = begin + options.attack + options.decay;

  const throat = ctx.createGain();
  throat.gain.value = 0.55;
  const flutter = ctx.createOscillator();
  flutter.frequency.value = roughness;
  const flutterDepth = ctx.createGain();
  flutterDepth.gain.value = 0.45;
  flutter.connect(flutterDepth).connect(throat.gain);
  // The flutter rate drifts, so it reads as a living throat rather than a machine.
  const drift = ctx.createOscillator();
  drift.frequency.value = 2.3;
  const driftDepth = ctx.createGain();
  driftDepth.gain.value = roughness * 0.3;
  drift.connect(driftDepth).connect(flutter.frequency);

  const voice = ctx.createOscillator();
  voice.type = 'sawtooth';
  voice.frequency.setValueAtTime(frequency, begin);
  if (glideTo !== undefined) voice.frequency.exponentialRampToValueAtTime(glideTo, end);
  voice.connect(throat);

  const sources: AudioScheduledSourceNode[] = [flutter, drift, voice];
  if (breath > 0) {
    const air = ctx.createBufferSource();
    air.buffer = whiteNoise(ctx);
    air.loop = true;
    const airGain = ctx.createGain();
    airGain.gain.value = breath;
    air.connect(airGain).connect(throat);
    sources.push(air);
  }

  const out = envelope(ctx, destination, start, options);
  for (const [from, to] of formants) {
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 5;
    band.frequency.setValueAtTime(from, begin);
    band.frequency.exponentialRampToValueAtTime(to, end);
    throat.connect(band).connect(out);
  }
  for (const source of sources) {
    source.start(begin);
    source.stop(end + 0.05);
  }
}

/** A short, dull, wet impact: the start of a splat; a lower `brightness` (Hz) muffles its onset. */
function splat(ctx: BaseAudioContext, destination: AudioNode, start: number, peak: number, delay = 0, brightness = 2400): void {
  noise(ctx, destination, start, { filter: 'lowpass', frequency: brightness, sweepTo: 220, attack: 0.002, decay: 0.08, peak, delay });
  tone(ctx, destination, start, { type: 'triangle', frequency: 140, glideTo: 55, attack: 0.002, decay: 0.07, peak: peak * 0.6, delay });
}

export const soundRecipes: Readonly<Record<AudioCue, SoundRecipe>> = {
  // A Pathogen bursting: a wet, slightly hollow splat (a muffled onset over a short resonance, like a burst cavity) with a spray of squelching grains.
  pathogenDestroyed: {
    duration: 0.2,
    play(ctx, out, t) {
      const size = vary(0.2);
      splat(ctx, out, t, 0.32 * size, 0, 1700);
      noise(ctx, out, t, { filter: 'bandpass', frequency: 340 / size, sweepTo: 240 / size, q: 7, attack: 0.004, decay: 0.12, peak: 0.75 });
      squelch(ctx, out, t, { grains: 5, spread: 0.09, low: 450 / size, high: 1700 / size, peak: 0.19 });
    },
  },
  // Settling into the tissue: a short suck, then a soft plop with a little squish.
  immuneCellPlaced: {
    duration: 0.4,
    wet: true,
    play(ctx, out, t) {
      noise(ctx, out, t, { filter: 'bandpass', frequency: 250, sweepTo: 1100, q: 3, attack: 0.06, decay: 0.1, peak: 0.13 });
      tone(ctx, out, t, { frequency: 160, glideTo: 90, attack: 0.004, decay: 0.14, peak: 0.25, delay: 0.08 });
      squelch(ctx, out, t, { grains: 3, spread: 0.1, low: 300, high: 900, peak: 0.1, q: 5, delay: 0.08 });
    },
  },
  // Absorbing: a low gulp.
  levelPurchased: {
    duration: 0.22,
    play(ctx, out, t) {
      const pitch = vary(0.06);
      noise(ctx, out, t, { filter: 'bandpass', frequency: 350 * pitch, sweepTo: 800 * pitch, q: 8, attack: 0.01, decay: 0.12, peak: 0.22 });
      tone(ctx, out, t, { frequency: 120 * pitch, glideTo: 170 * pitch, attack: 0.006, decay: 0.1, peak: 0.25 });
      squelch(ctx, out, t, { grains: 2, spread: 0.05, low: 600, high: 1400, peak: 0.1, delay: 0.04 });
    },
  },
  // A growth spurt: the flesh swells with a short throaty stretch and a burst of squelches.
  milestoneReached: {
    duration: 0.8,
    wet: true,
    play(ctx, out, t) {
      tone(ctx, out, t, { frequency: 110, glideTo: 70, attack: 0.005, decay: 0.15, peak: 0.3 });
      growl(ctx, out, t, { frequency: 70, glideTo: 95, roughness: 22, formants: [[300, 700], [900, 1300]], breath: 0.3, attack: 0.08, decay: 0.5, peak: 0.28 });
      squelch(ctx, out, t, { grains: 8, spread: 0.35, low: 400, high: 1600, peak: 0.16 });
    },
  },
  // Metamorphosis: tissue stretching and tearing in a cocoon, ending in a wet pop.
  differentiation: {
    duration: 1,
    wet: true,
    play(ctx, out, t) {
      squelch(ctx, out, t, { grains: 18, spread: 0.8, low: 250, high: 1800, peak: 0.19 });
      growl(ctx, out, t, { frequency: 55, glideTo: 85, roughness: 18, formants: [[280, 750], [700, 1200]], breath: 0.4, attack: 0.3, decay: 0.55, peak: 0.32 });
      splat(ctx, out, t, 0.37, 0.75);
    },
  },
  // Deflating: a sinking, gurgling collapse of the cell.
  apoptosis: {
    duration: 0.6,
    wet: true,
    play(ctx, out, t) {
      noise(ctx, out, t, { filter: 'lowpass', frequency: 900, sweepTo: 150, attack: 0.02, decay: 0.5, peak: 0.2 });
      tone(ctx, out, t, { frequency: 140, glideTo: 60, attack: 0.01, decay: 0.4, peak: 0.15 });
      squelch(ctx, out, t, { grains: 6, spread: 0.45, low: 150, high: 500, peak: 0.14, q: 4, grainSeconds: [0.03, 0.08] });
    },
  },
  // Something shifting in the flesh: low gurgling, a guttural rumble and a faint chitter.
  mutation: {
    duration: 1.4,
    wet: true,
    play(ctx, out, t) {
      squelch(ctx, out, t, { grains: 14, spread: 1.1, low: 200, high: 700, peak: 0.32, q: 7, grainSeconds: [0.03, 0.09] });
      growl(ctx, out, t, { frequency: 48, glideTo: 42, roughness: 30, formants: [[250, 400], [600, 900]], breath: 0.5, attack: 0.25, decay: 1, peak: 0.48 });
      squelch(ctx, out, t, { grains: 8, spread: 0.3, low: 2500, high: 4500, peak: 0.1, q: 12, grainSeconds: [0.006, 0.012], delay: 0.2 });
    },
  },
  // Something huge arriving: a roar closing from "ah" to "oo", a sub rumble, wet movement and a hiss.
  bossWave: {
    duration: 2.8,
    wet: true,
    play(ctx, out, t) {
      growl(ctx, out, t, { frequency: 62, glideTo: 44, roughness: 26, formants: [[650, 320], [1100, 800]], breath: 0.6, attack: 0.35, decay: 2.2, peak: 0.42 });
      tone(ctx, out, t, { frequency: 41, attack: 0.5, decay: 2, peak: 0.3 });
      squelch(ctx, out, t, { grains: 10, spread: 1.5, low: 200, high: 900, peak: 0.15, grainSeconds: [0.03, 0.08] });
      noise(ctx, out, t, { filter: 'highpass', frequency: 3500, q: 0.7, attack: 0.6, decay: 1.2, peak: 0.07, delay: 0.9 });
    },
  },
  // The boss dies: a big splat, a falling death groan, then a long exhale.
  bossDefeated: {
    duration: 2,
    wet: true,
    play(ctx, out, t) {
      splat(ctx, out, t, 0.4);
      squelch(ctx, out, t, { grains: 12, spread: 0.5, low: 300, high: 2000, peak: 0.2 });
      growl(ctx, out, t, { frequency: 70, glideTo: 32, roughness: 20, formants: [[600, 250], [1000, 600]], breath: 0.5, attack: 0.05, decay: 1.4, peak: 0.34 });
      noise(ctx, out, t, { filter: 'lowpass', frequency: 1200, sweepTo: 300, attack: 0.2, decay: 0.9, peak: 0.1, delay: 0.9 });
    },
  },
  // Cardiac arrest: the heartbeat stops and a bedside monitor's flatline tone holds, then fades.
  collapse: {
    duration: 3.2,
    play(ctx, out, t) {
      const flatline = ctx.createOscillator();
      flatline.frequency.value = 960;
      const gain = ctx.createGain();
      const begin = t + 0.35;
      gain.gain.setValueAtTime(SILENT, t);
      gain.gain.setValueAtTime(SILENT, begin);
      gain.gain.exponentialRampToValueAtTime(0.08, begin + 0.02);
      gain.gain.setValueAtTime(0.08, begin + 2.2);
      gain.gain.exponentialRampToValueAtTime(SILENT, begin + 2.8);
      flatline.connect(gain).connect(out);
      flatline.start(t);
      flatline.stop(begin + 2.9);
    },
  },
  // The body heats up: a deep swelling breath and a rush of blood rising for ~1 s, then a muffled hot exhale.
  feverCast: {
    duration: 1.5,
    wet: true,
    play(ctx, out, t) {
      noise(ctx, out, t, { filter: 'lowpass', frequency: 180, sweepTo: 1300, q: 1.5, attack: 0.95, decay: 0.3, peak: 0.2 });
      tone(ctx, out, t, { type: 'triangle', frequency: 48, glideTo: 82, glide: 1, attack: 0.9, decay: 0.45, peak: 0.26 });
      squelch(ctx, out, t, { grains: 7, spread: 0.9, low: 180, high: 520, peak: 0.12, q: 4, grainSeconds: [0.04, 0.09], delay: 0.15 });
      growl(ctx, out, t, { frequency: 58, glideTo: 46, roughness: 14, formants: [[520, 300], [900, 650]], breath: 0.9, attack: 0.04, decay: 0.5, peak: 0.2, delay: 0.92 });
      noise(ctx, out, t, { filter: 'lowpass', frequency: 1400, sweepTo: 300, attack: 0.04, decay: 0.5, peak: 0.12, delay: 0.92 });
    },
  },
  // Swelling: three pressure pulses, each stronger, tissue stretching wetly, fading into a dull throb.
  inflammationCast: {
    duration: 1.8,
    wet: true,
    play(ctx, out, t) {
      [0.24, 0.32, 0.42].forEach((peak, index) => {
        const delay = index * 0.32;
        tone(ctx, out, t, { frequency: 72, glideTo: 44, attack: 0.012, decay: 0.22, peak, delay });
        noise(ctx, out, t, { filter: 'lowpass', frequency: 500, sweepTo: 120, attack: 0.01, decay: 0.16, peak: peak * 0.5, delay });
      });
      growl(ctx, out, t, { frequency: 44, glideTo: 60, roughness: 12, formants: [[250, 520], [600, 950]], breath: 0.35, attack: 0.5, decay: 0.55, peak: 0.16, delay: 0.05 });
      squelch(ctx, out, t, { grains: 12, spread: 0.95, low: 220, high: 900, peak: 0.13, q: 5, grainSeconds: [0.03, 0.08], delay: 0.05 });
      for (const [delay, peak] of [[1.12, 0.2], [1.45, 0.11]] as const) {
        tone(ctx, out, t, { frequency: 60, glideTo: 42, attack: 0.02, decay: 0.25, peak, delay });
      }
    },
  },
  // A jab: a short, sharp prick (the one "cleaner" sound, like a needle), then a wet injection and slow absorption.
  vaccinationCast: {
    duration: 1.2,
    wet: true,
    play(ctx, out, t) {
      noise(ctx, out, t, { filter: 'highpass', frequency: 4500, q: 0.8, attack: 0.001, decay: 0.02, peak: 0.16 });
      tone(ctx, out, t, { frequency: 2300, attack: 0.001, decay: 0.035, peak: 0.05 });
      noise(ctx, out, t, { filter: 'bandpass', frequency: 450, sweepTo: 1300, q: 4, attack: 0.03, decay: 0.24, peak: 0.15, delay: 0.07 });
      squelch(ctx, out, t, { grains: 6, spread: 0.25, low: 350, high: 1200, peak: 0.1, q: 5, delay: 0.08 });
      tone(ctx, out, t, { frequency: 130, glideTo: 75, attack: 0.04, decay: 0.55, peak: 0.13, delay: 0.32 });
      noise(ctx, out, t, { filter: 'lowpass', frequency: 650, sweepTo: 140, attack: 0.06, decay: 0.6, peak: 0.08, delay: 0.38 });
    },
  },
};

/**
 * One heartbeat, "lub-dub", scaled by `gain` (0–1). A low thump with a
 * triangle overtone, so it is heard on laptop speakers too. The "dub" follows
 * closer as the pulse races.
 */
export function playHeartbeat(ctx: BaseAudioContext, out: AudioNode, t: number, gain: number, bpm: number): void {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  filter.connect(out);
  const gap = Math.min(0.16, (60 / bpm) * 0.32);
  for (const [offset, pitch, level] of [[0, 1, 1], [gap, 1.18, 0.65]] as const) {
    tone(ctx, filter, t, { frequency: 78 * pitch, glideTo: 46 * pitch, attack: 0.008, decay: 0.15, peak: 0.6 * gain * level, delay: offset });
    tone(ctx, filter, t, { type: 'triangle', frequency: 150 * pitch, glideTo: 95 * pitch, attack: 0.006, decay: 0.09, peak: 0.22 * gain * level, delay: offset });
    noise(ctx, filter, t, { filter: 'lowpass', frequency: 260, attack: 0.004, decay: 0.06, peak: 0.18 * gain * level, delay: offset });
  }
}
