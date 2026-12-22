/**
 * What keeps a hint popover open: a hovering mouse, keyboard focus, or a tap
 * (or click, or Enter) that pinned it.
 */
export interface HintState {
  readonly hovered: boolean;
  readonly focused: boolean;
  readonly pinned: boolean;
}

/**
 * `keyboardFocus`: focus shown as keyboard focus (a tap also focuses the
 * target, but opening is then left to its `tap`). `tap`: a click, tap or Enter
 * on the target. `dismiss`: Escape or a tap elsewhere.
 */
export type HintEvent = 'mouseEnter' | 'mouseLeave' | 'keyboardFocus' | 'blur' | 'tap' | 'dismiss';

export const closedHint: HintState = { hovered: false, focused: false, pinned: false };

export function hintOpen(state: HintState): boolean {
  return state.hovered || state.focused || state.pinned;
}

export function nextHintState(state: HintState, event: HintEvent): HintState {
  switch (event) {
    case 'mouseEnter':
      return { ...state, hovered: true };
    case 'mouseLeave':
      return { ...state, hovered: false };
    case 'keyboardFocus':
      return { ...state, focused: true };
    case 'blur':
      return { ...state, focused: false, pinned: false };
    case 'tap':
      // Hover alone is not a reason to close: a click on a hovered hint pins it.
      return state.pinned || state.focused ? closedHint : { ...state, pinned: true };
    case 'dismiss':
      return closedHint;
  }
}
