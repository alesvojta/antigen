import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { CollapsibleSection } from './CollapsibleSection';
import { immuneCellOverview } from './immuneCellOverviewView';

/**
 * Read-only overview of the Immune Cells during a Run. Appears only once an
 * Immune Cell Type is unlocked (progressive reveal). One compact row per
 * occupied Slot (Slot number, Immune Cell, Level, short stats, the
 * Differentiation marker); a click on a row opens that Slot's menu on the
 * battlefield, where placing, Level up, Differentiation and Apoptosis live.
 * The heading collapses the whole section (a saved UI preference, collapsed
 * by default) to keep the panel short.
 */
export function ImmuneCellPanel({
  controller,
  disabled,
  collapsed,
  onCollapsedChange,
}: {
  controller: GameController;
  disabled: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const run = controller.run;
  if (run.unlockedImmuneCellTypes.length === 0) return null;
  const total = run.slots.filter((slot) => slot.unlocked).length;
  const ended = disabled || run.runEnd !== null;
  const { rows, emptySlots } = immuneCellOverview(run);
  const menuSlotIndex = controller.slotMenuSlotIndex;

  return (
    <CollapsibleSection
      id="immune-cells"
      class="immune-cells"
      title={t('immuneCells.title')}
      summary={t('immuneCells.occupiedSummary', { occupied: rows.length, total })}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
    >
      {rows.length === 0 && !ended && <p class="hint">{t('immuneCells.hint')}</p>}
      {rows.length > 0 && (
        <ul class="immune-cell-overview">
          {rows.map((row) => (
            <li key={row.slotIndex}>
              <button
                type="button"
                class="immune-cell-row"
                aria-pressed={menuSlotIndex === row.slotIndex}
                disabled={ended}
                title={row.slotLabel}
                onClick={() => controller.tapSlot(row.slotIndex)}
              >
                <span class="immune-cell-row-main">
                  <span class="immune-cell-row-slot" aria-label={row.slotLabel}>
                    {row.slot}
                  </span>
                  <span class="immune-cell-row-name">{row.name}</span>
                  {row.differentiation && (
                    <span class="differentiation-marker" role="img" aria-label={row.differentiation} title={row.differentiation} />
                  )}
                  <span class="immune-cell-row-level">{row.level}</span>
                </span>
                <span class="immune-cell-row-stats">{row.stats}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {emptySlots && <p class="immune-cell-empty-slots">{emptySlots}</p>}
    </CollapsibleSection>
  );
}
