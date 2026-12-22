import { describe, expect, it } from 'vitest';
import { LEVEL_MARK_PULSE_SECONDS, selectedLevelMark } from './selectedLevelMark';

const occupied = (level: number) => ({ immuneCell: { level } });
const empty = { immuneCell: null };

describe('the Level shown in the selected Immune Cell', () => {
  it('shows nothing without a selected Slot or for an empty Slot', () => {
    expect(selectedLevelMark(null, false, 0)).toBeNull();
    expect(selectedLevelMark(empty, false, 0)).toBeNull();
  });

  it('shows the Level of the Immune Cell in the selected Slot, green normally', () => {
    const mark = selectedLevelMark(occupied(7), false, 0)!;
    expect(mark.text).toBe('7');
    expect(mark.tone).toBe('level');
  });

  it('turns gold when a Differentiation is available for the Immune Cell', () => {
    expect(selectedLevelMark(occupied(20), true, 0)!.tone).toBe('differentiation');
  });

  it('pulses gently: stays clearly visible and repeats every pulse', () => {
    const alphas: number[] = [];
    const scales: number[] = [];
    for (let i = 0; i < 40; i++) {
      const mark = selectedLevelMark(occupied(3), false, (i / 40) * LEVEL_MARK_PULSE_SECONDS)!;
      alphas.push(mark.alpha);
      scales.push(mark.scale);
    }
    expect(Math.min(...alphas)).toBeGreaterThanOrEqual(0.6);
    expect(Math.max(...alphas)).toBeLessThanOrEqual(1);
    expect(Math.max(...alphas) - Math.min(...alphas)).toBeGreaterThan(0.15);
    expect(Math.min(...scales)).toBeGreaterThanOrEqual(0.95);
    expect(Math.max(...scales)).toBeLessThanOrEqual(1.08);
    const at = (t: number) => selectedLevelMark(occupied(3), false, t)!;
    expect(at(0.3).alpha).toBeCloseTo(at(0.3 + LEVEL_MARK_PULSE_SECONDS).alpha);
  });
});
