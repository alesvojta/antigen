import { describe, expect, it } from 'vitest';
import { bossHpBar, BOSS_REGENERATION_PREVIEW_SECONDS } from './bossHpBar';

const boss = { regenerationFractionPerSecond: 0.02 };
const opsonized = { strength: 0.2, secondsLeft: 3 };
const pathogen = (hp: number, opsonization: typeof opsonized | null = null) => ({ hp, maxHp: 100, opsonization });

describe('boss HP bar', () => {
  it('shows the HP fraction, without a mark at full HP', () => {
    expect(bossHpBar(pathogen(100), boss, 0)).toEqual({ fraction: 1, regeneration: null, mark: null });
  });

  it('while regenerating: a paler stretch spreads from the end of the red part, and a "+" mark', () => {
    const early = bossHpBar(pathogen(40), boss, 0.1);
    const late = bossHpBar(pathogen(40), boss, BOSS_REGENERATION_PREVIEW_SECONDS - 0.1);
    expect(early.fraction).toBe(0.4);
    expect(early.mark).toBe('regenerating');
    expect(early.regeneration!.from).toBe(0.4);
    expect(late.regeneration!.from).toBe(0.4);
    expect(late.regeneration!.to).toBeGreaterThan(early.regeneration!.to);
    // At most what it regenerates over the preview time.
    expect(late.regeneration!.to).toBeLessThanOrEqual(0.4 + 0.02 * BOSS_REGENERATION_PREVIEW_SECONDS + 1e-9);
  });

  it('never spreads the paler stretch beyond full HP', () => {
    expect(bossHpBar(pathogen(99.5), boss, BOSS_REGENERATION_PREVIEW_SECONDS * 0.99).regeneration!.to).toBeLessThanOrEqual(1);
  });

  it('while Opsonized: the regeneration stops, the mark is an antibody Y', () => {
    expect(bossHpBar(pathogen(40, opsonized), boss, 0.5)).toEqual({ fraction: 0.4, regeneration: null, mark: 'opsonized' });
    expect(bossHpBar(pathogen(100, opsonized), boss, 0.5).mark).toBe('opsonized');
  });

  it('clamps a destroyed boss to an empty bar', () => {
    expect(bossHpBar(pathogen(-5), boss, 0).fraction).toBe(0);
  });
});
