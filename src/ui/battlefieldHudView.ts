import { formatNumber, getLanguage, t } from '../i18n';
import { isBossWave, type Run } from '../sim';

/** The compact HUD at the top centre of the battlefield (docs/design/progressive-reveal.md, Rozhodnutí M5-1). */
export interface BattlefieldHud {
  readonly wave: string;
  /** The Boss Wave label while the current Wave is one, else null. */
  readonly bossWave: string | null;
}

export function battlefieldHud(run: Pick<Run, 'config' | 'wave'>): BattlefieldHud {
  return {
    wave: formatNumber(run.wave, getLanguage()),
    bossWave: isBossWave(run.config, run.wave) ? t('hud.bossWave') : null,
  };
}
