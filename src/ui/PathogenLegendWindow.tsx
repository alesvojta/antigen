import { t } from '../i18n';
import type { FloatingWindowState } from '../save';
import type { Run } from '../sim';
import { FloatingWindow } from './FloatingWindow';
import { PathogenIcon } from './PathogenIcon';
import { pathogenLegend } from './pathogenLegendView';

/**
 * The Pathogen legend (docs/design/pathogens.md: Legenda Pathogenů) as a floating window over
 * the battlefield: the Pathogen Types of the current Wave, main type first,
 * each with its battlefield icon, name and a short description. A type new in
 * the Run is highlighted for the first seconds of its Wave; a boss is first,
 * labelled "Boss".
 */
export function PathogenLegendWindow({
  run,
  state,
  onStateChange,
}: {
  run: Run;
  state: FloatingWindowState;
  onStateChange: (state: FloatingWindowState) => void;
}) {
  const rows = pathogenLegend(run);
  return (
    <FloatingWindow
      id="pathogen-legend"
      class="pathogen-legend-window"
      title={t('pathogenLegend.windowTitle')}
      state={state}
      onStateChange={onStateChange}
    >
      <ul class="pathogen-legend">
        {rows.map((row) => (
          <li key={row.pathogenTypeId} class={`pathogen-legend-row${row.isNew ? ' pathogen-legend-row-new' : ''}`}>
            <PathogenIcon pathogenTypeId={row.pathogenTypeId} />
            <div class="pathogen-legend-text">
              <span class="pathogen-legend-name">
                <span aria-label={row.isNew ? t('pathogenLegend.newLabel', { name: row.name }) : undefined}>{row.name}</span>
                {row.isBoss && <span class="pathogen-legend-boss">{t('pathogenLegend.boss')}</span>}
                {row.isNew && (
                  <span class="pathogen-legend-new" aria-hidden="true">
                    {t('pathogenLegend.new')}
                  </span>
                )}
              </span>
              <span class="pathogen-legend-description">{row.description}</span>
            </div>
          </li>
        ))}
      </ul>
    </FloatingWindow>
  );
}
