import { Fragment } from 'preact';
import { facts } from '../data/immunopedia';
import type { GameController } from '../game/controller';
import { factOfRunEnd } from '../game/immunopedia';
import { factText } from '../i18n/immunopedia';
import { formatNumber, getLanguage, t } from '../i18n';
import { bossesDefeatedStat } from './bossView';
import { formatClock } from './format';

export function RunEndOverlay({ controller, onContinue }: { controller: GameController; onContinue: () => void }) {
  const runEnd = controller.run.runEnd;
  const record = controller.runEndRecord;
  if (!runEnd || !record) return null;
  const language = getLanguage();
  const bossesDefeated = bossesDefeatedStat(controller.run.config, runEnd);
  // One Fact per Run End, in a fixed order (docs/design/immunopedia.md: Facts).
  const factId = factOfRunEnd(record.progress.runsCompleted);
  return (
    <div class="overlay run-end" role="dialog" aria-modal="true" aria-labelledby="run-end-title">
      <div class="overlay-card">
        <h2 id="run-end-title">{t(`runEnd.title.${runEnd.reason}`)}</h2>
        <p>{t(`runEnd.description.${runEnd.reason}`)}</p>
        {record.isNewBestWave && <p class="new-best-wave">{t('runEnd.newBestWave')}</p>}
        <dl class="stats">
          <dt>{t('runEnd.waveReached')}</dt>
          <dd>{t('hud.wave', { wave: runEnd.waveReached })}</dd>
          <dt>{t('runEnd.bestWave')}</dt>
          <dd class={record.isNewBestWave ? 'highlight' : undefined}>
            {t('hud.wave', { wave: record.progress.bestWave })}
          </dd>
          <dt>{t('runEnd.memoryPayout')}</dt>
          <dd class="memory">{t('runEnd.memoryPayoutValue', { memory: formatNumber(record.memoryPayout, language) })}</dd>
          {bossesDefeated !== null && (
            <>
              <dt>{t('runEnd.bossesDefeated')}</dt>
              <dd>{bossesDefeated}</dd>
            </>
          )}
          <dt>{t('runEnd.duration')}</dt>
          <dd>{formatClock(runEnd.durationSeconds)}</dd>
        </dl>
        <p>{t('runEnd.pathogensDestroyed', { count: runEnd.pathogensDestroyed })}</p>
        <aside class="run-end-fact" aria-labelledby="run-end-fact-title">
          <h3 id="run-end-fact-title">{t('fact.title')}</h3>
          <p>{factText(factId)}</p>
          <p class="run-end-fact-source">
            {t('fact.source')}{' '}
            {facts[factId].sources.map((source, index) => (
              <Fragment key={source.url}>
                {index > 0 && ', '}
                <a href={source.url} target="_blank" rel="noopener">
                  {source.title}
                </a>
              </Fragment>
            ))}
          </p>
        </aside>
        <button type="button" class="primary" onClick={onContinue} autofocus>
          {t('runEnd.toMemoryTree')}
        </button>
      </div>
    </div>
  );
}
