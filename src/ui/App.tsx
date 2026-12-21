import { useEffect, useState } from 'preact/hooks';
import type { GameController, GameSpeed } from '../game/controller';
import { formatNumber, getLanguage, setLanguage, t, type Language } from '../i18n';
import { Battlefield } from './Battlefield';
import { formatClock } from './format';
import { RunEndOverlay } from './RunEndOverlay';
import { RunUpgradeList } from './RunUpgradeList';
import { useGameUpdates } from './useGame';

const speeds: readonly GameSpeed[] = [1, 2];
const languages: readonly Language[] = ['en', 'cs'];

export function App({ controller }: { controller: GameController }) {
  useGameUpdates(controller);
  const [language, setLanguageState] = useState(getLanguage());
  useKeyboardShortcuts(controller);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const changeLanguage = (next: Language) => {
    setLanguage(next);
    setLanguageState(next);
  };

  const run = controller.run;
  const { lymphNode } = run;
  const ended = run.runEnd !== null;

  return (
    <div class="layout">
      <main class="battlefield">
        <Battlefield controller={controller} />
        {controller.paused && !ended && (
          <div class="paused-badge" aria-live="polite">
            {t('controls.paused')}
          </div>
        )}
        <RunEndOverlay controller={controller} />
      </main>
      <aside class="panel">
        <header class="panel-header">
          <h1>{t('game.title')}</h1>
          <div class="toggle-group" role="group" aria-label={t('controls.language')}>
            {languages.map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={language === code}
                onClick={() => changeLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </header>

        <dl class="hud">
          <dt>{t('hud.waveLabel')}</dt>
          <dd>{formatNumber(run.wave, language)}</dd>
          <dt>{t('hud.atp')}</dt>
          {/* Rounded down: Run Upgrade costs are whole ATP, so "6 ATP" shown means a 6 ATP cost is affordable. */}
          <dd>{formatNumber(Math.floor(run.atp), language)}</dd>
          <dt>{t('hud.lymphNodeHp')}</dt>
          <dd>
            {t('hud.hpValue', { hp: Math.ceil(lymphNode.hp), maxHp: lymphNode.maxHp })}
            <meter min={0} max={lymphNode.maxHp} low={lymphNode.maxHp * 0.3} high={lymphNode.maxHp * 0.6} optimum={lymphNode.maxHp} value={lymphNode.hp} />
          </dd>
          <dt>{t('hud.elapsed')}</dt>
          <dd>{formatClock(run.elapsedSeconds)}</dd>
        </dl>

        <div class="controls">
          <button type="button" disabled={ended} onClick={() => controller.togglePause()} title={t('controls.pauseHint')}>
            {controller.paused ? t('controls.resume') : t('controls.pause')}
          </button>
          <div class="toggle-group" role="group" aria-label={t('controls.speedLabel')}>
            {speeds.map((speed) => (
              <button
                key={speed}
                type="button"
                disabled={ended}
                aria-pressed={controller.speed === speed}
                onClick={() => controller.setSpeed(speed)}
              >
                {t('controls.speed', { speed })}
              </button>
            ))}
          </div>
        </div>

        <RunUpgradeList controller={controller} />

        <button type="button" class="retreat" disabled={ended} onClick={() => controller.retreat()}>
          {t('controls.retreat')}
        </button>
      </aside>
    </div>
  );
}

/** Space toggles pause. Handled on keydown; keyup is swallowed so a focused button isn't also clicked. */
function useKeyboardShortcuts(controller: GameController): void {
  useEffect(() => {
    const isSpace = (event: KeyboardEvent) => event.code === 'Space';
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isSpace(event)) return;
      event.preventDefault();
      if (!event.repeat && !controller.run.runEnd) controller.togglePause();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (isSpace(event)) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [controller]);
}
