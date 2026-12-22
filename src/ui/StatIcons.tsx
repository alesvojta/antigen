import type { JSX } from 'preact';
import type { DifferentiationStat, StatChange, SynergyLine } from './differentiationView';
import { DamageTypeIcon } from './ResistanceIndicators';

/**
 * Small stat icons for the Differentiation choice, in the style of the Damage
 * Type icons: 16×16, one colour (currentColor), mostly filled shapes. Engulf
 * reuses the Phagocytosis notch, Opsonization the antibody Y, the damage bonus
 * the damage sword.
 */
const ANTIBODY_Y = 'M3 1.5 8 7l5-5.5 1.6 1.4L9.1 8.6V15H6.9V8.6L1.4 2.9Z';
const ENGULF = 'M8 1.5a6.5 6.5 0 1 0 5.6 9.8L8 8l5.6-3.3A6.5 6.5 0 0 0 8 1.5Z';
const DROPLET = 'M4 1c1.4 1.9 2.4 3.2 2.4 4.4a2.4 2.4 0 0 1-4.8 0C1.6 4.2 2.6 2.9 4 1Z';

const stroke = { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round' } as const;

const SWORD = 'M14.5 1.5 14 4.6 6.8 11.8 4.2 9.2 11.4 2ZM2.7 9.7l3.6 3.6-1 1-1-1L2.4 15 1 13.6l1.7-1.9-1-1Z';

const icons: Record<DifferentiationStat, JSX.Element> = {
  damage: <path d={SWORD} />,
  // Antigen Presentation: the damage sword with a small "+" (extra damage for neighbours).
  damageBonus: (
    <>
      <path d={SWORD} />
      <path d="M1 4.2h5.4M3.7 1.5v5.4" {...stroke} />
    </>
  ),
  // Slower Mutation: a DNA double helix with an arrow pointing down.
  mutationSlowdown: (
    <>
      <path d="M1.5 1c4.5 2.5 4.5 4.5 0 7s-4.5 4.5 0 7M8.5 1c-4.5 2.5-4.5 4.5 0 7s4.5 4.5 0 7" {...stroke} stroke-width={1.3} />
      <path d="M2.8 3.2h4.4M2.8 12.8h4.4" {...stroke} stroke-width={1} />
      <path d="M13 2v9" {...stroke} />
      <path d="M10.3 10.2 13 14.5l2.7-4.3Z" />
    </>
  ),
  attackSpeed: <path d="M1.5 3h3l5 5-5 5h-3l5-5ZM7.5 3h3l5 5-5 5h-3l5-5Z" />,
  range: <path d="M1 8a2.2 2.2 0 1 0 4.4 0A2.2 2.2 0 0 0 1 8ZM6.5 7H11V4l4.5 4-4.5 4V9H6.5Z" />,
  engulf: <path d={ENGULF} />,
  opsonizedEngulf: (
    <>
      <path d="M7 2.5a5.5 5.5 0 1 0 4.8 8.3L7 8l4.8-2.8A5.5 5.5 0 0 0 7 2.5Z" />
      <path d="M11.3 1.2 13 3.2l1.7-2 .9.8-2 2.3v2.5h-1.2V4.3l-2-2.3Z" />
    </>
  ),
  digestion: <path d="M3 1h10v1.5c0 2.3-2 3.8-3.6 5.5C11 9.7 13 11.2 13 13.5V15H3v-1.5c0-2.3 2-3.8 3.6-5.5C5 6.3 3 4.8 3 2.5Z" />,
  splashRadius: (
    <path
      fill-rule="evenodd"
      d="M8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 1.7a5.3 5.3 0 1 1 0 10.6A5.3 5.3 0 0 1 8 2.7Z"
    />
  ),
  // A gauge whose needle has dropped to the left: slow.
  slow: (
    <>
      <path d="M1 12.5a7 7 0 0 1 14 0h-1.8a5.2 5.2 0 0 0-10.4 0Z" />
      <path d="M8.9 11.7 3.6 8.4l.9-1.1 5.1 3.6Z" />
      <circle cx="8.5" cy="12" r="1.5" />
    </>
  ),
  opsonization: <path d={ANTIBODY_Y} />,
  antibodiesPerAttack: (
    <>
      <path transform="translate(0 0) scale(0.55)" d={ANTIBODY_Y} />
      <path transform="translate(7.2 0) scale(0.55)" d={ANTIBODY_Y} />
      <path transform="translate(3.6 7.2) scale(0.55)" d={ANTIBODY_Y} />
    </>
  ),
  targetPriority: (
    <>
      <circle cx="8" cy="8" r="5" {...stroke} />
      <path d="M8 1v4M8 11v4M1 8h4M11 8h4" {...stroke} />
      <circle cx="8" cy="8" r="1.4" />
    </>
  ),
  net: (
    <>
      <circle cx="8" cy="8" r="6.5" {...stroke} stroke-width={1.3} />
      <path d="M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2M1.5 8h13M8 1.5v13" {...stroke} stroke-width={1} />
    </>
  ),
  degranulation: (
    <>
      <path d={DROPLET} />
      <path transform="translate(7 2)" d={DROPLET} />
      <path transform="translate(3.5 8)" d={DROPLET} />
    </>
  ),
  tissueRepair: <path d="M8 14.5 2.1 8.6A3.6 3.6 0 0 1 8 4.2a3.6 3.6 0 0 1 5.9 4.4Z" />,
};

export function StatIcon({ stat, struck = false }: { stat: DifferentiationStat; struck?: boolean }) {
  return (
    <svg class="stat-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {icons[stat]}
      {struck && <path class="stat-icon-strike" d="M1.5 14.5 14.5 1.5" />}
    </svg>
  );
}

/** A chain link: marks a synergy. */
function SynergyIcon() {
  return (
    <svg class="stat-icon synergy-icon" viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <path
        d="M6.7 9.3a2.6 2.6 0 0 0 3.7 0l3-3a2.6 2.6 0 0 0-3.7-3.7L8.4 3.9M9.3 6.7a2.6 2.6 0 0 0-3.7 0l-3 3a2.6 2.6 0 0 0 3.7 3.7l1.3-1.3"
        {...stroke}
      />
    </svg>
  );
}

/**
 * One stat change on a Differentiation choice: icon, new value and an arrow
 * shaped like the Resistance trend (▲ better, ▼ worse); a gained ability has a
 * "+" badge, a lost one a struck-through icon. Details on hover.
 */
export function StatChangeItem({ change }: { change: StatChange }) {
  return (
    <span class={`stat-change stat-change-${change.kind}`} title={change.hint} role="listitem" aria-label={change.hint}>
      <StatIcon stat={change.stat} struck={change.kind === 'lost'} />
      {change.kind === 'gained' && (
        <span class="stat-change-badge" aria-hidden="true">
          +
        </span>
      )}
      <span class="stat-change-value" aria-hidden="true">
        {change.value}
      </span>
      {(change.kind === 'better' || change.kind === 'worse') && (
        <span class="stat-change-arrow" aria-hidden="true">
          {change.kind === 'better' ? '▲' : '▼'}
        </span>
      )}
    </span>
  );
}

/**
 * A synergy line: link icon, the partner's icons and a short text. With
 * `showState`, it is highlighted while active and dimmed otherwise.
 */
export function SynergyLineItem({ line, label, showState }: { line: SynergyLine; label: string; showState: boolean }) {
  const state = showState ? (line.active ? ' synergy-active' : ' synergy-inactive') : '';
  return (
    <span class={`synergy${state}`} title={`${label}: ${line.text}\n${line.hint}`}>
      <SynergyIcon />
      <span class="synergy-partners">
        {line.partnerIcons.map((damageType) => (
          <DamageTypeIcon key={damageType} damageType={damageType} />
        ))}
      </span>
      <span class="synergy-text">{line.text}</span>
    </span>
  );
}
