import type { JSX } from 'preact';
import type { AbilityId } from '../data/config';
import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { abilityBar } from './abilityBarView';
import { keepFloatingWindowsOut } from './FloatingWindow';

/**
 * Ability icons: Fever a thermometer, Inflammation a swollen red drop with a
 * pulse line, Vaccination a syringe. Colours are set in styles.css.
 */
const icons: Record<AbilityId, JSX.Element> = {
  fever: (
    <>
      <path class="ability-icon-line" d="M10 4.5a2 2 0 0 1 4 0v9.3a4 4 0 1 1-4 0Z" />
      <circle class="ability-icon-fill" cx="12" cy="17.2" r="2.2" />
      <path class="ability-icon-fill-line" d="M12 15V8" />
      <path class="ability-icon-line" d="M16.5 7h2M16.5 10h2" />
    </>
  ),
  inflammation: (
    <>
      <path class="ability-icon-line ability-icon-soft" d="M12 2.8c3.6 4.4 6 7.6 6 10.9a6 6 0 0 1-12 0c0-3.3 2.4-6.5 6-10.9Z" />
      <path class="ability-icon-fill-line" d="M7.2 14h2.4l1.3-2.6 2.1 5 1.4-2.4h2.4" />
    </>
  ),
  vaccination: (
    <>
      <path class="ability-icon-line" d="M14.5 4.5l5 5M17 7l-2.2 2.2" />
      <path class="ability-icon-line" d="M15.8 8.2 8 16l-2.2-.4L5.4 13l7.8-7.8Z" />
      <path class="ability-icon-fill-line" d="M7.2 14.5l4.6-4.6" />
      <path class="ability-icon-line" d="M6.6 17.4 3.5 20.5" />
    </>
  ),
};

export function AbilityIcon({ abilityId }: { abilityId: AbilityId }) {
  return (
    <svg class={`ability-icon ability-icon-${abilityId}`} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      {icons[abilityId]}
    </svg>
  );
}

/**
 * GLOSSARY: Ability Bar. Bottom centre of the battlefield during a Run, once an
 * Ability is unlocked: a button per unlocked Ability with its icon, name, key
 * and state (charged, effect running, Cooldown, cannot be used). Floating
 * windows keep out of it. Pointer
 * presses stop here, so they do not close the Slot menu or tap the battlefield.
 */
export function AbilityBar({ controller }: { controller: GameController }) {
  const buttons = abilityBar(controller.run);
  if (!buttons) return null;
  return (
    <div
      class="ability-bar"
      role="toolbar"
      aria-label={t('abilities.barLabel')}
      {...keepFloatingWindowsOut}
      onPointerDown={(event) => event.stopPropagation()}
    >
      {buttons.map(({ abilityId, key, name, status, secondsLeft, progress, label }) => (
        <button
          key={abilityId}
          type="button"
          class={`ability-button ability-${abilityId} ability-${status}`}
          title={label}
          aria-label={label}
          aria-disabled={status !== 'ready'}
          onClick={(event) => {
            controller.castAbility(abilityId);
            // A mouse click (detail > 0) leaves no focus ring behind: keys 1–3 would otherwise show it on this button.
            if (event.detail > 0) event.currentTarget.blur();
          }}
        >
          {/* Cooldown: the share still to charge darkens the button from the bottom; effect: a bar that shrinks. */}
          {status === 'coolingDown' && <span class="ability-cooldown" style={{ height: `${progress * 100}%` }} aria-hidden="true" />}
          {status === 'active' && <span class="ability-effect" style={{ width: `${progress * 100}%` }} aria-hidden="true" />}
          <span class="ability-key" aria-hidden="true">
            {key}
          </span>
          <AbilityIcon abilityId={abilityId} />
          <span class="ability-name" aria-hidden="true">
            {name}
          </span>
          {secondsLeft !== null && (
            <span class="ability-seconds" aria-hidden="true">
              {secondsLeft}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
