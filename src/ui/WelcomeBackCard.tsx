import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { offlineGainView } from './offlineGainView';

/**
 * The Welcome back card in the middle of the dimmed battlefield, over the Run or the
 * Memory Tree, after an Offline Gain. Unlike a Notice it stays until the
 * player closes it: it reports a reward the player should see.
 */
export function WelcomeBackCard({ controller }: { controller: GameController }) {
  const gain = controller.offlineGain;
  if (!gain) return null;
  const view = offlineGainView(gain);
  return (
    <div class="welcome-back-area">
      <section class="welcome-back" role="status" aria-live="polite" aria-labelledby="welcome-back-title">
        <h2 id="welcome-back-title">{t('offlineGain.title')}</h2>
        <dl class="welcome-back-stats">
          <dt>{t('offlineGain.away')}</dt>
          <dd>{view.away}</dd>
          <dt>{t('offlineGain.memory')}</dt>
          <dd class="memory">{view.memory}</dd>
        </dl>
        {view.cappedNote && <p class="welcome-back-note">{view.cappedNote}</p>}
        <button type="button" class="primary" onClick={() => controller.dismissOfflineGain()}>
          {t('offlineGain.close')}
        </button>
      </section>
    </div>
  );
}
