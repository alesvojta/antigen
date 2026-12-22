import { t } from '../i18n';
import { antigenPresentationBonus, canDifferentiate, immuneCellKind, slotSiteBonus, type Run } from '../sim';
import { slotMenuStats, slotSiteHeading } from './slotSiteView';

/** One occupied Slot in the panel's Immune Cells overview. */
export interface ImmuneCellOverviewRow {
  readonly slotIndex: number;
  /** The Slot's number, e.g. "1". */
  readonly slot: string;
  /** The Slot spelled out with its Slot Site and bonus, e.g. "Slot 1 · Blood Vessel · +20% range" (hover, screen readers). */
  readonly slotLabel: string;
  /** Immune Cell Type, or Differentiated Type once differentiated. */
  readonly name: string;
  /** e.g. "Lv 20". */
  readonly level: string;
  /** Short stats as in the Slot menu, e.g. "20 damage · 1/s · range 120". */
  readonly stats: string;
  /** "Differentiation available" while that choice is open, else null. */
  readonly differentiation: string | null;
}

export interface ImmuneCellOverview {
  readonly rows: readonly ImmuneCellOverviewRow[];
  /** e.g. "2 empty Slots"; null when every unlocked Slot is occupied. */
  readonly emptySlots: string | null;
}

/**
 * The panel's read-only overview of the Immune Cells in a Run: one row per
 * occupied Slot, in Slot order, and the empty unlocked Slots summed up (locked ones left out). Placing, Level up and Differentiation stay in the Slot menu.
 */
export function immuneCellOverview(run: Pick<Run, 'config' | 'slots'>): ImmuneCellOverview {
  const { config } = run;
  const rows = run.slots.flatMap((slot): ImmuneCellOverviewRow[] => {
    const { immuneCell } = slot;
    if (!slot.unlocked || !immuneCell) return [];
    const kind = immuneCellKind(immuneCell);
    const bonus = slotSiteBonus(config, slot.slotSite, kind);
    const number = slot.index + 1;
    return [
      {
        slotIndex: slot.index,
        slot: String(number),
        slotLabel: `${t('immuneCells.slot', { number })} · ${slotSiteHeading(config, slot.slotSite, bonus)}`,
        name: t(`immuneCells.names.${kind}`),
        level: t('immuneCells.level', { level: immuneCell.level }),
        stats: slotMenuStats(kind, immuneCell, bonus, antigenPresentationBonus(run, slot.index))
          .map((item) => item.text)
          .join(' · '),
        differentiation: canDifferentiate(immuneCell, config) ? t('immuneCells.differentiation.available') : null,
      },
    ];
  });
  const empty = run.slots.filter((slot) => slot.unlocked && !slot.immuneCell).length;
  return { rows, emptySlots: empty === 0 ? null : t('immuneCells.emptySlots', { count: empty }) };
}
