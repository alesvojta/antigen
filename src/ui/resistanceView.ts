import type { GameConfig } from '../data/config';
import { formatStat, getLanguage, t } from '../i18n';
import { resistedDamageTypes, type Mutation, type ResistedDamageType, type Run, type Vaccination } from '../sim';

/** Below this, a Resistance change counts as none (float noise). */
const CHANGE_EPSILON = 1e-9;

export interface ResistanceIndicator {
  readonly damageType: ResistedDamageType;
  /** Current Resistance, e.g. "8.4%". */
  readonly value: string;
  /** Direction of the last Mutation's change, or null when it did not change. */
  readonly trend: 'up' | 'down' | null;
  /** The last Mutation's change, e.g. "+2.1%" or "−2%"; empty without a trend. */
  readonly change: string;
  /** Accessible label naming the Damage Type, e.g. "Chemical Resistance: 12% (−2%)". */
  readonly label: string;
}

/** A Resistance or a change (fraction) as a percentage, e.g. 0.084 → "8.4%". */
function percent(fraction: number): string {
  return t('resistance.percent', { value: formatStat(Math.abs(fraction) * 100, getLanguage()) });
}

function signedPercent(fraction: number): string {
  return `${fraction < 0 ? '−' : '+'}${percent(fraction)}`;
}

/** The Resistance indicators of the HUD, or null while Mutation is off in this Run (indicators hidden). */
export function resistanceIndicators(
  run: Pick<Run, 'mutationEnabled' | 'resistance' | 'lastMutation'>,
): ResistanceIndicator[] | null {
  if (!run.mutationEnabled) return null;
  return resistedDamageTypes.map((damageType) => {
    const delta = run.lastMutation?.changes[damageType] ?? 0;
    const trend = delta > CHANGE_EPSILON ? 'up' : delta < -CHANGE_EPSILON ? 'down' : null;
    const value = percent(run.resistance[damageType]);
    const change = trend ? signedPercent(delta) : '';
    const name = t(`resistance.names.${damageType}`);
    const label = trend ? t('resistance.labelWithChange', { name, value, change }) : t('resistance.label', { name, value });
    return { damageType, value, trend, change, label };
  });
}

/** Hover hint on the Resistance indicators: how Mutation raises and lowers Resistance. */
export function resistanceHint(config: GameConfig): string {
  return t('resistance.hint', { threshold: percent(config.mutation.decayBelowShare) });
}

export interface MutationNoticeItem {
  readonly damageType: ResistedDamageType;
  /** The Resistance increase, e.g. "+4%". */
  readonly change: string;
  /** The Damage Type's name, shown on hover over its icon, e.g. "Chemical". */
  readonly name: string;
  /** Accessible label for the item, e.g. "Chemical +4%". */
  readonly label: string;
}

export interface MutationNoticeText {
  readonly title: string;
  /** Text before the items, e.g. "Resistance:". */
  readonly label: string;
  /** Every Resistance increase, largest first. */
  readonly items: readonly MutationNoticeItem[];
  /** "Antigen Presentation slowed the Mutation by 30%." when a Dendritic Cell shrank the increases, else null. */
  readonly slowedBy: string | null;
}

/**
 * The notice after a Mutation that raised some Resistance: a title, and an
 * item per increase (largest first); null when nothing rose. Drops show only
 * as the indicators' arrows.
 */
export function mutationNotice(mutation: Mutation | null): MutationNoticeText | null {
  if (!mutation) return null;
  const increases = resistedDamageTypes
    .filter((damageType) => mutation.changes[damageType] > CHANGE_EPSILON)
    .sort((a, b) => mutation.changes[b] - mutation.changes[a]);
  if (increases.length === 0) return null;
  const items = increases.map((damageType) => {
    const name = t(`notices.mutationDamageTypes.${damageType}`);
    const change = signedPercent(mutation.changes[damageType]);
    return { damageType, change, name, label: t('notices.mutationChange', { damageType: name, change }) };
  });
  const slowedBy = mutation.slowdown > CHANGE_EPSILON ? t('notices.mutationSlowed', { percent: percent(mutation.slowdown) }) : null;
  return { title: t('notices.mutationTitle'), label: t('notices.mutationLabel'), items, slowedBy };
}

/** The notice after a Vaccination: its title and the drop, e.g. "−15% Chemical Resistance". */
export function vaccinationNotice(vaccination: Vaccination): { readonly title: string; readonly detail: string } {
  return {
    title: t('notices.vaccinationTitle'),
    detail: t('notices.vaccinationDetail', {
      change: signedPercent(-vaccination.resistanceDrop),
      resistance: t(`notices.vaccinationResistances.${vaccination.damageType}`),
    }),
  };
}
