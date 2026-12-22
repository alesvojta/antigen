import type { GameConfig, SlotSiteId } from '../data/config';
import { differentiatedTypeRole } from './differentiationView';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import {
  antigenPresentationAtLevel,
  immuneCellKind,
  immuneCellKindConfig,
  immuneCellLevelStats,
  immuneCellTypeOf,
  isSupportKind,
  nextMilestoneLevel,
  type CombatImmuneCellKindId,
  type ImmuneCell,
  type ImmuneCellKindId,
  type SupportImmuneCellKindId,
} from '../sim';
import { immuneCellStatsInSlot, slotSiteBonus } from '../sim';
import { slotSiteHeading } from './slotSiteView';

/** Attack speed shows two decimals, so its small per-Level gains stay visible. */
const attackSpeedFormat: FormatStatOptions = { smallValueDecimals: 2 };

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

/** The badge on the Level up button when the next Level is a milestone, e.g. "×2" (or "milestone" for a Dendritic Cell kind). */
export function milestoneBadgeText(config: GameConfig, kind: ImmuneCellKindId): string {
  return isSupportKind(kind)
    ? t('immuneCells.milestoneBadgeBonus')
    : t('immuneCells.milestoneBadge', { multiplier: config.immuneCellLevels.milestoneDamageMultiplier });
}

/** A damage bonus as shown, e.g. 0.25 → "+25%". */
function bonusText(bonus: number): string {
  return t('immuneCells.values.bonusPercent', { value: formatStat(bonus * 100, getLanguage()) });
}

export interface NextLevelPreview {
  /** e.g. "50 → 55 damage", or "60 → 130 damage (milestone ×2)". */
  readonly text: string;
  /** True when the next Level is a milestone Level. */
  readonly milestone: boolean;
}

/**
 * Stats of `kind` at `level`: in a Slot of `slotSite` with its bonus, else
 * without any (a kind compared on its own).
 */
function statsAt(config: GameConfig, kind: ImmuneCellKindId, level: number, slotSite: SlotSiteId | undefined) {
  if (slotSite !== undefined) return immuneCellStatsInSlot(config, kind, level, slotSite);
  return { ...immuneCellLevelStats(config, kind, level), antigenPresentation: antigenPresentationAtLevel(config, kind, level) };
}

/**
 * Damage (for a Dendritic Cell kind, the damage bonus) now and after buying
 * the next Level, calling out a milestone. `presentationBonus` is the
 * Antigen Presentation bonus the Immune Cell gets now (included in the damage
 * shown); `slotSite`, the Slot Site of its Slot (its bonus included).
 */
export function nextLevelPreview(
  config: GameConfig,
  kind: ImmuneCellKindId,
  level: number,
  presentationBonus = 0,
  slotSite?: SlotSiteId,
): NextLevelPreview {
  const language = getLanguage();
  const milestone = nextMilestoneLevel(config, level) === level + 1;
  if (isSupportKind(kind)) {
    const bonus = (at: number) => bonusText(statsAt(config, kind, at, slotSite).antigenPresentation!.damageBonus);
    const params = { current: bonus(level), next: bonus(level + 1) };
    const text = milestone
      ? t('immuneCells.values.nextLevelDamageBonusMilestone', params)
      : t('immuneCells.values.nextLevelDamageBonus', params);
    return { text, milestone };
  }
  const boost = 1 + presentationBonus;
  const current = formatStat(statsAt(config, kind, level, slotSite).damage * boost, language);
  const next = formatStat(statsAt(config, kind, level + 1, slotSite).damage * boost, language);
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
  /** A small tag beside the value (the damage boosted by Antigen Presentation, e.g. "+30% presentation"). */
  readonly badge?: string;
  /** Explains the tag, shown on hover. */
  readonly badgeHint?: string;
}

export interface PresentationBadge {
  /** e.g. "+30% presentation". */
  readonly label: string;
  readonly hint: string;
}

/**
 * The tag on a fighting Immune Cell boosted by Antigen Presentation
 * (`bonus` 0.3 = +30 %), for its damage in the panel and the Slot menu; null without a bonus.
 */
