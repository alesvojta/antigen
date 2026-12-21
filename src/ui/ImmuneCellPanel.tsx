import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import type { ImmuneCell, Slot } from '../sim';
import { milestoneProgressText, nextLevelPreview } from './immuneCellView';
import { LevelUpButton } from './LevelUpButton';

/**
 * Slots and their Immune Cells during a Run. Appears only once an Immune Cell
 * Type is unlocked (progressive reveal). Selecting a Slot here or on the
 * battlefield expands it: place an Immune Cell into an empty Slot, or see the
 * Immune Cell's stats and buy its next Level.
 */
export function ImmuneCellPanel({ controller, disabled }: { controller: GameController; disabled: boolean }) {
  const run = controller.run;
  if (run.unlockedImmuneCellTypes.length === 0) return null;
  const slots = run.slots.filter((slot) => slot.unlocked);
  const ended = disabled || run.runEnd !== null;
  const allEmpty = slots.every((slot) => slot.immuneCell === null);

  return (
    <section class="immune-cells">
      <h2>{t('immuneCells.title')}</h2>
      {allEmpty && !ended && <p class="hint">{t('immuneCells.hint')}</p>}
      <ul>
        {slots.map((slot) => (
          <SlotItem
            key={slot.index}
            controller={controller}
            slot={slot}
            selected={controller.selectedSlotIndex === slot.index}
            ended={ended}
          />
        ))}
      </ul>
    </section>
  );
}

function SlotItem({
  controller,
  slot,
  selected,
  ended,
}: {
  controller: GameController;
  slot: Slot;
  selected: boolean;
  ended: boolean;
}) {
  const run = controller.run;
  const language = getLanguage();
  const { immuneCell } = slot;

  return (
    <li class={selected ? 'slot selected' : 'slot'}>
      <button
        type="button"
        class="slot-select"
        aria-pressed={selected}
        onClick={() => controller.selectSlot(selected ? null : slot.index)}
      >
        <span class="slot-name">{t('immuneCells.slot', { number: slot.index + 1 })}</span>
        <span class="slot-content">
          {immuneCell
            ? `${t(`immuneCells.names.${immuneCell.immuneCellTypeId}`)} · ${t('immuneCells.level', { level: immuneCell.level })}`
            : t('immuneCells.empty')}
          {immuneCell && immuneCell.digestionSeconds > 0 && (
            <span class="digesting"> · {t('immuneCells.digesting')}</span>
          )}
        </span>
      </button>

      {!immuneCell &&
        run.unlockedImmuneCellTypes.map((immuneCellTypeId) => {
          const cost = run.config.immuneCellTypes[immuneCellTypeId].placementCost;
          return (
            <button
              key={immuneCellTypeId}
              type="button"
              class="slot-action"
              disabled={ended || run.atp < cost}
              onClick={() => {
                if (controller.placeImmuneCell(slot.index, immuneCellTypeId).ok) controller.selectSlot(slot.index);
              }}
            >
              <span>{t('immuneCells.place', { name: t(`immuneCells.names.${immuneCellTypeId}`) })}</span>
              <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(cost, language) })}</span>
            </button>
          );
        })}

      {immuneCell && <LevelUpButton controller={controller} immuneCell={immuneCell} disabled={ended} />}

      {selected && immuneCell && <ImmuneCellStats controller={controller} immuneCell={immuneCell} />}
    </li>
  );
}

function ImmuneCellStats({ controller, immuneCell }: { controller: GameController; immuneCell: ImmuneCell }) {
  const language = getLanguage();
  const { config } = controller.run;
  const typeConfig = config.immuneCellTypes[immuneCell.immuneCellTypeId];
  const number = (value: number) => formatNumber(value, language);
  const preview = nextLevelPreview(config, immuneCell.immuneCellTypeId, immuneCell.level);
  return (
    <>
      <p class="milestone-progress">{milestoneProgressText(config, immuneCell.level)}</p>
      <dl class="immune-cell-stats">
        <dt>{t('immuneCells.stats.damage')}</dt>
        <dd>
          {t('immuneCells.values.damage', {
            value: number(immuneCell.damage),
            damageType: t(`immuneCells.damageTypes.${typeConfig.damageType}`),
          })}
        </dd>
        {immuneCell.damageMultiplier > 1 && (
          <>
            <dt>{t('immuneCells.stats.damageMultiplier')}</dt>
            <dd>{t('immuneCells.values.damageMultiplier', { value: number(immuneCell.damageMultiplier) })}</dd>
          </>
        )}
        <dt>{t('immuneCells.stats.nextLevel')}</dt>
        <dd class={preview.milestone ? 'milestone' : undefined}>{preview.text}</dd>
        <dt>{t('immuneCells.stats.attackSpeed')}</dt>
        <dd>{t('immuneCells.values.attackSpeed', { value: number(immuneCell.attacksPerSecond) })}</dd>
        <dt>{t('immuneCells.stats.range')}</dt>
        <dd>{t('immuneCells.values.range', { value: number(immuneCell.range) })}</dd>
        {typeConfig.engulfThreshold > 0 && (
          <>
            <dt>{t('immuneCells.stats.engulf')}</dt>
            <dd>{t('immuneCells.values.engulf', { value: number(typeConfig.engulfThreshold * 100) })}</dd>
            <dt>{t('immuneCells.stats.digestion')}</dt>
            <dd>{t('immuneCells.values.digestion', { value: number(typeConfig.digestionSeconds) })}</dd>
          </>
        )}
      </dl>
    </>
  );
}
