import { config } from '../data/config';
import type { OfflineGainReport } from '../game/controller';
import { t } from '../i18n';

/** Texts of the Welcome back card (docs/design/offline-gain.md: Hláška po návratu). */
export interface OfflineGainView {
  /** How long the game was away, e.g. "2 hours 5 minutes". */
  readonly away: string;
  /** Memory gained, e.g. "+120". */
  readonly memory: string;
  /** Shown when the away time was cut to the cap; null otherwise. */
  readonly cappedNote: string | null;
}

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function offlineGainView(gain: OfflineGainReport): OfflineGainView {
  return {
    away: formatAwayDuration(gain.awaySeconds),
    memory: t('offlineGain.memoryValue', { memory: gain.memory }),
    cappedNote: gain.capped ? t('offlineGain.capped', { count: config.offlineGain.maxAwayHours }) : null,
  };
}

/**
 * Time away, rounded down, in its two largest units: minutes under an hour,
 * hours and minutes under a day, days and hours beyond; a zero second unit is left out.
 */
function formatAwayDuration(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const days = Math.floor(whole / DAY);
  const hours = Math.floor((whole % DAY) / HOUR);
  const minutes = Math.floor((whole % HOUR) / MINUTE);
  const parts =
    days > 0
      ? [t('offlineGain.days', { count: days }), hours > 0 && t('offlineGain.hours', { count: hours })]
      : hours > 0
        ? [t('offlineGain.hours', { count: hours }), minutes > 0 && t('offlineGain.minutes', { count: minutes })]
        : [t('offlineGain.minutes', { count: minutes })];
  return parts.filter(Boolean).join(' ');
}
