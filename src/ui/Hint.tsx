import type { ComponentChildren } from 'preact';
import { useEffect, useId, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import { hintPopoverPosition } from './hintLayout';
import { closedHint, hintOpen, nextHintState } from './hintState';

/** Space between the target and its popover, in CSS pixels. */
const POPOVER_GAP_PX = 6;
/** Space the popover keeps from the viewport's edges, in CSS pixels. */
const POPOVER_MARGIN_PX = 8;

/**
 * A hint that works without hover (docs/design/accessibility.md): its target is
 * focusable and shows `text` in a small popover on hover, on keyboard focus and
 * on tap or click (a toggle; Escape or a tap elsewhere closes it). Screen
 * readers get the text as the target's description. Keep the target out of
 * other buttons: put it beside them instead.
 */
export function Hint({
  text,
  children,
  class: className,
  targetClass,
  label,
}: {
  text: string;
  children: ComponentChildren;
  class?: string;
  /** Extra class of the focusable target (laid out around the children). */
  targetClass?: string;
  /** The target's accessible name, when its content (e.g. an icon) has none. */
  label?: string;
}) {
  const id = useId();
  const target = useRef<HTMLSpanElement>(null);
  const popover = useRef<HTMLSpanElement>(null);
  const [state, dispatch] = useReducer(nextHintState, closedHint);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  const open = hintOpen(state);

  // Fitted after each render while open (the popover must be laid out to be measured), and again on scroll or resize.
  useLayoutEffect(() => {
    if (!open) {
      if (position !== null) setPosition(null);
      return;
    }
    const fit = () => {
      if (!target.current || !popover.current) return;
      const next = hintPopoverPosition({
        target: target.current.getBoundingClientRect(),
        popover: { width: popover.current.offsetWidth, height: popover.current.offsetHeight },
        viewport: { width: window.innerWidth, height: window.innerHeight },
        gap: POPOVER_GAP_PX,
        margin: POPOVER_MARGIN_PX,
      });
      setPosition((last) => (last && last.left === next.left && last.top === next.top ? last : next));
    };
    fit();
    window.addEventListener('scroll', fit, true);
    window.addEventListener('resize', fit);
    return () => {
      window.removeEventListener('scroll', fit, true);
      window.removeEventListener('resize', fit);
    };
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (target.current?.contains(event.target as Node | null)) return;
      dispatch('dismiss');
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, [open]);

  return (
    <span class={className ? `hint ${className}` : 'hint'}>
      <span
        ref={target}
        class={targetClass ? `hint-target ${targetClass}` : 'hint-target'}
        role="button"
        tabIndex={0}
        aria-label={label}
        // A label that already says it all is not read twice.
        aria-describedby={label === text ? undefined : id}
        aria-expanded={open}
        onPointerEnter={(event) => event.pointerType === 'mouse' && dispatch('mouseEnter')}
        onPointerLeave={(event) => event.pointerType === 'mouse' && dispatch('mouseLeave')}
        onFocus={(event) => (event.currentTarget as HTMLElement).matches(':focus-visible') && dispatch('keyboardFocus')}
        onBlur={() => dispatch('blur')}
        onClick={(event) => {
          // A hint inside a clickable area (e.g. a Slot menu row) does not trigger it.
          event.stopPropagation();
          dispatch('tap');
        }}
        onKeyDown={(event) => {
          // Enter only: Space pauses the game everywhere, as on the other buttons.
          if (event.key === 'Enter') {
            event.preventDefault();
            dispatch('tap');
          } else if (event.key === 'Escape' && open) {
            // Only the hint closes; the Slot menu around it stays open.
            event.stopPropagation();
            dispatch('dismiss');
          }
        }}
      >
        {children}
      </span>
      {/* Always in the DOM (hidden while closed), so screen readers have the description. */}
      <span
        ref={popover}
        id={id}
        role="tooltip"
        class="hint-popover"
        hidden={!open}
        style={position ? { left: `${position.left}px`, top: `${position.top}px` } : { left: '0px', top: '0px', visibility: 'hidden' }}
      >
        {text}
      </span>
    </span>
  );
}
