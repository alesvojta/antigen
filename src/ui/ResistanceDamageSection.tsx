import { useState } from 'preact/hooks';
import { t } from '../i18n';
import type { Run } from '../sim';
import { CollapsibleSection } from './CollapsibleSection';
import { damageOverview, type DamagePeriod } from './damageView';
import { DamageTypeIcon, ResistanceIndicators } from './ResistanceIndicators';

const periods: readonly DamagePeriod[] = ['run', 'lastWave'];

/**
 * "Resistance and damage": the Resistance indicators stay visible under the
 * heading; expanded, the damage overview follows (Run or last Wave). Appears
 * once an Immune Cell Type is unlocked (progressive reveal), also in Runs
 * without Mutation, where only the overview is there.
 */
export function ResistanceDamageSection({
  run,
  collapsed,
  onCollapsedChange,
}: {
  run: Run;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const [period, setPeriod] = useState<DamagePeriod>('run');
  if (run.unlockedImmuneCellTypes.length === 0) return null;
  return (
    <CollapsibleSection
      id="resistance-damage"
      class="resistance-damage"
      title={t('damage.sectionTitle')}
      pinned={<ResistanceIndicators run={run} />}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
    >
      <DamageOverviewPanel run={run} period={period} onPeriodChange={setPeriod} />
    </CollapsibleSection>
  );
}

function DamageOverviewPanel({
  run,
  period,
  onPeriodChange,
}: {
  run: Run;
  period: DamagePeriod;
  onPeriodChange: (period: DamagePeriod) => void;
}) {
  const overview = damageOverview(run, period);
  return (
    <div class="damage-overview">
      <div class="toggle-group damage-period" role="group" aria-label={t('damage.period')}>
        {periods.map((option) => (
          <button key={option} type="button" aria-pressed={period === option} onClick={() => onPeriodChange(option)}>
            {t(`damage.periods.${option}`)}
          </button>
        ))}
      </div>
      {overview ? (
        <>
          <p class="damage-summary">
            <span>
              {t('damage.total')} <strong>{overview.total}</strong>
            </span>
            <span>{overview.pathogensDestroyed}</span>
          </p>
          <ul class="damage-rows">
            {overview.rows.map((row) => (
              <li key={row.source} class="damage-row">
                <DamageTypeIcon damageType={row.damageType} />
                <span class="damage-row-name">
                  {row.name}
                  {row.growth && (
                    <span class="damage-growth" title={row.growth} aria-label={row.growth}>
                      ▲
                    </span>
                  )}
                </span>
                <span class="damage-row-value">{row.value}</span>
                <span class="damage-row-percent">{row.percent}</span>
                <span class="damage-bar" aria-hidden="true">
                  <span class={`damage-bar-fill damage-type-${row.damageType}`} style={{ width: `${row.share * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          {overview.growthLegend && <p class="damage-legend">{overview.growthLegend}</p>}
        </>
      ) : (
        <p class="hint">{t('damage.noWaveYet')}</p>
      )}
    </div>
  );
}
