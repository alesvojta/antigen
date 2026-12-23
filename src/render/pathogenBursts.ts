// Pure logic of the burst of a destroyed Pathogen (no Pixi), so it can be unit-tested.
import type { PathogenTypeId } from '../data/config';
import { idUnit } from './geometry';
import { palette } from './palette';

/** How long a Pathogen's burst lasts, in game seconds (it freezes with the game while paused). */
const BURST_SECONDS = 0.3;
/** A boss bursts a little longer. */
const BOSS_BURST_SECONDS = 0.5;
/** A Pathogen tears into 3 or 4 droplets (from its id), a boss into this many. */
const DROPLET_MIN_COUNT = 3;
const BOSS_DROPLET_COUNT = 7;
/** The most droplets any burst has (for pooling). */
export const MAX_BURST_DROPLETS = BOSS_DROPLET_COUNT;
/** Each droplet's direction strays at most this far (radians, either way) from an even spread. */
const DROPLET_ANGLE_JITTER = 0.35;
/** Droplets start just inside the membrane (fraction of the Pathogen's radius)… */
const DROPLET_START_REACH = 0.5;
/** …and stop between these multiples of the radius (per droplet, from the Pathogen id). */
const DROPLET_MIN_REACH = 1;
const DROPLET_MAX_REACH = 1.45;
/** Droplet radius at the start of the burst, as a share of the Pathogen's radius, but never below the minimum (world units). */
const DROPLET_SIZE = 0.26;
const DROPLET_MIN_SIZE = 1.3;
/** Droplets shrink to this share of their size by the end of the burst. */
const DROPLET_END_SIZE = 0.3;
/** Opacity of a droplet as it leaves the membrane. */
const DROPLET_ALPHA = 0.8;

/** The membrane ring flashes at the Pathogen's radius, widens to this multiple of it… */
const RING_END_REACH = 1.3;
/** …over this share of the burst, from this opacity to nothing. */
const RING_SHARE = 0.4;
const RING_ALPHA = 0.3;

/**
 * Thinning in a dense swarm (like the swarm thinning of the sound, src/audio/mix.ts):
 * destructions are counted over this many game seconds…
 */
export const BURST_THINNING_WINDOW_SECONDS = 0.5;
/** …the first this many in the window all burst, then each further one with probability FULL / count (from its id). */
const BURST_THINNING_FULL_COUNT = 8;
/** Destructions remembered for the window; beyond this the count saturates (bursts are rare enough by then). */
const BURST_THINNING_MEMORY = 256;

/** At most this many bursts play at once; a boss bursts regardless. */
export const MAX_ACTIVE_BURSTS = 40;

/** Droplets take the colour of the Pathogen Type's body, the ring that of its membrane. */
export const burstColors: Readonly<Record<PathogenTypeId, { readonly droplet: number; readonly ring: number }>> = {
  streptococcus: { droplet: palette.streptococcus, ring: palette.streptococcusMembrane },
  influenza: { droplet: palette.influenza, ring: palette.influenzaSpike },
  candida: { droplet: palette.candida, ring: palette.candidaMembrane },
  candidaSpore: { droplet: palette.candida, ring: palette.candidaMembrane },
  schistosoma: { droplet: palette.schistosoma, ring: palette.schistosomaMembrane },
};

/** What bursts: the destroyed Pathogen as last drawn. */
export interface BurstPathogen {
  readonly id: number;
  /** Radius of its Pathogen Type (world units). */
  readonly radius: number;
  readonly boss: boolean;
}

/** One droplet at one moment, relative to the Pathogen's last position; `scale` is the droplet radius (world units). */
export interface BurstDroplet {
  x: number;
  y: number;
  scale: number;
  alpha: number;
}

/** The membrane ring at one moment: radius (world units) and opacity. */
export interface BurstRing {
  radius: number;
  alpha: number;
}

