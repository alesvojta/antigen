import { describe, expect, it } from 'vitest';
import { hintPopoverPosition } from './hintLayout';

const viewport = { width: 1000, height: 800 };
const base = {
  target: { left: 480, top: 300, width: 40, height: 20 },
  popover: { width: 200, height: 60 },
  viewport,
  gap: 6,
  margin: 8,
};

describe('hintPopoverPosition', () => {
  it('centres the popover under its target', () => {
    expect(hintPopoverPosition(base)).toEqual({ left: 400, top: 326 });
  });

  it('opens above the target when there is no room below', () => {
    expect(hintPopoverPosition({ ...base, target: { ...base.target, top: 760 } })).toEqual({ left: 400, top: 694 });
  });

  it('stays inside the viewport at its left and right edges', () => {
    expect(hintPopoverPosition({ ...base, target: { ...base.target, left: 0 } }).left).toBe(8);
    expect(hintPopoverPosition({ ...base, target: { ...base.target, left: 990, width: 10 } }).left).toBe(792);
  });

  it('a popover wider than the viewport starts at its left margin', () => {
    expect(hintPopoverPosition({ ...base, popover: { width: 1200, height: 60 } }).left).toBe(8);
  });

  it('stays below the target when there is no room above either', () => {
    const tall = { ...base, viewport: { width: 1000, height: 120 }, target: { ...base.target, top: 40 } };
    expect(hintPopoverPosition(tall).top).toBe(66);
  });
});
