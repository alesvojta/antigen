import { formatStat, getLanguage, t } from '../i18n';

/** Game time as m:ss. */
export function formatClock(totalSeconds: number): string {
  const whole = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(whole / 60);
  const seconds = String(whole % 60).padStart(2, '0');
  return t('hud.clock', { minutes, seconds });
}

/** Smallest HP shown while the Lymph Node is alive, so it never reads 0 before Collapse. */
const MIN_SHOWN_HP = 0.1;

/**
 * Lymph Node HP as "current / max HP". Both go through `formatStat`; current HP is
 * clamped to max HP, so rounding never shows more than the max, and to
 * `MIN_SHOWN_HP` while above 0.
 */
export function formatLymphNodeHp(hp: number, maxHp: number): string {
  const language = getLanguage();
  const shownHp = hp > 0 ? Math.max(Math.min(hp, maxHp), MIN_SHOWN_HP) : 0;
  return t('hud.hpValue', { hp: formatStat(shownHp, language), maxHp: formatStat(maxHp, language) });
}
