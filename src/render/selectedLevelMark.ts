// The Level number lit up in the centre of the selected Immune Cell
// and of the one under the pointer
// (docs/design/immune-cells.md, Úroveň ve vybrané Immune Cell). Visual only:
// reads the Slot, owns no logic.

/** One gentle breath of the Level number, in real seconds. */
export const LEVEL_MARK_PULSE_SECONDS = 1.6;

/** `level`: green; `differentiation`: gold, a Differentiation is available (same as the ◆ marker). */
export type LevelMarkTone = 'level' | 'differentiation';

export interface SelectedLevelMark {
  readonly text: string;
  readonly tone: LevelMarkTone;
  readonly alpha: number;
  /** Multiplies the number's base size: a slight swell with the pulse. */
  readonly scale: number;
}

/**
 * The Level number over the Immune Cell in the selected Slot, or null when no
 * Slot is selected or it is empty. `differentiable` is whether a
 * Differentiation is available for that Immune Cell; `time` is real seconds.
 */
export function selectedLevelMark(
  selectedSlot: { readonly immuneCell: { readonly level: number } | null } | null,
  differentiable: boolean,
  time: number,
): SelectedLevelMark | null {
  const immuneCell = selectedSlot?.immuneCell;
  if (!immuneCell) return null;
  // 0 → 1 → 0 over one pulse, starting at its brightest.
  const breath = 0.5 + 0.5 * Math.cos((time / LEVEL_MARK_PULSE_SECONDS) * Math.PI * 2);
  return {
    text: String(immuneCell.level),
    tone: differentiable ? 'differentiation' : 'level',
    alpha: 0.65 + 0.35 * breath,
    scale: 1 + 0.05 * breath,
  };
}