export function burstSeconds(pathogen: BurstPathogen): number {
  return pathogen.boss ? BOSS_BURST_SECONDS : BURST_SECONDS;
}

/** How many droplets the Pathogen tears into. */
export function burstDropletCount(pathogen: BurstPathogen): number {
  if (pathogen.boss) return BOSS_DROPLET_COUNT;
  return DROPLET_MIN_COUNT + (idUnit(pathogen.id, 199) < 0.5 ? 1 : 0);
}

/** Droplet `index` of the burst, `age` game seconds after the Pathogen was destroyed; written into `out` (no allocation per frame). */
export function burstDroplet(pathogen: BurstPathogen, index: number, age: number, out: BurstDroplet): void {
  const progress = Math.min(Math.max(age / burstSeconds(pathogen), 0), 1);
  // Ease out: the droplets pop off the membrane, then slow down.
  const eased = 1 - (1 - progress) ** 2;
  const angle =
    idUnit(pathogen.id, 200) * Math.PI * 2 +
    (index / burstDropletCount(pathogen)) * Math.PI * 2 +
    (idUnit(pathogen.id, 201 + index) * 2 - 1) * DROPLET_ANGLE_JITTER;
  const reach = DROPLET_MIN_REACH + (DROPLET_MAX_REACH - DROPLET_MIN_REACH) * idUnit(pathogen.id, 220 + index);
  const distance = pathogen.radius * (DROPLET_START_REACH + (reach - DROPLET_START_REACH) * eased);
  out.x = Math.cos(angle) * distance;
  out.y = Math.sin(angle) * distance;
  out.scale = Math.max(pathogen.radius * DROPLET_SIZE, DROPLET_MIN_SIZE) * (1 - (1 - DROPLET_END_SIZE) * progress);
  out.alpha = DROPLET_ALPHA * (1 - progress) ** 1.5;
}

/** The membrane ring `age` game seconds after the Pathogen was destroyed; written into `out`. */
export function burstRing(pathogen: BurstPathogen, age: number, out: BurstRing): void {
  const progress = Math.min(Math.max(age / (burstSeconds(pathogen) * RING_SHARE), 0), 1);
  out.radius = pathogen.radius * (1 + (RING_END_REACH - 1) * (1 - (1 - progress) ** 2));
  out.alpha = RING_ALPHA * (1 - progress);
}

/**
 * Decides which destroyed Pathogens burst: everyone while few are destroyed,
 * a deterministic share (from the Pathogen id, never Math.random) once a swarm
 * falls at once. Destruction times live in a fixed ring buffer (no allocation).
 */
export class BurstThinning {
  private readonly times = new Float64Array(BURST_THINNING_MEMORY);
  private start = 0;
  private count = 0;

  /** Forgets every destruction (a new Run restarts its clock). */
  reset(): void {
    this.start = 0;
    this.count = 0;
  }

  /** Records the destruction of `pathogen` at `nowSeconds` (game time), with `activeBursts` playing; whether it bursts. */
  admit(pathogen: BurstPathogen, nowSeconds: number, activeBursts: number): boolean {
    while (this.count > 0 && this.times[this.start]! <= nowSeconds - BURST_THINNING_WINDOW_SECONDS) {
      this.start = (this.start + 1) % BURST_THINNING_MEMORY;
      this.count--;
    }
    if (this.count === BURST_THINNING_MEMORY) {
      this.start = (this.start + 1) % BURST_THINNING_MEMORY;
      this.count--;
    }
    this.times[(this.start + this.count) % BURST_THINNING_MEMORY] = nowSeconds;
    this.count++;
    if (pathogen.boss) return true;
    if (activeBursts >= MAX_ACTIVE_BURSTS) return false;
    if (this.count <= BURST_THINNING_FULL_COUNT) return true;
    return idUnit(pathogen.id, 230) < BURST_THINNING_FULL_COUNT / this.count;
  }
}
