import { describe, expect, it } from 'vitest';
import { createDifferentiationMarkers, DIFFERENTIATION_PULSE_SECONDS } from './differentiationMarker';

const open = (id: number) => ({ id, canDifferentiate: true });
const closed = (id: number) => ({ id, canDifferentiate: false });

describe('Differentiation marker on the battlefield', () => {
  it('pulses briefly when the choice opens, then leaves only the quiet diamond while it stays open', () => {
    const markers = createDifferentiationMarkers();
    expect(markers.update([closed(1)], 10).get(1)).toBeUndefined();
    expect(markers.update([open(1)], 20).get(1)).toEqual({ ring: 1 });
    expect(markers.update([open(1)], 21).get(1)!.ring).toBeGreaterThan(0);
    expect(markers.update([open(1)], 20 + DIFFERENTIATION_PULSE_SECONDS).get(1)).toEqual({ ring: 0 });
    expect(markers.update([open(1)], 200).get(1)).toEqual({ ring: 0 });
  });

  it('disappears once the Immune Cell is differentiated or gone', () => {
    const markers = createDifferentiationMarkers();
    markers.update([open(1), open(2)], 5);
    const next = markers.update([closed(1)], 6);
    expect(next.get(1)).toBeUndefined();
    expect(next.get(2)).toBeUndefined();
  });

  it('times each Immune Cell from its own opening, by Run time (no pulse progress while paused)', () => {
    const markers = createDifferentiationMarkers();
    markers.update([open(1)], 0);
    expect(markers.update([open(1)], 0).get(1)).toEqual({ ring: 1 });
    const later = markers.update([open(1), open(2)], 2.5);
    expect(later.get(2)).toEqual({ ring: 1 });
    expect(later.get(1)!.ring).toBeLessThan(1);
  });

  it('pulses again in a new Run, even for a reused Immune Cell id', () => {
    const markers = createDifferentiationMarkers();
    markers.update([open(1)], 50);
    markers.update([open(1)], 60);
    expect(markers.update([open(1)], 4).get(1)).toEqual({ ring: 1 });
  });
});
