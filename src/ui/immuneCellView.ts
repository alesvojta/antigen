import type { GameConfig } from '../data/config';
import { formatNumber, formatStat, getLanguage, t } from '../i18n';
import { isSupportKind, nextMilestoneLevel, type ImmuneCellKindId } from '../sim';

/**
 * Progress toward the next milestone Level, e.g. "Level 7 — 3 to ×2"; for a
 * Dendritic Cell kind, whose milestones raise the damage bonus instead of
 * multiplying damage, "Level 7 — 3 to milestone".
 */
export function milestoneProgressText(config: GameConfig, level: number, kind?: ImmuneCellKindId): string {
  const count = nextMilestoneLevel(config, level) - level;
  if (kind !== undefined && isSupportKind(kind)) return t('immuneCells.milestoneProgressBonus', { level, count });
  return t('immuneCells.milestoneProgress', { level, count, multiplier: config.immuneCellLevels.milestoneDamageMultiplier });
}

/**
 * The badge on the Level up button when the next Level after `level` is a
 * milestone, e.g. "×2" (or "milestone" for a Dendritic Cell kind); null otherwise.
 */
export function levelUpMilestoneBadge(config: GameConfig, kind: ImmuneCellKindId, level: number): string | null {
  if (nextMilestoneLevel(config, level) !== level + 1) return null;
  return isSupportKind(kind)
    ? t('immuneCells.milestoneBadgeBonus')
    : t('immuneCells.milestoneBadge', { multiplier: config.immuneCellLevels.milestoneDamageMultiplier });
}

export interface PresentationBadge {
  /** e.g. "+30% presentation". */
  readonly label: string;
  readonly hint: string;
}

/**
 * The tag on a fighting Immune Cell boosted by Antigen Presentation
 * (`bonus` 0.3 = +30 %), for the Slot menu; null without a bonus.
 */
export function presentationBadge(bonus: number): PresentationBadge | null {
  if (bonus <= 0) return null;
  return {
    label: t('immuneCells.values.presentationBadge', { value: formatStat(bonus * 100, getLanguage()) }),
    hint: t('immuneCells.hints.presentationBadge'),
  };
}

export interface ApoptosisButtonText {
  /** "Apoptosis", or, waiting for the confirming second click, the ATP it returns. */
  readonly label: string;
  /** Explains Apoptosis and the share of the invested ATP it returns. */
  readonly hint: string;
}

/** Texts of the Apoptosis button (GLOSSARY: Apoptosis), before and while asking for confirmation. */
export function apoptosisButtonText(config: GameConfig, refund: number, confirming: boolean): ApoptosisButtonText {
  const language = getLanguage();
  return {
    label: confirming
      ? t('immuneCells.apoptosisConfirm', { refund: formatNumber(refund, language) })
      : t('immuneCells.apoptosis'),
    hint: t('immuneCells.apoptosisHint', { percent: formatStat(config.apoptosis.refundFraction * 100, language) }),
  };
}
