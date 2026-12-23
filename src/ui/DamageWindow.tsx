import { useState } from 'preact/hooks';
import { t } from '../i18n';
import type { Run } from '../sim';
import type { FloatingWindowState } from '../save';
import { damageOverview, type DamagePeriod } from './damageView';
import { Hint } from './Hint';
import { FloatingWindow } from './FloatingWindow';
import { DamageTypeIcon } from './ResistanceIndicators';
import { damageWindowAvailable } from './settingsView';

const periods: readonly DamagePeriod[] = ['run', 'lastWave'];

/**
 * The damage overview (Run or last Wave) as a floating window over the
 * battlefield. Appears only in Runs with Mutation, like the Resistance section
 * (progressive reveal, docs/design/progressive-reveal.md): only then does the
 * comparison decide anything.
 */
export function DamageWindow({
  run,
  state,
  onStateChange,
}: {
  run: Run;
  state: FloatingWindowState;
  onStateChange: (state: FloatingWindowState) => void;
}) {
  const [period, setPeriod] = useState<DamagePeriod>('run');
  if (!damageWindowAvailable(run)) return null;
  return (
    <FloatingWindow id="damage-window" class="damage-window" title={t('damage.windowTitle')} state={state} onStateChange={onStateChange}>
      <DamageOverviewPanel run={run} period={period} onPeriodChange={setPeriod} />
    </FloatingWindow>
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
      {/* Subtle text tabs, the active one underlined. */}
      <div class="text-tabs damage-period" role="group" aria-label={t('damage.period')}>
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
                    <Hint class="damage-growth" text={row.growth} label={row.growth}>
                      ▲
                    </Hint>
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
