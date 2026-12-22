import type { DifferentiatedTypeId, GameConfig, ImmuneCellStatsConfig, SlotSiteId } from '../data/config';
import { synergies, type SynergyConfig, type SynergyId } from '../data/synergies';
import { formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import {
  antigenPresentationAtLevel,
  differentiatedTypesOf,
  canDifferentiate,
  immuneCellKind,
  immuneCellKindConfig,
  immuneCellLevelStats,
  immuneCellTypeOf,
  isSupportKind,
  tissueRepairAtLevel,
  type AntigenPresentation,
  type DamageType,
  type ImmuneCell,
  type ImmuneCellKindId,
} from '../sim';
import { immuneCellStatsInSlot } from '../sim';

/** A stat a Differentiation choice can change, in the order the choice lists them. */
export type DifferentiationStat =
  | 'damage'
  | 'attackSpeed'
  | 'damageBonus'
  | 'mutationSlowdown'
  | 'range'
  | 'engulf'
  | 'opsonizedEngulf'
  | 'digestion'
  | 'splashRadius'
  | 'slow'
  | 'opsonization'
  | 'antibodiesPerAttack'
  | 'targetPriority'
  | 'net'
  | 'degranulation'
  | 'tissueRepair';

/**
 * How a stat changes: better or worse (an arrow), or an ability the
 * Differentiated Type gains (a "+" badge) or loses (struck-through icon).
 */
export type StatChangeKind = 'better' | 'worse' | 'gained' | 'lost';

export interface StatChange {
  readonly stat: DifferentiationStat;
  readonly kind: StatChangeKind;
  /** Short value after Differentiation, or before it for a lost ability, e.g. "0.5 s". */
  readonly value: string;
  /** Hover text: the stat, now → after, and what it means, e.g. "Digestion: 1 s → 0.5 s\n…". */
  readonly hint: string;
}

/**
 * What a stat reads from an Immune Cell kind at a Level. A Dendritic Cell kind
 * has no fighting stats (empty `kind`, undefined damage and attack speed) but
 * an Antigen Presentation; the others have none.
 */
interface StatSource {
  readonly kind: Partial<ImmuneCellStatsConfig>;
  readonly damage: number | undefined;
  readonly attacksPerSecond: number | undefined;
  readonly range: number;
  readonly tissueRepairPerSecond: number;
  readonly antigenPresentation: AntigenPresentation | null;
}

interface StatDescriptor {
  readonly stat: DifferentiationStat;
  /**
   * Values to compare, most important first; undefined when the kind lacks
   * the stat (so it is gained or lost).
   */
  read(source: StatSource): readonly number[] | undefined;
  /** The single place that says which way is better: true when a larger value helps the player. */
  readonly higherIsBetter: boolean;
  label(): string;
  /** Short value for the button. */
  short(values: readonly number[]): string;
  /** Fuller value for the hover text; defaults to the short one. */
  detail?(values: readonly number[]): string;
  /** Part of another stat: not listed as lost when that one is lost too. */
  readonly partOf?: DifferentiationStat;
}

/** Attack speed shows two decimals, so its small per-Level gains stay visible. */
const attackSpeedFormat: FormatStatOptions = { smallValueDecimals: 2 };
const stat = (value: number) => formatStat(value, getLanguage());
const percent = (fraction: number) => stat(fraction * 100);
const engulfThreshold = (kind: Partial<ImmuneCellStatsConfig>) => kind.engulfThreshold ?? 0;

const descriptors: readonly StatDescriptor[] = [
  {
    stat: 'damage',
    read: (s) => (s.damage === undefined ? undefined : [s.damage]),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.damage'),
    short: ([v]) => t('immuneCells.differentiation.values.damage', { value: stat(v!) }),
  },
  {
    stat: 'attackSpeed',
    read: (s) => (s.attacksPerSecond === undefined ? undefined : [s.attacksPerSecond]),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.attackSpeed'),
    short: ([v]) =>
      t('immuneCells.differentiation.values.attackSpeed', { value: formatStat(v!, getLanguage(), attackSpeedFormat) }),
  },
  {
    stat: 'damageBonus',
    read: (s) => (s.antigenPresentation ? [s.antigenPresentation.damageBonus] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.damageBonus'),
    short: ([v]) => t('immuneCells.differentiation.values.damageBonus', { value: percent(v!) }),
  },
  {
    // No slowdown (Conventional Dendritic Cell) counts as a lost ability.
    stat: 'mutationSlowdown',
    read: (s) => ((s.antigenPresentation?.mutationSlowdown ?? 0) > 0 ? [s.antigenPresentation!.mutationSlowdown] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.mutationSlowdown'),
    short: ([v]) => t('immuneCells.differentiation.values.mutationSlowdown', { value: percent(v!) }),
  },
  {
    stat: 'range',
    read: (s) => [s.range],
    higherIsBetter: true,
    label: () => t('immuneCells.stats.range'),
    short: ([v]) => t('immuneCells.differentiation.values.range', { value: stat(v!) }),
  },
  {
    stat: 'engulf',
    read: (s) => (engulfThreshold(s.kind) > 0 ? [engulfThreshold(s.kind)] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.engulf'),
    short: ([v]) => t('immuneCells.differentiation.values.engulf', { value: percent(v!) }),
  },
  {
    stat: 'opsonizedEngulf',
    read: (s) =>
      engulfThreshold(s.kind) > 0 && s.kind.opsonizedEngulfThreshold !== undefined
        ? [s.kind.opsonizedEngulfThreshold]
        : undefined,
    higherIsBetter: true,
    partOf: 'engulf',
    label: () => t('immuneCells.differentiation.opsonizedEngulf'),
    short: ([v]) => t('immuneCells.differentiation.values.opsonizedEngulf', { value: percent(v!) }),
  },
  {
    // Digestion goes with Engulf: without Engulf it is not listed at all.
    stat: 'digestion',
    read: (s) => (engulfThreshold(s.kind) > 0 && s.kind.digestionSeconds ? [s.kind.digestionSeconds] : undefined),
    higherIsBetter: false,
    partOf: 'engulf',
    label: () => t('immuneCells.stats.digestion'),
    short: ([v]) => t('immuneCells.differentiation.values.digestion', { value: stat(v!) }),
  },
  {
    stat: 'splashRadius',
    read: (s) => (s.kind.splashRadius === undefined ? undefined : [s.kind.splashRadius]),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.splashRadius'),
    short: ([v]) => t('immuneCells.differentiation.values.splashRadius', { value: stat(v!) }),
  },
  {
    stat: 'slow',
    read: (s) => (s.kind.slow ? [s.kind.slow.strength, s.kind.slow.durationSeconds] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.slow'),
    short: ([v]) => t('immuneCells.differentiation.values.slow', { value: percent(v!) }),
    detail: ([v, seconds]) => t('immuneCells.differentiation.details.slow', { value: percent(v!), seconds: stat(seconds!) }),
  },
  {
    stat: 'opsonization',
    read: (s) => (s.kind.opsonization ? [s.kind.opsonization.strength, s.kind.opsonization.durationSeconds] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.opsonization'),
    short: ([v]) => t('immuneCells.differentiation.values.opsonization', { value: percent(v!) }),
    detail: ([v, seconds]) =>
      t('immuneCells.differentiation.details.opsonization', { value: percent(v!), seconds: stat(seconds!) }),
  },
  {
    stat: 'antibodiesPerAttack',
    // One antibody is the usual attack, not an ability.
    read: (s) => ((s.kind.antibodiesPerAttack ?? 1) > 1 ? [s.kind.antibodiesPerAttack ?? 1] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.antibodiesPerAttack'),
    short: ([v]) => t('immuneCells.differentiation.values.antibodiesPerAttack', { value: v! }),
    detail: ([v]) => t('immuneCells.differentiation.details.antibodiesPerAttack', { value: v! }),
  },
  {
    stat: 'targetPriority',
    read: (s) => (s.kind.targetPriority === 'mostHp' ? [1] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.targetPriority'),
    short: () => t('immuneCells.differentiation.values.targetPriority'),
    detail: () => t('immuneCells.differentiation.details.targetPriority'),
  },
  {
    stat: 'net',
    read: (s) => (s.kind.net ? [s.kind.net.slowStrength, s.kind.net.durationSeconds, s.kind.net.radius] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.net'),
    short: ([v]) => t('immuneCells.differentiation.values.net', { value: percent(v!) }),
    detail: ([v, seconds, radius]) =>
      t('immuneCells.differentiation.details.net', { value: percent(v!), seconds: stat(seconds!), radius: stat(radius!) }),
  },
  {
    stat: 'degranulation',
    read: (s) =>
      s.kind.degranulation
        ? [(s.damage ?? 0) * s.kind.degranulation.damageFractionPerSecond, s.kind.degranulation.durationSeconds]
        : undefined,
    higherIsBetter: true,
    label: () => t('immuneCells.stats.degranulation'),
    short: ([v]) => t('immuneCells.differentiation.values.degranulation', { value: stat(v!) }),
    detail: ([v, seconds]) =>
      t('immuneCells.differentiation.details.degranulation', { value: stat(v!), seconds: stat(seconds!) }),
  },
  {
    stat: 'tissueRepair',
    read: (s) => (s.tissueRepairPerSecond > 0 ? [s.tissueRepairPerSecond] : undefined),
    higherIsBetter: true,
    label: () => t('immuneCells.stats.tissueRepair'),
    short: ([v]) => t('immuneCells.differentiation.values.tissueRepair', { value: stat(v!) }),
  },
];

/** Stats of `kind` at `level`; in a Slot of `slotSite`, its bonus included. */
function statSource(config: GameConfig, kind: ImmuneCellKindId, level: number, slotSite: SlotSiteId | undefined): StatSource {
  const levelStats =
    slotSite === undefined
      ? {
          ...immuneCellLevelStats(config, kind, level),
          tissueRepairPerSecond: tissueRepairAtLevel(config, kind, level),
          antigenPresentation: antigenPresentationAtLevel(config, kind, level),
        }
      : immuneCellStatsInSlot(config, kind, level, slotSite);
  const support = isSupportKind(kind);
  return {
    kind: support ? {} : immuneCellKindConfig(config, kind),
    damage: support ? undefined : levelStats.damage,
    attacksPerSecond: support ? undefined : levelStats.attacksPerSecond,
    range: levelStats.range,
    tissueRepairPerSecond: levelStats.tissueRepairPerSecond,
    antigenPresentation: levelStats.antigenPresentation,
  };
}

/** −1, 0 or 1: how `after` compares with `before`, value by value, most important first. */
function compare(before: readonly number[], after: readonly number[]): number {
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    const difference = (after[i] ?? 0) - (before[i] ?? 0);
    if (Math.abs(difference) > 1e-9) return Math.sign(difference);
  }
  return 0;
}

/**
 * Every stat that differs between two Immune Cell kinds at a Level, in a fixed
 * order, each with whether it gets better or worse for the player (or is
 * gained or lost). In a Slot of `slotSite` both include its bonus.
 */
export function statChanges(
  config: GameConfig,
  from: ImmuneCellKindId,
  to: ImmuneCellKindId,
  level: number,
  slotSite?: SlotSiteId,
): StatChange[] {
  const before = statSource(config, from, level, slotSite);
  const after = statSource(config, to, level, slotSite);
  const none = t('immuneCells.differentiation.none');
  const changes: StatChange[] = [];
  const lost = new Set<DifferentiationStat>();
  for (const descriptor of descriptors) {
    const was = descriptor.read(before);
    const will = descriptor.read(after);
    if (was === undefined && will === undefined) continue;
    let kind: StatChangeKind;
    if (was === undefined) kind = 'gained';
    else if (will === undefined) {
      lost.add(descriptor.stat);
      if (descriptor.partOf && lost.has(descriptor.partOf)) continue;
      kind = 'lost';
    } else {
      const direction = compare(was, will);
      if (direction === 0) continue;
      kind = direction > 0 === descriptor.higherIsBetter ? 'better' : 'worse';
    }
    const detail = (values: readonly number[] | undefined) =>
      values === undefined ? none : (descriptor.detail ?? descriptor.short)(values);
    const hint = `${t('immuneCells.differentiation.change', {
      label: descriptor.label(),
      before: detail(was),
      after: detail(will),
    })}\n${t(`immuneCells.differentiation.statHints.${descriptor.stat}`)}`;
    changes.push({
      stat: descriptor.stat,
      kind,
      value: descriptor.short((kind === 'lost' ? was : will)!),
      hint,
    });
  }
  return changes;
}

/** One-line role of a Differentiated Type, e.g. "Heals the Lymph Node". */
export function differentiatedTypeRole(differentiatedTypeId: DifferentiatedTypeId): string {
  return t(`immuneCells.differentiation.roles.${differentiatedTypeId}`);
}

export interface SynergyLine {
  readonly id: SynergyId;
  readonly text: string;
  /** Icons of the partner: Damage Types of the partner kinds, or the Lymph Node (neutral) for a Run Upgrade. */
  readonly partnerIcons: readonly DamageType[];
  /** True when a partner is placed in the Run (or the Run Upgrade bought). */
  readonly active: boolean;
  /** Hover text: whether and why it is active. */
  readonly hint: string;
}

/** What decides whether a synergy is active right now. */
export interface SynergyContext {
  /** Kinds of the Immune Cells placed in the Run. */
  readonly placedKinds: readonly ImmuneCellKindId[];
  /** Run Upgrade Levels bought in the Run. */
  readonly runUpgradeLevels: Readonly<Partial<Record<string, number>>>;
}

function synergyText(config: GameConfig, synergy: SynergyConfig): string {
  if (synergy.id === 'm1EngulfOpsonized') {
    return t(synergy.i18nKey, { percent: percent(config.differentiatedTypes.m1Macrophage.opsonizedEngulfThreshold ?? 0) });
  }
  return t(synergy.i18nKey);
}

/**
 * Synergies a kind shows (docs/design/differentiation.md "Synergie"), each active when a partner is
 * on the battlefield or the partner Run Upgrade is bought.
 */
export function synergyLines(config: GameConfig, kind: ImmuneCellKindId, context: SynergyContext): SynergyLine[] {
  return synergies
    .filter((synergy) => synergy.shownOn.includes(kind))
    .map((synergy) => {
      const { partner } = synergy;
      if ('runUpgrade' in partner) {
        const active = (context.runUpgradeLevels[partner.runUpgrade] ?? 0) > 0;
        return {
          id: synergy.id,
          text: synergyText(config, synergy),
          partnerIcons: ['neutral'],
          active,
          hint: t(active ? 'immuneCells.synergyUpgradeBought' : 'immuneCells.synergyUpgradeMissing'),
        };
      }
      const active = context.placedKinds.some((placed) => !isSupportKind(placed) && partner.kinds.includes(placed));
      const partnerIcons = [
        ...new Set(partner.kinds.map((partnerKind) => config.immuneCellTypes[immuneCellTypeOf(config, partnerKind)].damageType)),
      ];
      return {
        id: synergy.id,
        text: synergyText(config, synergy),
        partnerIcons,
        active,
        hint: t(active ? 'immuneCells.synergyPartnerPlaced' : 'immuneCells.synergyPartnerMissing'),
      };
    });
}

export interface DifferentiationChoice {
  readonly differentiatedTypeId: DifferentiatedTypeId;
  readonly name: string;
  /** One short line on what it is for, e.g. "Heals the Lymph Node". */
  readonly role: string;
  /** Hover text of the button: a longer description and that the choice is free but permanent. */
  readonly description: string;
  /** Every stat that differs from the Immune Cell now, at its current Level. */
  readonly changes: readonly StatChange[];
  /** Synergies the Differentiated Type shows, active against the current lineup. */
  readonly synergies: readonly SynergyLine[];
  /**
   * Everything the hover texts say, for the hint beside the button (touch and
   * keyboard): the description, then each stat change and synergy, a blank
   * line between them.
   */
  readonly details: string;
}

/**
 * The Differentiated Types an Immune Cell can choose while its
 * Differentiation choice is open (GLOSSARY: Differentiation), each compared
 * with the Immune Cell now at its current Level (in a Slot of `slotSite`,
 * its bonus included); empty when the choice is not open.
 */
export function differentiationChoices(
  config: GameConfig,
  immuneCell: Pick<ImmuneCell, 'immuneCellTypeId' | 'differentiatedTypeId' | 'level'>,
  context: SynergyContext = { placedKinds: [], runUpgradeLevels: {} },
  slotSite?: SlotSiteId,
): DifferentiationChoice[] {
  if (!canDifferentiate(immuneCell, config)) return [];
  const { immuneCellTypeId, level } = immuneCell;
  return differentiatedTypesOf(config, immuneCellTypeId).map((differentiatedTypeId) => {
    const description = `${t(`immuneCells.differentiation.descriptions.${differentiatedTypeId}`)}\n${t('immuneCells.differentiation.hint')}`;
    const changes = statChanges(config, immuneCellTypeId, differentiatedTypeId, level, slotSite);
    const synergies = synergyLines(config, differentiatedTypeId, context);
    return {
      differentiatedTypeId,
      name: t(`immuneCells.names.${differentiatedTypeId}`),
      role: differentiatedTypeRole(differentiatedTypeId),
      description,
      changes,
      synergies,
      details: [description, ...changes.map((change) => change.hint), ...synergies.map(synergyHint)].join('\n\n'),
    };
  });
}

/** A synergy line's hover text, e.g. "Synergy: Stacks with Regeneration\nInactive: …". */
export function synergyHint(line: SynergyLine): string {
  return `${t('immuneCells.synergy')}: ${line.text}\n${line.hint}`;
}

/** The lineup and Run Upgrades of a Run, as the synergies read them. */
export function synergyContext(run: {
  readonly slots: readonly { readonly immuneCell: Pick<ImmuneCell, 'immuneCellTypeId' | 'differentiatedTypeId'> | null }[];
  readonly runUpgrades: Readonly<Partial<Record<string, { readonly level: number }>>>;
}): SynergyContext {
  return {
    placedKinds: run.slots.flatMap((slot) => (slot.immuneCell ? [immuneCellKind(slot.immuneCell)] : [])),
    runUpgradeLevels: Object.fromEntries(Object.entries(run.runUpgrades).map(([id, state]) => [id, state?.level ?? 0])),
  };
}
