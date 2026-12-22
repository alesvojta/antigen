import { describe, expect, it } from 'vitest';
import { closedHint, hintOpen, nextHintState, type HintEvent } from './hintState';

const after = (...events: HintEvent[]) => events.reduce(nextHintState, closedHint);

describe('hint popover state', () => {
  it('opens while a mouse hovers the target', () => {
    expect(hintOpen(after('mouseEnter'))).toBe(true);
    expect(hintOpen(after('mouseEnter', 'mouseLeave'))).toBe(false);
  });

  it('opens on keyboard focus and closes on blur', () => {
    expect(hintOpen(after('keyboardFocus'))).toBe(true);
    expect(hintOpen(after('keyboardFocus', 'blur'))).toBe(false);
  });

  it('a tap toggles it and stays open without hover or keyboard focus', () => {
    expect(hintOpen(after('tap'))).toBe(true);
    expect(hintOpen(after('tap', 'tap'))).toBe(false);
  });

  it('a click on a hovered hint keeps it open after the mouse leaves; a second click closes it', () => {
    expect(hintOpen(after('mouseEnter', 'tap', 'mouseLeave'))).toBe(true);
    expect(hintOpen(after('mouseEnter', 'tap', 'tap'))).toBe(false);
  });

  it('Enter on a hint open by keyboard focus closes it, and Enter again opens it', () => {
    expect(hintOpen(after('keyboardFocus', 'tap'))).toBe(false);
    expect(hintOpen(after('keyboardFocus', 'tap', 'tap'))).toBe(true);
  });

  it('Escape or a tap elsewhere closes it however it opened', () => {
    expect(hintOpen(after('mouseEnter', 'keyboardFocus', 'dismiss'))).toBe(false);
    expect(hintOpen(after('tap', 'dismiss'))).toBe(false);
  });
});
