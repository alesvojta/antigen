import { describe, expect, it } from 'vitest';
import { defaultFloatingWindows } from '../save';
import { anyWindowMoved, availableFloatingWindows, resetWindowPlacements } from './settingsView';

describe('availableFloatingWindows', () => {
  it('offers the Pathogen legend from the first Run and the damage overview only once Mutation runs', () => {
    expect(availableFloatingWindows({ mutationEnabled: false })).toEqual(['pathogenLegend']);
    expect(availableFloatingWindows({ mutationEnabled: true })).toEqual(['pathogenLegend', 'damage']);
  });
});

describe('resetWindowPlacements', () => {
  it('returns moved windows to their default place, keeping them collapsed or hidden', () => {
    const moved = {
      damage: { corner: 'topRight', offsetX: 40, offsetY: 5, collapsed: true, visible: true },
      pathogenLegend: { corner: 'bottomRight', offsetX: 3, offsetY: 7, collapsed: false, visible: false },
    } as const;
    expect(anyWindowMoved(moved)).toBe(true);
    const reset = resetWindowPlacements(moved);
    expect(reset).toEqual({
      damage: { ...defaultFloatingWindows.damage, collapsed: true },
      pathogenLegend: { ...defaultFloatingWindows.pathogenLegend, visible: false },
    });
    expect(anyWindowMoved(reset)).toBe(false);
  });
});
