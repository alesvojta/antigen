import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameController } from '../game/controller';
import { t } from '../i18n';
import type { ImmuneCell } from '../sim';
import { DIFFERENTIATION_ARMING_MS, differentiationArmed } from './differentiationArming';
import { differentiationChoices, synergyContext, type DifferentiationChoice as DifferentiationChoiceView } from './differentiationView';
import { Hint } from './Hint';
import { StatChangeItem, SynergyLineItem } from './StatIcons';

/**
 * Sits below the Level up button while an Immune Cell's Differentiation
 * choice is open (optional, from the Differentiation Level on): a heading and one button per Differentiated Type with its
 * name, a short role, a row of icons for every stat that changes against now,
 * and its synergies. One click commits; the hover text describes the type and
 * says the choice is free but permanent, and the "?" beside it shows that and
 * every stat and synergy detail on tap or keyboard focus. Hovering or focusing a type that
 * changes the range previews the new range on the battlefield. Lives in the
 * Slot menu on the battlefield.
 */
export function DifferentiationChoice({
  controller,
  immuneCell,
  disabled,
}: {
  controller: GameController;
  immuneCell: ImmuneCell;
  disabled: boolean;
}) {
  // The Immune Cell this component last showed without a choice: only a choice
  // that opens while the menu is already showing that Immune Cell (the
  // Level up from 4 to 5) arms with a delay; one already open when shown does not.
  const lastWithoutChoice = useRef<number | null>(null);
  const run = controller.run;
  const slotSite = run.slots[immuneCell.slotIndex]?.slotSite;
  const choices = differentiationChoices(run.config, immuneCell, synergyContext(run), slotSite);
  if (choices.length === 0) {
    lastWithoutChoice.current = immuneCell.id;
    return null;
  }
  // Keyed by the Immune Cell, so the arming state starts afresh for each Immune Cell.
  return (
    <ChoiceButtons
      key={immuneCell.id}
      controller={controller}
      slotIndex={immuneCell.slotIndex}
      choices={choices}
      disabled={disabled}
      arm={lastWithoutChoice.current === immuneCell.id}
    />
  );
}

/**
 * With `arm`, the buttons accept clicks only DIFFERENTIATION_ARMING_MS of real
 * time after they appear (dimmed until then), so rapid Level up clicks that
 * open the choice under the cursor do not differentiate by accident.
 */
function ChoiceButtons({
  controller,
  slotIndex,
  choices,
  disabled,
  arm,
}: {
  controller: GameController;
  slotIndex: number;
  choices: readonly DifferentiationChoiceView[];
  disabled: boolean;
  arm: boolean;
}) {
  const shownAt = useRef(arm ? performance.now() : -Infinity);
  const [armed, setArmed] = useState(!arm);
  useEffect(() => {
    if (!arm) return;
    const timer = setTimeout(() => setArmed(true), DIFFERENTIATION_ARMING_MS);
    return () => clearTimeout(timer);
  }, []);
  const endPreview = () => controller.previewDifferentiation(null);
  return (
    <div
      class={armed ? 'differentiation' : 'differentiation differentiation-arming'}
      role="group"
      aria-label={t('immuneCells.differentiation.title')}
    >
      <p class="differentiation-title">
        <span class="differentiation-marker" aria-hidden="true" />
        {t('immuneCells.differentiation.title')}
      </p>
      {/* The "?" beside each choice shows what its hover texts say, for touch and keyboard, without choosing it. */}
      {choices.map((choice) => (
        <div key={choice.differentiatedTypeId} class="differentiation-option">
          <button
            type="button"
            class="differentiation-choice"
            disabled={disabled}
            aria-disabled={armed ? undefined : 'true'}
            title={choice.description}
            onPointerEnter={() => controller.previewDifferentiation(slotIndex, choice.differentiatedTypeId)}
            onPointerLeave={endPreview}
            onFocus={() => controller.previewDifferentiation(slotIndex, choice.differentiatedTypeId)}
            onBlur={endPreview}
            onClick={() => {
              if (!differentiationArmed(shownAt.current, performance.now())) return;
              controller.differentiate(slotIndex, choice.differentiatedTypeId);
            }}
          >
            <span class="differentiation-name">{choice.name}</span>
            <span class="differentiation-role">{choice.role}</span>
            <span class="stat-changes" role="list">
              {choice.changes.map((change) => (
                <StatChangeItem key={change.stat} change={change} />
              ))}
            </span>
            {choice.synergies.map((line) => (
              <SynergyLineItem key={line.id} line={line} />
            ))}
          </button>
          <Hint class="differentiation-details" text={choice.details} label={t('immuneCells.differentiation.about', { name: choice.name })}>
            <span aria-hidden="true">?</span>
          </Hint>
        </div>
      ))}
    </div>
  );
}