export function presentationBadge(bonus: number): PresentationBadge | null {
  if (bonus <= 0) return null;
  return {
    label: t('immuneCells.values.presentationBadge', { value: formatStat(bonus * 100, getLanguage()) }),
    hint: t('immuneCells.hints.presentationBadge'),
  };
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
 * A Dendritic Cell kind's rows: its damage bonus, the next Level's, its
 * Mutation slowdown ("None" for the Conventional Dendritic Cell) and reach.
 */
function antigenPresentationRows(
  config: GameConfig,
  kind: SupportImmuneCellKindId,
  level: number,
  slotSite: SlotSiteId | undefined,
): ImmuneCellStatRow[] {
  const presentation = statsAt(config, kind, level, slotSite).antigenPresentation!;
  const preview = nextLevelPreview(config, kind, level, 0, slotSite);
  const stat = (value: number) => formatStat(value, getLanguage());
  return [
    {
      key: 'damageBonus',
      label: t('immuneCells.stats.damageBonus'),
      value: t('immuneCells.values.damageBonus', { value: stat(presentation.damageBonus * 100) }),
      hint: t('immuneCells.hints.damageBonus'),
    },
    { key: 'nextLevel', label: t('immuneCells.stats.nextLevel'), value: preview.text, milestone: preview.milestone },
    {
      key: 'mutationSlowdown',
      label: t('immuneCells.stats.mutationSlowdown'),
      value:
        presentation.mutationSlowdown > 0
          ? t('immuneCells.values.mutationSlowdown', { value: stat(presentation.mutationSlowdown * 100) })
          : t('immuneCells.values.mutationSlowdownNone'),
      hint: t('immuneCells.hints.mutationSlowdown'),
    },
    {
      key: 'presentationRange',
      label: t('immuneCells.stats.presentationRange'),
      value: t('immuneCells.values.presentationRange', { value: stat(presentation.range) }),
      hint: t('immuneCells.hints.presentationRange'),
    },
  ];
}

/**
 * The stats the Immune Cell panel lists for an Immune Cell: the shared ones
 * (damage, Level, attack speed, range), then one row per mechanic its kind
 * (Immune Cell Type, or Differentiated Type once differentiated) has, each
 * with a hint. A Dendritic Cell kind lists its Antigen Presentation instead.
 * `presentationBonus` (GLOSSARY: Antigen Presentation, 0.3 = +30 %) is
 * included in the damage, Degranulation and Tissue Repair shown, and tags the damage.
 * With `slotSite` (GLOSSARY: Slot Site) the first row names it and its bonus
 * for this Immune Cell; the stats of `immuneCell` already include that bonus
 * (they come from the sim), the next Level and a Dendritic Cell's rows add it here.
 */
export function immuneCellStatRows(
  config: GameConfig,
  immuneCell: ImmuneCellStatsInput,
  presentationBonus = 0,
  slotSite?: SlotSiteId,
): ImmuneCellStatRow[] {
  const kind = immuneCellKind(immuneCell);
  const siteRows: ImmuneCellStatRow[] =
    slotSite === undefined
      ? []
      : [{ key: 'slotSite', label: t('slotSites.label'), value: slotSiteHeading(config, slotSite, slotSiteBonus(config, slotSite, kind)) }];
  const rows = isSupportKind(kind)
    ? antigenPresentationRows(config, kind, immuneCell.level, slotSite)
    : combatRows(config, kind, immuneCell, presentationBonus, slotSite);
  return [...siteRows, ...rows];
}

/** A fighting Immune Cell's rows (see `immuneCellStatRows`). */
function combatRows(
  config: GameConfig,
  kind: CombatImmuneCellKindId,
  immuneCell: ImmuneCellStatsInput,
  presentationBonus: number,
  slotSite: SlotSiteId | undefined,
): ImmuneCellStatRow[] {
  const language = getLanguage();
  const stat = (value: number) => formatStat(value, language);
  const typeConfig = immuneCellKindConfig(config, kind);
  const damageType = config.immuneCellTypes[immuneCellTypeOf(config, kind)].damageType;
  const preview = nextLevelPreview(config, kind, immuneCell.level, presentationBonus, slotSite);
  const boost = 1 + presentationBonus;
  const badge = presentationBadge(presentationBonus);
  const rows: ImmuneCellStatRow[] = [
    {
      key: 'damage',
      label: t('immuneCells.stats.damage'),
      value: t('immuneCells.values.damage', {
        value: stat(immuneCell.damage * boost),
        damageType: t(`immuneCells.damageTypes.${damageType}`),
      }),
      ...(badge && { badge: badge.label, badgeHint: badge.hint }),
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
        value: stat(immuneCell.damage * boost * typeConfig.degranulation.damageFractionPerSecond),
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
      value: t('immuneCells.values.tissueRepair', { value: stat(immuneCell.tissueRepairPerSecond * boost) }),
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
