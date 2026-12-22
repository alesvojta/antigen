import type { DifferentiatedTypeId, ImmuneCellTypeId } from '../data/config';
import { formatNumber, formatStat, getLanguage, t } from '../i18n';
import {
  damageSourceDamageType,
  damageSources,
  immuneCellKind,
  mutationShares,
  resistanceGrows,
  type DamageRecord,
  type DamageSource,
  type DamageType,
  type Run,
} from '../sim';

/** Which stretch of the Run the damage overview shows. */
export type DamagePeriod = 'run' | 'lastWave';

export interface DamageOverviewRow {
  readonly source: DamageSource;
  readonly damageType: DamageType;
  /** "Neutrophil ×2" (Immune Cells placed now; no count when none are left), or "Lymph Node". */
  readonly name: string;
  /** HP removed, e.g. "1.45K". */
  readonly value: string;
  /** Share of all damage, Lymph Node included, e.g. "42%". */
  readonly percent: string;
  /** The same share as a fraction, for the bar. */
  readonly share: number;
  /**
   * In the last Wave with Mutation on: why this Damage Type's Resistance grows
   * at the Mutation (its share of the non-Neutral damage), else null (also
   * when the Resistance is already at its cap, `mutation.maxResistance`).
   */
  readonly growth: string | null;
}

export interface DamageOverview {
  /** Total damage, e.g. "2K". */
  readonly total: string;
  /** e.g. "42 Pathogens destroyed". */
  readonly pathogensDestroyed: string;
  /** Largest first. */
  readonly rows: readonly DamageOverviewRow[];
  /** What ▲ means, when rows can have it (last Wave, Mutation on); else null. */
  readonly growthLegend: string | null;
}

/** What the overview reads from a Run: only the kinds of the placed Immune Cells matter from the Slots. */
export type DamageOverviewInput = Pick<Run, 'config' | 'mutationEnabled' | 'resistance' | 'damageThisRun' | 'damageLastWave'> & {
  readonly slots: readonly {
    readonly immuneCell: {
      readonly immuneCellTypeId: ImmuneCellTypeId;
      readonly differentiatedTypeId?: DifferentiatedTypeId | null;
    } | null;
  }[];
};

/** A fraction as a percentage, e.g. 0.425 → "43%". */
function percent(fraction: number): string {
  return t('resistance.percent', { value: formatStat(fraction * 100, getLanguage()) });
}

/**
 * The damage overview for the whole Run or the previous Wave (null before the
 * first Wave is completed): a row per Immune Cell kind (Immune Cell Type or
 * Differentiated Type) placed now or with damage in that period, and one for
 * the Lymph Node.
 */
export function damageOverview(run: DamageOverviewInput, period: DamagePeriod): DamageOverview | null {
  const record: DamageRecord | null = period === 'run' ? run.damageThisRun : run.damageLastWave;
  if (!record) return null;
  const language = getLanguage();
  const total = damageSources.reduce((sum, source) => sum + record.bySource[source], 0);
  const shares = period === 'lastWave' && run.mutationEnabled ? mutationShares(run.config, record) : null;
  const threshold = percent(run.config.mutation.decayBelowShare);
  const placed = (source: DamageSource) =>
    run.slots.filter(
      (slot) => slot.immuneCell && immuneCellKind({ differentiatedTypeId: null, ...slot.immuneCell }) === source,
    ).length;

  const rows = damageSources
    .filter((source) => source === 'lymphNode' || placed(source) > 0 || record.bySource[source] > 0)
    .map((source): DamageOverviewRow => {
      const damage = record.bySource[source];
      const share = total > 0 ? damage / total : 0;
      if (source === 'lymphNode') {
        return { source, damageType: 'neutral', name: t('damage.lymphNode'), value: formatNumber(Math.round(damage), language), percent: percent(share), share, growth: null };
      }
      const damageType = damageSourceDamageType(run.config, source);
      const count = placed(source);
      const typeName = t(`immuneCells.names.${source}`);
      const name = count > 0 ? t('damage.immuneCellCount', { name: typeName, count }) : typeName;
      const resistedShare = shares && damageType !== 'neutral' ? shares[damageType] : null;
      const growth =
        resistedShare !== null &&
        damageType !== 'neutral' &&
        resistanceGrows(run.config, resistedShare) &&
        run.resistance[damageType] < run.config.mutation.maxResistance
          ? t('damage.growth', { share: percent(resistedShare), threshold })
          : null;
      return { source, damageType, name, value: formatNumber(Math.round(damage), language), percent: percent(share), share, growth };
    })
    .sort((a, b) => b.share - a.share);

  return {
    total: formatNumber(Math.round(total), language),
    pathogensDestroyed: t('damage.pathogensDestroyed', { count: record.pathogensDestroyed }),
    rows,
    growthLegend: period === 'lastWave' && run.mutationEnabled ? t('damage.growthLegend', { threshold }) : null,
  };
}
