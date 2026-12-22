import { soundRecipes } from './sounds';

/**
 * The ambient loop's target parameters (docs/design/audio.md: M5-4: ambientní
 * loop). Pure: the engine glides its Web Audio parameters towards them.
 */

/** Which screen is shown: the Run, the Run End summary over it, or the Memory Tree between Runs. */
export type AmbienceScreen = 'run' | 'runEnd' | 'memoryTree';

export interface AmbienceState {
  readonly screen: AmbienceScreen;
  readonly paused: boolean;
  readonly bossOnBattlefield: boolean;
  readonly pathogensOnBattlefield: number;
  /** Real seconds since the last Collapse; null if none (or long enough ago not to matter). */
  readonly secondsSinceCollapse: number | null;
}

/** Each 0–1. */
export interface AmbienceParams {
  /** Level relative to the loop's full level. */
  readonly gain: number;
  /** How open the low-pass filter is: 1 the usual, lower darker. */
  readonly brightness: number;
  /** How much the body thickens with Pathogens: a busier murmur, more bubbling. */
  readonly thickness: number;
  /** Share of the low, menacing growl of a Boss Wave. */
  readonly dread: number;
}

/** Level while paused. */
const PAUSED_GAIN = 0.5;
/**
 * Pathogens on the battlefield at which the thickening reaches 1 − 1/e (63 %);
 * it saturates exponentially, so around 150 it is near its maximum (95 %).
 */
const THICKENING_PATHOGENS = 50;
/** Filter opening while a boss is on the battlefield: the body goes dark. */
const BOSS_BRIGHTNESS = 0.45;

/** After a Collapse the loop waits for the flatline to fade… */
const FLATLINE_SECONDS = soundRecipes.collapse.duration;
/** …then returns over this many seconds. */
export const AMBIENCE_RETURN_SECONDS = 8;

/** The loop between battles: breathing and bubbling only. */
const CALM: AmbienceParams = { gain: 1, brightness: 1, thickness: 0, dread: 0 };

/**
 * Where the loop should head for the given state. The Run reacts (pause halves
 * the level, Pathogens thicken it, a boss darkens it and adds dread); the
 * Memory Tree and the Run End play the calm version. After a Collapse it is
 * silent until the flatline fades, then the calm version creeps back.
 */
export function ambienceTarget(state: AmbienceState): AmbienceParams {
  const { secondsSinceCollapse } = state;
  if (secondsSinceCollapse !== null && secondsSinceCollapse < FLATLINE_SECONDS + AMBIENCE_RETURN_SECONDS) {
    // Eased in, so the return creeps up rather than switching on.
    const returned = Math.max(0, secondsSinceCollapse - FLATLINE_SECONDS) / AMBIENCE_RETURN_SECONDS;
    return { ...CALM, gain: returned * returned };
  }
  if (state.screen !== 'run') return CALM;
  const boss = state.bossOnBattlefield;
  return {
    gain: state.paused ? PAUSED_GAIN : 1,
    brightness: boss ? BOSS_BRIGHTNESS : 1,
    thickness: 1 - Math.exp(-state.pathogensOnBattlefield / THICKENING_PATHOGENS),
    dread: boss ? 1 : 0,
  };
}

/**
 * Random moments for the loop's occasional sounds (distant bubbling, the
 * dread growl), a little ahead of the audio clock (`lookaheadSeconds`). Gaps
 * vary from half to one and a half of the mean interval. After a stall (a tab
 * in the background) it skips what was missed instead of bursting.
 */
export class RandomEventScheduler {
  private next: number | null = null;

  constructor(
    private readonly lookaheadSeconds: number,
    private readonly random: () => number = Math.random,
  ) {}

  /** Event times (audio clock seconds) to schedule now; none while `meanIntervalSeconds` is null. */
  update(nowSeconds: number, meanIntervalSeconds: number | null): number[] {
    if (meanIntervalSeconds === null) {
      this.next = null;
      return [];
    }
    if (this.next === null || this.next < nowSeconds) this.next = nowSeconds + this.gap(meanIntervalSeconds);
    const events: number[] = [];
    while (this.next < nowSeconds + this.lookaheadSeconds) {
      events.push(this.next);
      this.next += this.gap(meanIntervalSeconds);
    }
    return events;
  }

  private gap(meanIntervalSeconds: number): number {
    return meanIntervalSeconds * (0.5 + this.random());
  }
}
