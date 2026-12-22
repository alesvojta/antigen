import type { GameConfig } from '../data/config';
import { differentiatedTypeRole } from './differentiationView';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import {
  governingConfig,
  immuneCellKind,
  immuneCellLevelStats,
  immuneCellTypeOf,
  nextMilestoneLevel,
  type ImmuneCell,
  type ImmuneCellKindId,
} from '../sim';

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
export function nextLevelPreview(config: GameConfig, kind: ImmuneCellKindId, level: number): NextLevelPreview {
  const language = getLanguage();
  const current = formatStat(immuneCellLevelStats(config, kind, level).damage, language);
  const next = formatStat(immuneCellLevelStats(config, kind, level + 1).damage, language);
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

/** What the stat rows read from an Immune Cell. */
export type ImmuneCellStatsInput = Pick<
  ImmuneCell,
  | 'immuneCellTypeId'
  | 'differentiatedTypeId'
  | 'level'
  | 'damage'
  | 'damageMultiplier'
  | 'attacksPerSecond'
  | 'range'
  | 'tissueRepairPerSecond'
>;

/**
 * The stats the Immune Cell panel lists for an Immune Cell: the shared ones
 * (damage, Level, attack speed, range), then one row per mechanic its kind
 * (Immune Cell Type, or Differentiated Type once differentiated) has, each with a hint.
 */
export function immuneCellStatRows(config: GameConfig, immuneCell: ImmuneCellStatsInput): ImmuneCellStatRow[] {
  const language = getLanguage();
  const stat = (value: number) => formatStat(value, language);
  const kind = immuneCellKind(immuneCell);
  const typeConfig = governingConfig(config, immuneCell);
  const damageType = config.immuneCellTypes[immuneCellTypeOf(config, kind)].damageType;
  const preview = nextLevelPreview(config, kind, immuneCell.level);
  const rows: ImmuneCellStatRow[] = [
    {
      key: 'damage',
      label: t('immuneCells.stats.damage'),
      value: t('immuneCells.values.damage', {
        value: stat(immuneCell.damage),
        damageType: t(`immuneCells.damageTypes.${damageType}`),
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
    const engulf = stat((typeConfig.engulfThreshold ?? 0) * 100);
    rows.push(
      {
        key: 'engulf',
        label: t('immuneCells.stats.engulf'),
        value:
          typeConfig.opsonizedEngulfThreshold === undefined
            ? t('immuneCells.values.engulf', { value: engulf })
            : t('immuneCells.values.engulfOpsonized', { value: engulf, opsonized: stat(typeConfig.opsonizedEngulfThreshold * 100) }),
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
  if (typeConfig.net) {
    rows.push({
      key: 'net',
      label: t('immuneCells.stats.net'),
      value: t('immuneCells.values.net', {
        value: stat(typeConfig.net.slowStrength * 100),
        radius: stat(typeConfig.net.radius),
        seconds: stat(typeConfig.net.durationSeconds),
      }),
      hint: t('immuneCells.hints.net', { count: typeConfig.net.maxPerImmuneCell }),
    });
  }
  if (typeConfig.degranulation) {
    rows.push({
      key: 'degranulation',
      label: t('immuneCells.stats.degranulation'),
      value: t('immuneCells.values.degranulation', {
        value: stat(immuneCell.damage * typeConfig.degranulation.damageFractionPerSecond),
        seconds: stat(typeConfig.degranulation.durationSeconds),
      }),
      hint: t('immuneCells.hints.degranulation'),
    });
  }
  if ((typeConfig.antibodiesPerAttack ?? 1) > 1) {
    rows.push({
      key: 'antibodiesPerAttack',
      label: t('immuneCells.stats.antibodiesPerAttack'),
      value: t('immuneCells.values.antibodiesPerAttack', { count: typeConfig.antibodiesPerAttack ?? 1 }),
      hint: t('immuneCells.hints.antibodiesPerAttack'),
    });
  }
  if (typeConfig.targetPriority === 'mostHp') {
    rows.push({
      key: 'targetPriority',
      label: t('immuneCells.stats.targetPriority'),
      value: t('immuneCells.values.targetMostHp'),
      hint: t('immuneCells.hints.targetMostHp'),
    });
  }
  if (immuneCell.tissueRepairPerSecond > 0) {
    rows.push({
      key: 'tissueRepair',
      label: t('immuneCells.stats.tissueRepair'),
      value: t('immuneCells.values.tissueRepair', { value: stat(immuneCell.tissueRepairPerSecond) }),
      hint: t('immuneCells.hints.tissueRepair'),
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

/** The short role line of a differentiated Immune Cell, or null before Differentiation. */
export function immuneCellRole(
  immuneCell: Pick<ImmuneCell, 'differentiatedTypeId'>,
): string | null {
  return immuneCell.differentiatedTypeId === null ? null : differentiatedTypeRole(immuneCell.differentiatedTypeId);
}
