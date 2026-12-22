import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { immuneCellKind, type ImmuneCell } from '../sim';
import { levelUpMilestoneBadge } from './immuneCellView';

/** Buys the next Level in the Slot menu; a badge calls out a milestone Level. */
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
  const milestone = levelUpMilestoneBadge(run.config, immuneCellKind(immuneCell), immuneCell.level);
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
            {milestone}
          </span>
        )}
      </span>
      <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(immuneCell.levelCost, getLanguage()) })}</span>
    </button>
  );
}
