import type { JSX } from 'preact';
import { t } from '../i18n';
import type { DamageType, Run } from '../sim';
import { Hint } from './Hint';
import { resistanceHint, resistanceIndicators, type MutationNoticeText } from './resistanceView';

/**
 * Damage Type icons, told apart by shape as well as colour (DESIGN UX:
 * deuteranopia-safe): Phagocytosis a cell with an engulfing notch, Chemical a
 * burst, Targeted an antibody Y, Neutral (the Lymph Node) a plain diamond.
 * Colours are set in styles.css.
 */
const icons: Record<DamageType, JSX.Element> = {
  phagocytosis: <path d="M8 1.5a6.5 6.5 0 1 0 5.6 9.8L8 8l5.6-3.3A6.5 6.5 0 0 0 8 1.5Z" />,
  chemical: (
    <path d="M8 0.5l1.6 4.1 4.2-1.4-2.3 3.8 3.8 2.3-4.4.6.6 4.4-3.5-2.7-3.5 2.7.6-4.4-4.4-.6 3.8-2.3L2.2 3.2l4.2 1.4Z" />
  ),
  targeted: <path d="M3 1.5 8 7l5-5.5 1.6 1.4L9.1 8.6V15H6.9V8.6L1.4 2.9Z" />,
  neutral: <path d="M8 1.5 14.5 8 8 14.5 1.5 8Z" />,
};

export function DamageTypeIcon({ damageType }: { damageType: DamageType }) {
  return (
    <svg class={`damage-type-icon damage-type-${damageType}`} viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {icons[damageType]}
    </svg>
  );
}

/**
 * The side panel's "Resistance" block (not collapsible): the Resistance
 * indicators under a heading whose hint (hover, focus or tap) explains Mutation; nothing while
 * Mutation is off in this Run.
 */
export function ResistanceSection({ run }: { run: Run }) {
  const indicators = resistanceIndicators(run);
  if (!indicators) return null;
  return (
    <section class="resistance-section">
      <h2>
        <Hint class="hint-text" text={resistanceHint(run.config)}>
          {t('resistance.title')}
        </Hint>
      </h2>
      <ul class="resistance-indicators">
        {indicators.map(({ damageType, value, trend, change, label }) => (
          <li key={damageType}>
            {/* The icon alone does not name the Damage Type: the hint does, on hover, focus or tap. */}
            <Hint targetClass="resistance-indicator" text={label} label={label}>
              <DamageTypeIcon damageType={damageType} />
              <span class="resistance-value" aria-hidden="true">
                {value}
              </span>
              {/* The trend line is always there, so the panel does not jump when the first arrow appears. */}
              <span class={`resistance-trend${trend ? ` resistance-trend-${trend}` : ''}`} aria-hidden="true">
                {trend ? `${trend === 'up' ? '▲' : '▼'}\u2009${change.replace(/^[+−]/, '')}` : '\u00a0'}
              </span>
            </Hint>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The Mutation notice's detail: "Resistance:" and each increase as its Damage
 * Type icon and change. The name shows on hover; screen readers get the label.
 */
export function MutationNoticeDetail({ text }: { text: MutationNoticeText }) {
  return (
    <>
      {text.label}
      <ul class="mutation-changes">
        {text.items.map(({ damageType, change, name, label }) => (
          <li key={damageType} class="mutation-change" title={name} aria-label={label}>
            <DamageTypeIcon damageType={damageType} />
            <span aria-hidden="true">{change}</span>
          </li>
        ))}
      </ul>
      {text.slowedBy && <div class="mutation-slowed">{text.slowedBy}</div>}
    </>
  );
}
