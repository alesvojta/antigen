import type { GameConfig, ImmuneCellTypeId } from '../data/config';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import { immuneCellLevelStats, nextMilestoneLevel, type ImmuneCell } from '../sim';

/** Attack speed shows two decimals, so its small per-Level gains stay visible. */
const attackSpeedFormat: FormatStatOptions = { smallValueDecimals: 2 };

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
  const current = formatStat(immuneCellLevelStats(config, immuneCellTypeId, level).damage, language);
  const next = formatStat(immuneCellLevelStats(config, immuneCellTypeId, level + 1).damage, language);
  const milestone = nextMilestoneLevel(config, level) === level + 1;
  const text = milestone
    ? t('immuneCells.values.nextLevelMilestone', { current, next, multiplier: config.immuneCellLevels.milestoneDamageMultiplier })
    : t('immuneCells.values.nextLevelDamage', { current, next });
  return { text, milestone };
}

export interface ImmuneCellStatRow {
  /** Stable key for rendering. */
  readonly key: string;
  readonly label: string;
  readonly value: string;
  /** Short explanation of a mechanic, shown on hover. */
  readonly hint?: string;
  /** True for the Next Level row when the next Level is a milestone Level. */
  readonly milestone?: boolean;
}

/**
 * The stats the Immune Cell panel lists for an Immune Cell: the shared ones
 * (damage, Level, attack speed, range), then one row per mechanic its Immune
 * Cell Type has (Engulf and Digestion, splash, slow, Opsonization), each with a hint.
 */
export function immuneCellStatRows(
  config: GameConfig,
  immuneCell: Pick<ImmuneCell, 'immuneCellTypeId' | 'level' | 'damage' | 'damageMultiplier' | 'attacksPerSecond' | 'range'>,
): ImmuneCellStatRow[] {
  const language = getLanguage();
  const stat = (value: number) => formatStat(value, language);
  const typeConfig = config.immuneCellTypes[immuneCell.immuneCellTypeId];
  const preview = nextLevelPreview(config, immuneCell.immuneCellTypeId, immuneCell.level);
  const rows: ImmuneCellStatRow[] = [
    {
      key: 'damage',
      label: t('immuneCells.stats.damage'),
      value: t('immuneCells.values.damage', {
        value: stat(immuneCell.damage),
        damageType: t(`immuneCells.damageTypes.${typeConfig.damageType}`),
      }),
    },
  ];
  if (immuneCell.damageMultiplier > 1) {
    rows.push({
      key: 'damageMultiplier',
      label: t('immuneCells.stats.damageMultiplier'),
      value: t('immuneCells.values.damageMultiplier', { value: stat(immuneCell.damageMultiplier) }),
    });
  }
  rows.push(
    { key: 'nextLevel', label: t('immuneCells.stats.nextLevel'), value: preview.text, milestone: preview.milestone },
    {
      key: 'attackSpeed',
      label: t('immuneCells.stats.attackSpeed'),
      value: t('immuneCells.values.attackSpeed', { value: formatStat(immuneCell.attacksPerSecond, language, attackSpeedFormat) }),
    },
    { key: 'range', label: t('immuneCells.stats.range'), value: t('immuneCells.values.range', { value: stat(immuneCell.range) }) },
  );
  if ((typeConfig.engulfThreshold ?? 0) > 0) {
    rows.push(
      {
        key: 'engulf',
        label: t('immuneCells.stats.engulf'),
        value: t('immuneCells.values.engulf', { value: stat((typeConfig.engulfThreshold ?? 0) * 100) }),
        hint: t('immuneCells.hints.engulf'),
      },
      {
        key: 'digestion',
        label: t('immuneCells.stats.digestion'),
        value: t('immuneCells.values.digestion', { value: stat(typeConfig.digestionSeconds ?? 0) }),
        hint: t('immuneCells.hints.digestion'),
      },
    );
  }
  if (typeConfig.splashRadius !== undefined) {
    rows.push({
      key: 'splashRadius',
      label: t('immuneCells.stats.splashRadius'),
      value: t('immuneCells.values.splashRadius', { value: stat(typeConfig.splashRadius) }),
      hint: t('immuneCells.hints.splashRadius'),
    });
  }
  if (typeConfig.slow) {
    rows.push({
      key: 'slow',
      label: t('immuneCells.stats.slow'),
      value: t('immuneCells.values.slow', {
        value: stat(typeConfig.slow.strength * 100),
        seconds: stat(typeConfig.slow.durationSeconds),
      }),
      hint: t('immuneCells.hints.slow'),
    });
  }
  if (typeConfig.opsonization) {
    rows.push({
      key: 'opsonization',
      label: t('immuneCells.stats.opsonization'),
      value: t('immuneCells.values.opsonization', {
        value: stat(typeConfig.opsonization.strength * 100),
        seconds: stat(typeConfig.opsonization.durationSeconds),
      }),
      hint: t('immuneCells.hints.opsonization'),
    });
  }
  return rows;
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
