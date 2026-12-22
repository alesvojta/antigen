/**
 * Synergies between Immune Cells (docs/design/differentiation.md, Synergie, and dendritic-cell.md):
 * which kinds show a synergy, what mechanics it ties together and what makes it
 * active. Content only; the UI and later the Immunopedia read it from here.
 */

import type {
  CombatDifferentiatedTypeId,
  CombatImmuneCellTypeId,
  DifferentiatedTypeId,
  ImmuneCellTypeId,
  RunUpgradeId,
} from './config';

/** An Immune Cell Type or a Differentiated Type. */
type ImmuneCellKind = ImmuneCellTypeId | DifferentiatedTypeId;

/** A kind that fights (every kind but the Dendritic Cell kinds). */
type CombatImmuneCellKind = CombatImmuneCellTypeId | CombatDifferentiatedTypeId;

export type SynergyId =
  | 'm1EngulfOpsonized'
  | 'opsonizationAmplifies'
  | 'slowHoldsInRange'
  | 'tissueRepairRegeneration'
  | 'antigenPresentation';

/** A mechanic a synergy ties together (GLOSSARY terms). */
export type SynergyMechanic = 'engulf' | 'opsonization' | 'slow' | 'net' | 'tissueRepair' | 'regeneration' | 'antigenPresentation';

/** What makes a synergy active: a partner kind (one that fights) placed in the Run, or a Run Upgrade bought. */
export type SynergyPartner =
  | { readonly kinds: readonly CombatImmuneCellKind[] }
  | { readonly runUpgrade: RunUpgradeId };

export interface SynergyConfig {
  readonly id: SynergyId;
  /** Kinds whose card and Differentiation choice show it. */
  readonly shownOn: readonly ImmuneCellKind[];
  readonly mechanics: readonly SynergyMechanic[];
  readonly partner: SynergyPartner;
  /** Text under `synergies.<id>` in i18n. */
  readonly i18nKey: `synergies.${SynergyId}`;
}

const macrophageKinds: readonly CombatImmuneCellKind[] = ['macrophage', 'm1Macrophage', 'm2Macrophage'];
const neutrophilKinds: readonly CombatImmuneCellKind[] = ['neutrophil', 'netoticNeutrophil', 'degranulatingNeutrophil'];
const bCellKinds: readonly CombatImmuneCellKind[] = ['bCell', 'plasmaCell', 'memoryBCell'];
const dendriticCellKinds: readonly ImmuneCellKind[] = ['dendriticCell', 'conventionalDendriticCell', 'plasmacytoidDendriticCell'];

export const synergies: readonly SynergyConfig[] = [
  {
    id: 'm1EngulfOpsonized',
    shownOn: ['m1Macrophage'],
    mechanics: ['engulf', 'opsonization'],
    partner: { kinds: bCellKinds },
    i18nKey: 'synergies.m1EngulfOpsonized',
  },
  {
    // Every source gains, the Lymph Node included; the partner is any other kind dealing damage.
    id: 'opsonizationAmplifies',
    shownOn: bCellKinds,
    mechanics: ['opsonization'],
    partner: { kinds: [...macrophageKinds, ...neutrophilKinds] },
    i18nKey: 'synergies.opsonizationAmplifies',
  },
  {
    // The short-range Macrophage gains most from Pathogens held in place.
    id: 'slowHoldsInRange',
    shownOn: ['neutrophil', 'netoticNeutrophil'],
    mechanics: ['slow', 'net'],
    partner: { kinds: macrophageKinds },
    i18nKey: 'synergies.slowHoldsInRange',
  },
  {
    id: 'tissueRepairRegeneration',
    shownOn: ['m2Macrophage'],
    mechanics: ['tissueRepair', 'regeneration'],
    partner: { runUpgrade: 'regeneration' },
    i18nKey: 'synergies.tissueRepairRegeneration',
  },
  {
    // Every Immune Cell that fights gains from a neighbouring Dendritic Cell.
    id: 'antigenPresentation',
    shownOn: dendriticCellKinds,
    mechanics: ['antigenPresentation'],
    partner: { kinds: [...macrophageKinds, ...neutrophilKinds, ...bCellKinds] },
    i18nKey: 'synergies.antigenPresentation',
  },
];
