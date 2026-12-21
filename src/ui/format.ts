import { t } from '../i18n';

/** Game time as m:ss. */
export function formatClock(totalSeconds: number): string {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = String(whole % 60).padStart(2, '0');
  return t('hud.clock', { minutes, seconds });
}
