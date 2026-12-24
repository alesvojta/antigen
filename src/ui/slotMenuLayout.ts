/** Where the Slot menu sits in the battlefield area, in CSS pixels from its top-left corner. */
export interface SlotMenuPlacement {
  /** Which side of the Slot the menu opens on. */
  readonly side: 'right' | 'left';
  /** The menu's left edge (opening right) or right edge (opening left): the edge next to the Slot. */
  readonly x: number;
  /** The menu's top edge. */
  readonly top: number;
  /** Room from `top` to the battlefield's bottom margin; the menu scrolls beyond it. */
  readonly maxHeight: number;
}

/**
 * Fits the Slot menu to the battlefield when it opens: vertically centred on
 * the Slot, kept inside the area, beside the Slot on `side`. The menu narrows
 * to the room there; when even its narrowest width does not fit, it moves back
 * over the Slot instead of being cut off by the edge. The caller keeps
 * the result while the menu stays open, so content that appears later (the
 * Differentiation choice) grows the menu downward and away from the Slot
 * without moving the Level up button under the cursor.
 */
export function slotMenuPlacement({
  anchor,
  side,
  offset,
  menuHeight,
  minMenuWidth,
  area,
  margin,
}: {
  /** The Slot centre on screen. */
  readonly anchor: { readonly x: number; readonly y: number };
  readonly side: 'right' | 'left';
  /** Distance from the Slot centre to the menu edge. */
  readonly offset: number;
  /** Measured height of the menu as it opens. */
  readonly menuHeight: number;
  /** The narrowest the menu gets (its CSS min-width). */
  readonly minMenuWidth: number;
  readonly area: { readonly width: number; readonly height: number };
  /** Space kept free along the battlefield edges. */
  readonly margin: number;
}): SlotMenuPlacement {
  const lowestTop = area.height - margin - menuHeight;
  const top = Math.max(margin, Math.min(anchor.y - menuHeight / 2, lowestTop));
  return {
    side,
    x:
      side === 'right'
        ? Math.min(anchor.x + offset, area.width - margin - minMenuWidth)
        : Math.max(anchor.x - offset, margin + minMenuWidth),
    top,
    maxHeight: area.height - margin - top,
  };
}
