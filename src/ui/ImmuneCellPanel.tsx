import { Fragment } from 'preact';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { antigenPresentationBonus, canDifferentiate, immuneCellKind, type ImmuneCell, type Slot } from '../sim';
import { CollapsibleSection } from './CollapsibleSection';
import { immuneCellRole, immuneCellStatRows, milestoneProgressText } from './immuneCellView';
import { DifferentiationChoice } from './DifferentiationChoice';
import { immuneCellSynergies } from './differentiationView';
import { SynergyLineItem } from './StatIcons';
import { ApoptosisButton } from './ApoptosisButton';
import { LevelUpButton } from './LevelUpButton';
import { placementOption, slotSiteHeading, slotSiteName } from './slotSiteView';

/**
 * Slots and their Immune Cells during a Run. Appears only once an Immune Cell
 * Type is unlocked (progressive reveal). Selecting a Slot here or on the
 * battlefield expands it: place an Immune Cell into an empty Slot (each option
 * with its stats there and the Slot Site bonus), or see the Immune Cell's
 * stats (Slot Site and bonus first, included in the stats), buy its next Level or trigger its Apoptosis. The heading collapses the whole
 * section (a saved UI preference, collapsed by default) to keep the panel short.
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
  const slots = run.slots.filter((slot) => slot.unlocked);
  const ended = disabled || run.runEnd !== null;
  const occupied = slots.filter((slot) => slot.immuneCell !== null).length;

  return (
    <CollapsibleSection
      id="immune-cells"
      class="immune-cells"
      title={t('immuneCells.title')}
      summary={t('immuneCells.occupiedSummary', { occupied, total: slots.length })}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
    >
      {occupied === 0 && !ended && <p class="hint">{t('immuneCells.hint')}</p>}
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
    </CollapsibleSection>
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
  const differentiable = immuneCell !== null && canDifferentiate(immuneCell, run.config);

  return (
    <li class={selected ? 'slot selected' : 'slot'}>
      <button
        type="button"
        class="slot-select"
        aria-pressed={selected}
        onClick={() => controller.selectSlot(selected ? null : slot.index)}
      >
        <span class="slot-name" title={slotSiteHeading(run.config, slot.slotSite)}>
          {t('immuneCells.slot', { number: slot.index + 1 })} · {slotSiteName(slot.slotSite)}
        </span>
        <span class="slot-content">
          {immuneCell
            ? `${t(`immuneCells.names.${immuneCellKind(immuneCell)}`)} · ${t('immuneCells.level', { level: immuneCell.level })}`
            : t('immuneCells.empty')}
          {differentiable && !selected && (
            <span class="differentiation-badge">
              <span class="differentiation-marker" aria-hidden="true" />
              {t('immuneCells.differentiation.available')}
            </span>
          )}
          {immuneCell && immuneCell.digestionSeconds > 0 && (
            <span class="digesting"> · {t('immuneCells.digesting')}</span>
          )}
        </span>
      </button>

      {!immuneCell &&
        run.unlockedImmuneCellTypes.map((immuneCellTypeId) => {
          const cost = run.config.immuneCellTypes[immuneCellTypeId].placementCost;
          const option = placementOption(run.config, immuneCellTypeId, slot.slotSite);
          return (
            <button
              key={immuneCellTypeId}
              type="button"
              class="slot-action slot-option"
              disabled={ended || run.atp < cost}
              onClick={() => {
                if (controller.placeImmuneCell(slot.index, immuneCellTypeId).ok) controller.selectSlot(slot.index);
              }}
            >
              <span>{t('immuneCells.place', { name: t(`immuneCells.names.${immuneCellTypeId}`) })}</span>
              <span class="slot-cost">{t('immuneCells.cost', { cost: formatNumber(cost, language) })}</span>
              <span class="slot-menu-stats">
                {option.stats.map((item) => item.text).join(' · ')} · {option.bonus}
              </span>
            </button>
          );
        })}

      {immuneCell && <LevelUpButton controller={controller} immuneCell={immuneCell} disabled={ended} />}
      {selected && immuneCell && <DifferentiationChoice controller={controller} immuneCell={immuneCell} disabled={ended} />}

      {selected && immuneCell && (
        <>
          <ImmuneCellStats controller={controller} immuneCell={immuneCell} />
          <ApoptosisButton controller={controller} immuneCell={immuneCell} disabled={ended} />
        </>
      )}
    </li>
  );
}

function ImmuneCellStats({ controller, immuneCell }: { controller: GameController; immuneCell: ImmuneCell }) {
  const { run } = controller;
  const { config } = run;
  const role = immuneCellRole(immuneCell);
  const synergies = immuneCellSynergies(run, immuneCell);
  const synergyLabel = t('immuneCells.synergy');
  return (
    <>
      {role && <p class="immune-cell-role">{role}</p>}
      {synergies.length > 0 && (
        <div class="immune-cell-synergies">
          {synergies.map((line) => (
            <SynergyLineItem key={line.id} line={line} label={synergyLabel} showState />
          ))}
        </div>
      )}
      <p class="milestone-progress">{milestoneProgressText(config, immuneCell.level, immuneCellKind(immuneCell))}</p>
      <dl class="immune-cell-stats">
        {immuneCellStatRows(
          config,
          immuneCell,
          antigenPresentationBonus(run, immuneCell.slotIndex),
          run.slots[immuneCell.slotIndex]?.slotSite,
        ).map((row) => (
          <Fragment key={row.key}>
            <dt class={row.hint ? 'has-hint' : undefined} title={row.hint}>
              {row.label}
            </dt>
            <dd class={row.milestone ? 'milestone' : undefined} title={row.hint}>
              {row.value}
              {row.badge && (
                <span class="presentation-badge" title={row.badgeHint}>
                  {row.badge}
                </span>
              )}
            </dd>
          </Fragment>
        ))}
      </dl>
    </>
  );
}
