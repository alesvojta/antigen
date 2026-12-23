import { formatNumber, getLanguage, t } from '../i18n';
import { isBossWave, type Run } from '../sim';

/** The compact HUD at the top centre of the battlefield (docs/design/progressive-reveal.md, Rozhodnutí M5-1). */
export interface BattlefieldHud {
  readonly wave: string;
  /** Rounded down: Run Upgrade costs are whole ATP, so "6 ATP" shown means a 6 ATP cost is affordable. */
  readonly atp: string;
  /** The Boss Wave label while the current Wave is one, else null. */
  readonly bossWave: string | null;
}

export function battlefieldHud(run: Pick<Run, 'config' | 'wave' | 'atp'>): BattlefieldHud {
  const language = getLanguage();
  return {
    wave: formatNumber(run.wave, language),
    atp: formatNumber(Math.floor(run.atp), language),
    bossWave: isBossWave(run.config, run.wave) ? t('hud.bossWave') : null,
  };
}
