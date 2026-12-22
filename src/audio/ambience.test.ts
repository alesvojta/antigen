import { describe, expect, it } from 'vitest';
import { AMBIENCE_RETURN_SECONDS, ambienceTarget, RandomEventScheduler, type AmbienceState } from './ambience';
import { soundRecipes } from './sounds';

const state = (overrides: Partial<AmbienceState> = {}): AmbienceState => ({
  screen: 'run',
  paused: false,
  bossOnBattlefield: false,
  pathogensOnBattlefield: 0,
  secondsSinceCollapse: null,
  ...overrides,
});

describe('ambienceTarget', () => {
  it('plays the calm version on an empty battlefield: full level, open filter, no thickening, no dread', () => {
    expect(ambienceTarget(state())).toEqual({ gain: 1, brightness: 1, thickness: 0, dread: 0 });
  });

  it('halves the level while paused, keeping the rest', () => {
    const playing = ambienceTarget(state({ pathogensOnBattlefield: 60, bossOnBattlefield: true }));
    const paused = ambienceTarget(state({ pathogensOnBattlefield: 60, bossOnBattlefield: true, paused: true }));
    expect(paused).toEqual({ ...playing, gain: 0.5 });
  });

  it('thickens smoothly with Pathogens on the battlefield, saturating near the maximum around 150', () => {
    const thickness = (pathogensOnBattlefield: number) => ambienceTarget(state({ pathogensOnBattlefield })).thickness;
    expect(thickness(0)).toBe(0);
    expect(thickness(10)).toBeGreaterThan(0);
    expect(thickness(10)).toBeLessThan(0.3);
    expect(thickness(50)).toBeGreaterThan(thickness(10));
    expect(thickness(150)).toBeGreaterThan(0.9);
    expect(thickness(400)).toBeGreaterThan(thickness(150));
    expect(thickness(400)).toBeLessThanOrEqual(1);
    // Saturating: the first 50 Pathogens thicken more than the next 50.
    expect(thickness(50) - thickness(0)).toBeGreaterThan(thickness(100) - thickness(50));
  });

  it('darkens and adds the dread growl while a boss is on the battlefield', () => {
    const boss = ambienceTarget(state({ bossOnBattlefield: true }));
    expect(boss.brightness).toBeLessThan(0.7);
    expect(boss.dread).toBe(1);
    expect(boss.gain).toBe(1);
  });

  it.each(['memoryTree', 'runEnd'] as const)('plays the calm version without reactions on %s', (screen) => {
    // The Run waiting behind the Memory Tree is paused, and the Run End leaves its Pathogens and boss on the battlefield.
    const busy = state({ screen, paused: true, bossOnBattlefield: true, pathogensOnBattlefield: 200 });
    expect(ambienceTarget(busy)).toEqual(ambienceTarget(state()));
  });

  describe('after a Collapse', () => {
    const flatline = soundRecipes.collapse.duration;
    const gainAt = (secondsSinceCollapse: number, screen: AmbienceState['screen'] = 'runEnd') =>
      ambienceTarget(state({ screen, secondsSinceCollapse })).gain;

    it('stays silent until the flatline has faded, whichever screen is shown', () => {
      expect(gainAt(0)).toBe(0);
      expect(gainAt(flatline - 0.01)).toBe(0);
      expect(gainAt(1, 'memoryTree')).toBe(0);
    });

    it('then brings the calm version back gradually', () => {
      const early = gainAt(flatline + AMBIENCE_RETURN_SECONDS * 0.25);
      const late = gainAt(flatline + AMBIENCE_RETURN_SECONDS * 0.75);
      expect(early).toBeGreaterThan(0);
      expect(late).toBeGreaterThan(early);
      expect(late).toBeLessThan(1);
      expect(ambienceTarget(state({ screen: 'runEnd', secondsSinceCollapse: flatline + AMBIENCE_RETURN_SECONDS }))).toEqual(
        ambienceTarget(state({ screen: 'runEnd' })),
      );
    });
  });
});

describe('RandomEventScheduler', () => {
  /** Always the middle of the range: every gap is exactly the mean interval. */
  const middle = () => 0.5;

  it('schedules nothing while off', () => {
    const scheduler = new RandomEventScheduler(1, middle);
    expect(scheduler.update(0, null)).toEqual([]);
    expect(scheduler.update(10, null)).toEqual([]);
  });

  it('waits a gap before the first event, then hands each event out once, within the lookahead', () => {
    const scheduler = new RandomEventScheduler(1, middle);
    expect(scheduler.update(0, 5)).toEqual([]);
    expect(scheduler.update(3.9, 5)).toEqual([]);
    expect(scheduler.update(4.2, 5)).toEqual([5]);
    expect(scheduler.update(4.5, 5)).toEqual([]);
    expect(scheduler.update(9.1, 5)).toEqual([10]);
  });

  it('varies the gaps around the mean interval', () => {
    const randoms = [0, 1];
    const scheduler = new RandomEventScheduler(100, () => randoms.shift() ?? 0.5);
    const [first, second] = scheduler.update(0, 4);
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(4);
    expect(second! - first!).toBeGreaterThan(4);
  });

  it('does not catch up after a stall (a tab in the background): no burst, the next event is a fresh gap ahead', () => {
    const scheduler = new RandomEventScheduler(1, middle);
    scheduler.update(0, 2);
    expect(scheduler.update(60, 2)).toEqual([]);
    expect(scheduler.update(61.5, 2)).toEqual([62]);
  });

  it('starts afresh after being off', () => {
    const scheduler = new RandomEventScheduler(1, middle);
    scheduler.update(0, 2);
    scheduler.update(1, null);
    expect(scheduler.update(1.5, 2)).toEqual([]);
    expect(scheduler.update(2.6, 2)).toEqual([3.5]);
  });
});
