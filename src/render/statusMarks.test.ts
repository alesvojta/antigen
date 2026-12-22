import { describe, expect, it } from 'vitest';
import { statusMarkRim, statusMarks } from './statusMarks';

const healthy = { slow: null, opsonization: null, degranulation: null };
const status = (secondsLeft: number) => ({ strength: 0.5, secondsLeft, source: 'neutrophil' as const });

describe('status marks over a Pathogen', () => {
  it('shows no mark on a Pathogen without statuses', () => {
    expect(statusMarks(healthy)).toEqual({ slow: null, opsonization: null, degranulation: null });
  });

  it('shows an Opsonized mark, fully opaque until its last half second', () => {
    const marks = statusMarks({ ...healthy, opsonization: status(3) });
    expect(marks.opsonization).toEqual({ alpha: 1 });
    expect(marks.slow).toBeNull();
    expect(statusMarks({ ...healthy, opsonization: status(0.25) }).opsonization!.alpha).toBeCloseTo(0.5);
  });

  it('marks Slow and Degranulation alongside Opsonization, each fading over its own last moments', () => {
    const marks = statusMarks({ slow: status(0.15), opsonization: status(2), degranulation: status(0.2) });
    expect(marks.slow!.alpha).toBeCloseTo(0.5);
    expect(marks.opsonization!.alpha).toBe(1);
    expect(marks.degranulation!.alpha).toBeCloseTo(0.5);
  });

  it('puts the marks on the rim of the Pathogen', () => {
    expect(statusMarkRim(16)).toBe(16);
    expect(statusMarkRim(26)).toBe(26);
  });

  it('keeps the marks of tiny Pathogens (Influenza, Candida Spore) large enough to read', () => {
    expect(statusMarkRim(6)).toBe(7.5);
    expect(statusMarkRim(5)).toBe(7.5);
  });
});
