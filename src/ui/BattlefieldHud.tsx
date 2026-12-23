import { t } from '../i18n';
import type { Run } from '../sim';
import { battlefieldHud } from './battlefieldHudView';
import { keepFloatingWindowsOut } from './FloatingWindow';

/**
 * The compact HUD at the top centre of the battlefield during play: Wave
 * (with a Boss Wave marker) and, while paused, the Paused badge. ATP is on
 * the Run Upgrades heading (docs/design/progressive-reveal.md, Rozhodnutí M5-1). Floating windows
 * keep out of it; notices sit below it.
 */
export function BattlefieldHud({ run, paused }: { run: Run; paused: boolean }) {
  const { wave, bossWave } = battlefieldHud(run);
  return (
    <div class="battlefield-hud" {...keepFloatingWindowsOut}>
      <dl class="battlefield-hud-stats">
        <div class="battlefield-hud-item">
          <dt>{t('hud.waveLabel')}</dt>
          <dd>{wave}</dd>
          {bossWave && <dd class="battlefield-hud-boss">{bossWave}</dd>}
        </div>
      </dl>
      {/* Always present, so screen readers announce the change. */}
      <span class="battlefield-hud-paused" aria-live="polite">
        {paused ? t('controls.paused') : ''}
      </span>
    </div>
  );
}
