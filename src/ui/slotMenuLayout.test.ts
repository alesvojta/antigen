import { describe, expect, it } from 'vitest';
import { slotMenuPlacement } from './slotMenuLayout';

const area = { width: 1000, height: 900 };
const base = { anchor: { x: 500, y: 400 }, side: 'right' as const, offset: 20, menuHeight: 200, minMenuWidth: 208, area, margin: 8 };

describe('slotMenuPlacement', () => {
  it('centres the menu on the Slot when it fits, with the rest of the battlefield below it to grow into', () => {
    expect(slotMenuPlacement(base)).toEqual({ side: 'right', x: 520, top: 300, maxHeight: 592 });
  });

  it('opens to the left with its right edge beside the Slot, so a wider menu grows away from it', () => {
    expect(slotMenuPlacement({ ...base, side: 'left' })).toEqual({ side: 'left', x: 480, top: 300, maxHeight: 592 });
  });

  it('stays inside the battlefield near its top and bottom edges', () => {
    expect(slotMenuPlacement({ ...base, anchor: { x: 500, y: 40 } }).top).toBe(8);
    const nearBottom = slotMenuPlacement({ ...base, anchor: { x: 500, y: 860 } });
    expect(nearBottom.top).toBe(692);
    expect(nearBottom.maxHeight).toBe(200);
  });

  it('moves back over the Slot when not even the narrowest menu fits beside it', () => {
    const narrow = { ...base, area: { width: 600, height: 900 } };
    expect(slotMenuPlacement({ ...narrow, anchor: { x: 390, y: 400 } }).x).toBe(384);
    expect(slotMenuPlacement({ ...narrow, side: 'left', anchor: { x: 210, y: 400 } }).x).toBe(216);
  });

  it('a menu taller than the battlefield starts at the top and scrolls', () => {
    expect(slotMenuPlacement({ ...base, menuHeight: 1200 })).toEqual({ side: 'right', x: 520, top: 8, maxHeight: 884 });
  });
});
