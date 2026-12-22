export interface HintPopoverInput {
  /** The hint target's box, in viewport (CSS) pixels. */
  readonly target: { readonly left: number; readonly top: number; readonly width: number; readonly height: number };
  readonly popover: { readonly width: number; readonly height: number };
  readonly viewport: { readonly width: number; readonly height: number };
  /** Space between the target and the popover. */
  readonly gap: number;
  /** Space the popover keeps from the viewport's edges. */
  readonly margin: number;
}

/**
 * Where a hint popover sits (fixed, viewport pixels): centred under its
 * target, above it when it does not fit below (but below when it fits
 * neither), shifted sideways to stay inside the viewport.
 */
export function hintPopoverPosition({ target, popover, viewport, gap, margin }: HintPopoverInput): { left: number; top: number } {
  const centred = target.left + target.width / 2 - popover.width / 2;
  const left = Math.max(margin, Math.min(centred, viewport.width - margin - popover.width));
  const below = target.top + target.height + gap;
  const above = target.top - gap - popover.height;
  const fitsBelow = below + popover.height <= viewport.height - margin;
  const top = !fitsBelow && above >= margin ? above : below;
  return { left, top };
}
