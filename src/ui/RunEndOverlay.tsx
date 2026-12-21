import type { GameController } from '../game/controller';
import { t } from '../i18n';
import { formatClock } from './format';

export function RunEndOverlay({ controller }: { controller: GameController }) {
  const runEnd = controller.run.runEnd;
  if (!runEnd) return null;
  return (
    <div class="overlay run-end" role="dialog" aria-modal="true" aria-labelledby="run-end-title">
      <div class="overlay-card">
        <h2 id="run-end-title">{t(`runEnd.title.${runEnd.reason}`)}</h2>
        <p>{t(`runEnd.description.${runEnd.reason}`)}</p>
        <dl class="stats">
          <dt>{t('runEnd.waveReached')}</dt>
          <dd>{t('hud.wave', { wave: runEnd.waveReached })}</dd>
          <dt>{t('runEnd.duration')}</dt>
          <dd>{formatClock(runEnd.durationSeconds)}</dd>
        </dl>
        <p>{t('runEnd.pathogensDestroyed', { count: runEnd.pathogensDestroyed })}</p>
        <button type="button" class="primary" onClick={() => controller.newRun()} autofocus>
          {t('runEnd.newRun')}
        </button>
      </div>
    </div>
  );
}
