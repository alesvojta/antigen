import { t } from '../i18n';
import type { Run } from '../sim';
import { battlefieldHud } from './battlefieldHudView';
import { keepFloatingWindowsOut } from './FloatingWindow';

/**
 * The compact HUD at the top centre of the battlefield during play: Wave
 * (with a Boss Wave marker), ATP and, while paused, the Paused badge, so the
 * player playing through the Slot menu need not look at the panel
 * (docs/design/progressive-reveal.md, Rozhodnutí M5-1). Floating windows
 * keep out of it; notices sit below it.
 */
export function BattlefieldHud({ run, paused }: { run: Run; paused: boolean }) {
  const { wave, atp, bossWave } = battlefieldHud(run);
  return (
    <div class="battlefield-hud" {...keepFloatingWindowsOut}>
      <dl class="battlefield-hud-stats" aria-label={t('hud.battlefieldLabel')}>
        <div class="battlefield-hud-item">
          <dt>{t('hud.waveLabel')}</dt>
          <dd>{wave}</dd>
          {bossWave && <dd class="battlefield-hud-boss">{bossWave}</dd>}
        </div>
        <div class="battlefield-hud-item">
          <dt>{t('hud.atp')}</dt>
          <dd>{atp}</dd>
        </div>
      </dl>
      {/* Always present, so screen readers announce the change. */}
      <span class="battlefield-hud-paused" aria-live="polite">
        {paused ? t('controls.paused') : ''}
      </span>
    </div>
  );
}
