import type { EntryId } from '../data/immunopedia';
import { t } from '../i18n';
import { palette } from '../render/palette';
import { AbilityIcon } from './AbilityBar';
import { BattlefieldIllustration, illustrationExtent } from './BattlefieldIllustration';
import { entryIllustration } from './immunopediaView';
import { PathogenIcon } from './PathogenIcon';
import { DamageTypeIcon } from './ResistanceIndicators';

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/** Canvas size of a battlefield illustration, in CSS pixels: the round backdrop (8rem) less its border. */
const CANVAS_SIZE = 126;

/**
 * An Entry's picture until real illustrations come (M5): the game's own
 * shapes and colours (docs/design/immunopedia.md: Obrazovka); Immune Cells and
 * the Lymph Node drawn by the battlefield's own code. Decorative: the title is next to it.
 */
export function ImmunopediaIllustration({ entryId }: { entryId: EntryId }) {
  const illustration = entryIllustration(entryId);
  if (illustration.kind === 'differentiation') {
    const subjects = illustration.differentiatedTypeIds.map((id) => ({ kind: 'immuneCell' as const, immuneCellKindId: id }));
    // One scale for the pair, so their sizes compare as on the battlefield.
    const extent = Math.max(...subjects.map(illustrationExtent));
    return (
      <div class="immunopedia-differentiation-pair" aria-hidden="true">
        {subjects.map((subject) => (
          <figure key={subject.immuneCellKindId}>
            <div class="immunopedia-illustration immunopedia-illustration-battlefield">
              <BattlefieldIllustration subject={subject} size={CANVAS_SIZE} extent={extent} />
            </div>
            <figcaption>{t(`immuneCells.names.${subject.immuneCellKindId}`)}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  return (
    <div class={`immunopedia-illustration immunopedia-illustration-${illustration.kind}`} aria-hidden="true">
      {(() => {
        switch (illustration.kind) {
          case 'pathogen':
            return <PathogenIcon pathogenTypeId={illustration.pathogenTypeId} />;
          case 'immuneCell':
            return (
              <BattlefieldIllustration
                subject={{ kind: 'immuneCell', immuneCellKindId: illustration.immuneCellTypeId }}
                size={CANVAS_SIZE}
              />
            );
          case 'ability':
            return <AbilityIcon abilityId={illustration.abilityId} />;
          case 'damageTypes':
            return (
              <span class="immunopedia-damage-types">
                <DamageTypeIcon damageType="phagocytosis" />
                <DamageTypeIcon damageType="chemical" />
                <DamageTypeIcon damageType="targeted" />
              </span>
            );
          case 'lymphNode':
            return <BattlefieldIllustration subject={{ kind: 'lymphNode' }} size={CANVAS_SIZE} />;
          case 'memory':
            return <MemoryIcon />;
          case 'apoptosis':
            return <ApoptosisIcon />;
        }
      })()}
    </div>
  );
}

/** Immunological Memory: a lymphocyte with antibody Ys around it, in the Memory colour. */
function MemoryIcon() {
  return (
    <svg class="immune-cell-icon immunopedia-memory-icon" viewBox="-12 -12 24 24">
      <circle r="6" fill="currentColor" fill-opacity="0.35" stroke="currentColor" stroke-width="1" />
      <circle r="3.8" fill="currentColor" fill-opacity="0.8" />
      {[0, 90, 180, 270].map((angle) => (
        <path
          key={angle}
          d="M0-7.5V-10M0-10l-1.6-1.6M0-10l1.6-1.6"
          stroke="currentColor"
          stroke-width="1"
          fill="none"
          stroke-linecap="round"
          transform={`rotate(${angle + 45})`}
        />
      ))}
    </svg>
  );
}

/** Apoptosis: a cell broken into membrane-wrapped fragments (apoptotic bodies). */
function ApoptosisIcon() {
  const fragments: readonly [number, number, number][] = [
    [-3.5, -3, 4],
    [4, -2.5, 3],
    [2.5, 5, 3.2],
    [-4.5, 5, 2.2],
    [7.5, 4.5, 1.5],
  ];
  return (
    <svg class="immune-cell-icon" viewBox="-12 -12 24 24">
      {fragments.map(([x, y, r]) => (
        <circle
          key={`${x},${y}`}
          cx={x}
          cy={y}
          r={r}
          fill={hex(palette.macrophage)}
          fill-opacity="0.45"
          stroke={hex(palette.macrophageMembrane)}
          stroke-width="0.8"
        />
      ))}
      <circle cx="-3.5" cy="-3" r="1.6" fill={hex(palette.macrophageNucleus)} />
      <circle cx="4" cy="-2.5" r="1.1" fill={hex(palette.macrophageNucleus)} />
    </svg>
  );
}
