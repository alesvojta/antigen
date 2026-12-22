import type { GameConfig, ImmuneCellTypeId, SlotSiteId } from '../data/config';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import { isSupportKind, type ImmuneCellKindId } from '../sim';
import { immuneCellStatsInSlot, slotSiteBonus, type ImmuneCellStats, type SlotSiteBonus } from '../sim';

/** GLOSSARY: Slot Site. Its translated name, e.g. "Blood Vessel". */
export function slotSiteName(slotSite: SlotSiteId): string {
  return t(`slotSites.names.${slotSite}`);
}

/** A Slot Site bonus as shown, e.g. "+20% range"; "no effect" when it gives nothing. */
export function slotSiteBonusText(bonus: SlotSiteBonus): string {
  const percent = (value: number) => formatStat(value * 100, getLanguage());
  const parts = (['range', 'attackSpeed', 'damage', 'antigenPresentation'] as const)
    .filter((stat) => bonus[stat] > 0)
    .map((stat) => t(`slotSites.bonuses.${stat}`, { value: percent(bonus[stat]) }));
  return parts.length === 0 ? t('slotSites.noEffect') : parts.join(t('slotSites.bonusSeparator'));
}

/** What a Slot Site gives a fighting Immune Cell (any combat kind; the UI's general description). */
function combatBonus(config: GameConfig, slotSite: SlotSiteId): SlotSiteBonus {
  const bonus = config.slotSites.bonuses[slotSite];
  return { range: bonus.rangeBonus ?? 0, attackSpeed: bonus.attackSpeedBonus ?? 0, damage: bonus.damageBonus ?? 0, antigenPresentation: 0 };
}

/**
 * The Slot Site and its bonus in one line, e.g. "Blood Vessel · +20% range":
 * the bonus for a fighting Immune Cell, or the given one (for the Immune Cell in the Slot).
 */
export function slotSiteHeading(config: GameConfig, slotSite: SlotSiteId, bonus: SlotSiteBonus = combatBonus(config, slotSite)): string {
  return t('slotSites.heading', { site: slotSiteName(slotSite), bonus: slotSiteBonusText(bonus) });
}

export interface SlotSiteBubble {
  /** The Slot Site's name. */
  readonly title: string;
  /** The bonus for fighting Immune Cells, then, once a Dendritic Cell is unlocked, its own. */
  readonly lines: readonly string[];
}

/**
 * The short bubble shown while a Slot (empty, occupied or locked) is hovered
 * on the battlefield: its Slot Site and bonus. `unlockedImmuneCellTypes` adds
 * a line per unlocked Dendritic Cell (GLOSSARY: Antigen Presentation), even "no effect".
 */
export function slotSiteBubble(
  config: GameConfig,
  slotSite: SlotSiteId,
  unlockedImmuneCellTypes: readonly ImmuneCellTypeId[],
): SlotSiteBubble {
  const supportLines = unlockedImmuneCellTypes
    .filter((kind) => isSupportKind(kind))
    .map((kind) => kindBonusText(config, slotSite, kind));
  return { title: slotSiteName(slotSite), lines: [slotSiteBonusText(combatBonus(config, slotSite)), ...supportLines] };
}

/** The bonus a Slot Site gives one Immune Cell kind, named, e.g. "Dendritic Cell: no effect". */
function kindBonusText(config: GameConfig, slotSite: SlotSiteId, kind: ImmuneCellKindId): string {
  return t('slotSites.forKind', { name: t(`immuneCells.names.${kind}`), bonus: slotSiteBonusText(slotSiteBonus(config, slotSite, kind)) });
}

/** One short stat beside an Immune Cell in the Slot menu. */
export interface SlotMenuStat {
  readonly key: string;
  readonly text: string;
  /** True when the Slot Site raises this stat. */
  readonly boosted: boolean;
}

/** Attack speed shows two decimals, so its small per-Level gains stay visible. */
const attackSpeedDecimals: FormatStatOptions = { smallValueDecimals: 2 };

/**
 * Short stats of an Immune Cell kind with `stats` (Slot Site bonus included)
 * and `bonus` from its Slot Site: damage, attack speed and range, or a
 * Dendritic Cell kind's damage bonus to neighbours. `presentationBonus` (a
 * neighbouring Dendritic Cell's Antigen Presentation) is included in the damage.
 */
export function slotMenuStats(
  kind: ImmuneCellKindId,
  stats: Pick<ImmuneCellStats, 'damage' | 'attacksPerSecond' | 'range' | 'antigenPresentation'>,
  bonus: SlotSiteBonus,
  presentationBonus = 0,
): SlotMenuStat[] {
  const language = getLanguage();
  if (isSupportKind(kind)) {
    const value = formatStat((stats.antigenPresentation?.damageBonus ?? 0) * 100, language);
    return [{ key: 'damageBonus', text: t('immuneCells.values.damageBonus', { value }), boosted: bonus.antigenPresentation > 0 }];
  }
  return [
    {
      key: 'damage',
      text: t('slotSites.stats.damage', { value: formatStat(stats.damage * (1 + presentationBonus), language) }),
      boosted: bonus.damage > 0,
    },
    {
      key: 'attackSpeed',
      text: t('immuneCells.values.attackSpeed', { value: formatStat(stats.attacksPerSecond, language, attackSpeedDecimals) }),
      boosted: bonus.attackSpeed > 0,
    },
    { key: 'range', text: t('slotSites.stats.range', { value: formatStat(stats.range, language) }), boosted: bonus.range > 0 },
  ];
}

export interface PlacementOption {
  /** Level 1 stats in this Slot, Slot Site bonus included. */
  readonly stats: readonly SlotMenuStat[];
  /** What the Slot Site gives this kind, e.g. "+20% range" or "no effect". */
  readonly bonus: string;
}

/** An Immune Cell Type offered in an empty Slot's menu: its stats there and the Slot Site bonus it would get. */
export function placementOption(config: GameConfig, immuneCellTypeId: ImmuneCellTypeId, slotSite: SlotSiteId): PlacementOption {
  const bonus = slotSiteBonus(config, slotSite, immuneCellTypeId);
  return {
    stats: slotMenuStats(immuneCellTypeId, immuneCellStatsInSlot(config, immuneCellTypeId, 1, slotSite), bonus),
    bonus: slotSiteBonusText(bonus),
  };
}

/**
 * Why an Immune Cell Type costing `cost` cannot be placed with `atp`, e.g.
 * "Not enough ATP: 13 more needed"; null when it can. The Slot menu gives it to
 * the focusable, unavailable option as its description.
 */
export function placementUnavailableReason(cost: number, atp: number): string | null {
  if (atp >= cost) return null;
  return t('immuneCells.notEnoughAtp', { missing: formatNumber(Math.ceil(cost - atp), getLanguage()) });
}
