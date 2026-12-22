import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { t } from '../i18n';
import type { FloatingWindowState } from '../save';
import { clampPosition, placementAt, windowPosition, type KeepOutZone, type Size, type WindowPosition } from './floatingWindowLayout';

/**
 * Marks a battlefield element floating windows must not cover (the HUD, the
 * Ability Bar, the Nudge line, the notice about new Immunopedia Entries): spread `{...keepFloatingWindowsOut}` on it.
 */
export const keepFloatingWindowsOut = { 'data-keep-floating-windows-out': '' } as const;
const KEEP_OUT_SELECTOR = '[data-keep-floating-windows-out]';
/**
 * A floating window's title bar (its drag handle). Pressing it moves the
 * window and must not count as a click elsewhere for open menus (the Slot
 * menu stays open).
 */
export const FLOATING_WINDOW_TITLE_SELECTOR = '.floating-window-title';
/** Space left above and below a keep-out element, in CSS pixels (windows only move up or down out of it). */
const KEEP_OUT_GAP_PX = 6;

/** A drag in progress: where the pointer and the window started. */
interface Drag {
  readonly pointerId: number;
  readonly startX: number;
  readonly startY: number;
  readonly start: WindowPosition;
}

/**
 * A small window floating over the battlefield (docs/design/resistance-mutation.md: Plovoucí okna): a
 * semi-transparent card with a title bar. Dragging the title bar (mouse or
 * touch) moves it; its button collapses it to the title bar. It stays inside
 * its positioned parent (the battlefield), also when that resizes, and keeps
 * its distance from the corner it was dropped nearest to. Where it sits and
 * whether it is collapsed is the caller's (saved) state, changed only when a
 * drag ends or the button is pressed. Outside its own rectangle it lets
 * clicks through to the battlefield. It never covers the siblings marked with
 * `keepFloatingWindowsOut`, also while dragged.
 */
export function FloatingWindow({
  id,
  class: className,
  title,
  state,
  onStateChange,
  children,
}: {
  /** Unique id prefix for the title and content elements. */
  id: string;
  class?: string;
  title: string;
  state: FloatingWindowState;
  onStateChange: (state: FloatingWindowState) => void;
  children: ComponentChildren;
}) {
  const element = useRef<HTMLDivElement>(null);
  const [area, setArea] = useState<Size | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dragPosition, setDragPosition] = useState<WindowPosition | null>(null);
  const [keepOut, setKeepOut] = useState<readonly KeepOutZone[]>([]);

  useEffect(() => {
    const windowElement = element.current;
    const parent = windowElement?.parentElement;
    if (!windowElement || !parent) return;
    const measure = () => {
      setArea({ width: parent.clientWidth, height: parent.clientHeight });
      setSize({ width: windowElement.offsetWidth, height: windowElement.offsetHeight });
    };
    const resizeObserver = new ResizeObserver(() => {
      measure();
      measureKeepOut();
    });
    // The keep-out elements come and go (the Ability Bar once an Ability unlocks, each Nudge), so they are looked up again on DOM changes.
    let observed: readonly Element[] = [];
    const observeKeepOut = () => {
      const zones = [...parent.querySelectorAll(KEEP_OUT_SELECTOR)];
      if (zones.length === observed.length && zones.every((zone, index) => zone === observed[index])) return;
      observed = zones;
      resizeObserver.disconnect();
      resizeObserver.observe(parent);
      resizeObserver.observe(windowElement);
      for (const zone of zones) resizeObserver.observe(zone);
    };
    const measureKeepOut = () => {
      const origin = parent.getBoundingClientRect();
      const zones = [...parent.querySelectorAll(KEEP_OUT_SELECTOR)]
        .map((zone) => zone.getBoundingClientRect())
        .filter((rect) => rect.width > 0 && rect.height > 0)
        .map((rect) => ({
          left: Math.round(rect.left - origin.left - parent.clientLeft),
          top: Math.round(rect.top - origin.top - parent.clientTop - KEEP_OUT_GAP_PX),
          width: Math.round(rect.width),
          height: Math.round(rect.height + 2 * KEEP_OUT_GAP_PX),
        }));
      setKeepOut((current) => (JSON.stringify(current) === JSON.stringify(zones) ? current : zones));
    };
    observeKeepOut();
    const mutationObserver = new MutationObserver(observeKeepOut);
    mutationObserver.observe(parent, { childList: true, subtree: true });
    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, []);

  const measured = area !== null && size !== null;
  const position = measured
    ? dragPosition
      ? clampPosition(dragPosition, area, size, keepOut)
      : windowPosition(state, area, size, keepOut)
    : null;

  const onPointerDown = (event: PointerEvent) => {
    if (!position || event.button !== 0 || (event.target as Element).closest('button')) return;
    // No text selection, no focus change; the pointer stays with the title bar until released.
    event.preventDefault();
    (event.currentTarget as Element).setPointerCapture(event.pointerId);
    setDrag({ pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, start: position });
    setDragPosition(position);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    setDragPosition({ left: drag.start.left + event.clientX - drag.startX, top: drag.start.top + event.clientY - drag.startY });
  };
  const endDrag = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (dragPosition && measured) {
      const placement = placementAt(dragPosition, area, size);
      if (placement.corner !== state.corner || placement.offsetX !== state.offsetX || placement.offsetY !== state.offsetY) {
        onStateChange({ ...state, ...placement });
      }
    }
    setDrag(null);
    setDragPosition(null);
  };

  const titleId = `${id}-title`;
  const contentId = `${id}-content`;
  const { collapsed } = state;
  return (
    <div
      ref={element}
      class={`floating-window${className ? ` ${className}` : ''}${drag ? ' floating-window-dragging' : ''}`}
      role="region"
      aria-labelledby={titleId}
      // Hidden until measured, so it does not flash at the top left first.
      style={position ? { left: `${position.left}px`, top: `${position.top}px` } : { visibility: 'hidden' }}
    >
      <div
        class="floating-window-title"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <h2 id={titleId}>{title}</h2>
        <button
          type="button"
          class="floating-window-toggle"
          aria-expanded={!collapsed}
          aria-controls={contentId}
          aria-label={t(collapsed ? 'floatingWindow.expand' : 'floatingWindow.collapse', { title })}
          title={t(collapsed ? 'floatingWindow.expand' : 'floatingWindow.collapse', { title })}
          onClick={() => onStateChange({ ...state, collapsed: !collapsed })}
        >
          <span class="chevron" aria-hidden="true" />
        </button>
      </div>
      <div id={contentId} class="floating-window-content" hidden={collapsed}>
        {!collapsed && children}
      </div>
    </div>
  );
}
