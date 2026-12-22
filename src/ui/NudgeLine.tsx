import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { keepFloatingWindowsOut } from './FloatingWindow';
import { nudgeText } from './nudgeView';

/**
 * The active Nudge (GLOSSARY: Nudge): one quiet line at the bottom centre of
 * the battlefield, above the Ability Bar, with a small × that dismisses it for
 * good. It goes away by itself once the player does what it asks. Floating
 * windows keep out of it.
 */
export function NudgeLine({ controller }: { controller: GameController }) {
  const nudgeId = controller.nudge;
  if (!nudgeId) return null;
  const dismiss = t('nudges.dismiss');
  return (
    <div class="nudge-area">
      {/* Keyed by Nudge, so the next one fades in afresh. */}
      <p key={nudgeId} class="nudge" role="status" {...keepFloatingWindowsOut}>
        <span class="nudge-text">{nudgeText(controller.run, nudgeId)}</span>
        <button type="button" class="nudge-dismiss" aria-label={dismiss} title={dismiss} onClick={() => controller.dismissNudge(nudgeId)}>
          ×
        </button>
      </p>
    </div>
  );
}
