import type { GameConfig, ImmuneCellTypeId } from '../data/config';
import { formatNumber, getLanguage, t } from '../i18n';
import { immuneCellLevelStats, nextMilestoneLevel } from '../sim';

/** Progress toward the next milestone Level, e.g. "Level 7 — 3 to ×2". */
export function milestoneProgressText(config: GameConfig, level: number): string {
  return t('immuneCells.milestoneProgress', {
    level,
    count: nextMilestoneLevel(config, level) - level,
    multiplier: config.immuneCellLevels.milestoneDamageMultiplier,
  });
}

export interface NextLevelPreview {
  /** e.g. "50 → 55 damage", or "60 → 130 damage (milestone ×2)". */
  readonly text: string;
  /** True when the next Level is a milestone Level. */
  readonly milestone: boolean;
}

/** Damage now and after buying the next Level, calling out a milestone. */
export function nextLevelPreview(config: GameConfig, immuneCellTypeId: ImmuneCellTypeId, level: number): NextLevelPreview {
  const language = getLanguage();
  const current = formatNumber(immuneCellLevelStats(config, immuneCellTypeId, level).damage, language);
  const next = formatNumber(immuneCellLevelStats(config, immuneCellTypeId, level + 1).damage, language);
  const milestone = nextMilestoneLevel(config, level) === level + 1;
  const text = milestone
    ? t('immuneCells.values.nextLevelMilestone', { current, next, multiplier: config.immuneCellLevels.milestoneDamageMultiplier })
    : t('immuneCells.values.nextLevelDamage', { current, next });
  return { text, milestone };
}
