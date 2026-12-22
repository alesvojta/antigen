import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { immuneCellKind, type ImmuneCell } from '../sim';
import { milestoneBadgeText, nextLevelPreview } from './immuneCellView';

/** Buys the next Level; a badge calls out a milestone Level. Shared with the Slot menu on the battlefield. */
export function LevelUpButton({
  controller,
  immuneCell,
  disabled,
}: {
  controller: GameController;
  immuneCell: ImmuneCell;
  disabled: boolean;
}) {
  const run = controller.run;
  const kind = immuneCellKind(immuneCell);
  const { milestone } = nextLevelPreview(run.config, kind, immuneCell.level);
  return (
    <button
      type="button"
      class="slot-action"
      disabled={disabled || run.atp < immuneCell.levelCost}
      onClick={() => controller.purchaseImmuneCellLevel(immuneCell.slotIndex)}
    >
      <span>
        {t('immuneCells.levelUp')}
        {milestone && (
          <span class="milestone-badge">
            {' '}
            {milestoneBadgeText(run.config, kind)}
          </span>
        )}
      </span>
      <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(immuneCell.levelCost, getLanguage()) })}</span>
    </button>
  );
}
