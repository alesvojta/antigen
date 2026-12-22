import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as balanceConfig, type ImmuneCellTypeId, type SlotSiteId } from '../data/config';
import { pinSlotSites } from '../test/pinnedSlotSites';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { setLanguage } from '../i18n';
import { differentiationChoices, immuneCellSynergies, synergyLines } from './differentiationView';

/** Antigen Presentation at its design defaults, independent of balancing. */
const config = pinAntigenPresentation(balanceConfig);

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const availableAt = (immuneCellTypeId: ImmuneCellTypeId, level = 5) => ({
  immuneCellTypeId,
  differentiatedTypeId: null,
  level,
});

/** [stat, kind, value] of every change on each choice, in order. */
const changesOf = (immuneCellTypeId: ImmuneCellTypeId) =>
  differentiationChoices(config, availableAt(immuneCellTypeId)).map((choice) =>
    choice.changes.map((change) => [change.stat, change.kind, change.value]),
  );

describe('differentiationChoices: every stat that differs, with its direction', () => {
  it('Macrophage → M1 Engulfs earlier (and Opsonized Pathogens earlier still) and digests faster; M2 trades damage and Engulf for Tissue Repair', () => {
    // Level 5: damage Macrophage 25 × 2 = 50, M1 19 × 2 = 38.
    expect(changesOf('macrophage')).toEqual([
      [
        ['damage', 'worse', '38'],
        ['engulf', 'better', '≤60%'],
        ['opsonizedEngulf', 'gained', '≤80%'],
        ['digestion', 'better', '0.5 s'],
      ],
      [
        ['damage', 'worse', '25'],
        // Digestion goes with Engulf, so it is not listed separately.
        ['engulf', 'lost', '≤50%'],
        ['tissueRepair', 'gained', '+1 HP/s'],
      ],
    ]);
  });

  it('Neutrophil → NETotic attacks slower but lays NETs; Degranulating loses the Slow for damage over time', () => {
    // Level 5: 1 × 1.2 = 1.2/s; NETotic 0.7 × 1.2 = 0.84/s. Degranulation 20 × 0.6 = 12/s.
    expect(changesOf('neutrophil')).toEqual([
      [
        ['attackSpeed', 'worse', '0.84/s'],
        ['net', 'gained', '−70%'],
      ],
      [
        ['slow', 'lost', '−40%'],
        ['degranulation', 'gained', '12/s'],
      ],
    ]);
  });

  it('B Cell → Plasma Cell trades damage for more antibodies; Memory B Cell hits harder, slower, farther, with stronger Opsonization', () => {
    // Level 5: B Cell 5 × 2 = 10 at 1.25 × 1.2 = 1.5/s; Plasma 2 × 2 = 4; Memory 12 × 2 = 24 at 0.6 × 1.2 = 0.72/s.
    expect(changesOf('bCell')).toEqual([
      [
        ['damage', 'worse', '4'],
        ['antibodiesPerAttack', 'gained', '×3'],
      ],
      [
        ['damage', 'better', '24'],
        ['attackSpeed', 'worse', '0.72/s'],
        ['range', 'better', '200'],
        ['opsonization', 'better', '+100%'],
        ['targetPriority', 'gained', 'most HP'],
      ],
    ]);
  });

  it('Dendritic Cell → Conventional presents more but loses the Mutation slowdown; Plasmacytoid presents less but slows Mutation more', () => {
    // Level 5: bonus × (1 + 4 × 12 %) = × 1.48: Conventional 40 % → 59.2 %, Plasmacytoid 10 % → 14.8 %.
    expect(changesOf('dendriticCell')).toEqual([
      [
        ['damageBonus', 'better', '+59%'],
        ['mutationSlowdown', 'lost', '−30%'],
      ],
      [
        ['damageBonus', 'worse', '+15%'],
        ['mutationSlowdown', 'better', '−60%'],
      ],
    ]);
    const [conventional] = differentiationChoices(config, availableAt('dendriticCell'));
    expect(conventional!.changes[0]!.hint.split('\n')[0]).toBe('Damage bonus: +37% → +59%');
    expect(conventional!.changes[1]!.hint.split('\n')[0]).toBe('Mutation slowdown: −30% → —');
    expect(conventional!.role).toBe('Presents: stronger neighbours');
    setLanguage('cs');
    expect(differentiationChoices(config, availableAt('dendriticCell'))[1]!.name).toBe('Plazmacytoidní dendritická buňka');
  });

  it('explains each change on hover: the stat, now → after with full values, and which way is better', () => {
    const [m1] = differentiationChoices(config, availableAt('macrophage'));
    expect(m1!.changes.find((change) => change.stat === 'digestion')!.hint).toBe(
      'Digestion: 1 s → 0.5 s\nNo attacks for this long after an Engulf. Shorter is better.',
    );
    const [, memory] = differentiationChoices(config, availableAt('bCell'));
    expect(memory!.changes.find((change) => change.stat === 'opsonization')!.hint.split('\n')[0]).toBe(
      'Opsonization: +75% damage for 4 s → +100% damage for 8 s',
    );
    const [, degranulating] = differentiationChoices(config, availableAt('neutrophil'));
    expect(degranulating!.changes[0]!.hint.split('\n')[0]).toBe('Slow: −40% for 1.5 s → —');
  });

  it('names each choice with a short role and puts the longer description and the free-but-permanent note on hover', () => {
    const [m1, m2] = differentiationChoices(config, availableAt('macrophage'));
    expect(m2).toMatchObject({ name: 'M2 Macrophage', role: 'Heals the Lymph Node' });
    expect(m1!.description.endsWith('\nFree, but permanent for this Immune Cell.')).toBe(true);
  });

  it('speaks Czech with the glossary terms', () => {
    setLanguage('cs');
    const [m1, m2] = differentiationChoices(config, availableAt('macrophage'));
    expect(m1!.name).toBe('Makrofág M1');
    expect(m1!.changes.map((change) => change.value)).toEqual(['38', '≤60 %', '≤80 %', '0,5 s']);
    expect(m1!.changes[3]!.hint.split('\n')[0]).toBe('Trávení: 1 s → 0,5 s');
    expect(m2!.role).toBe('Léčí uzlinu');
  });

  it('keeps offering the choice at later Levels, compared at the current Level', () => {
    // Level 7: M1 19 × (1 + 6 × 25 %) = 47.5 against Macrophage 25 × 2.5 = 62.5.
    const [m1] = differentiationChoices(config, availableAt('macrophage', 7));
    expect(m1!.changes[0]).toMatchObject({ stat: 'damage', kind: 'worse', value: '48' });
  });

  it('offers nothing below the Differentiation Level or once differentiated', () => {
    expect(differentiationChoices(config, availableAt('macrophage', 4))).toEqual([]);
    expect(differentiationChoices(config, { ...availableAt('macrophage'), differentiatedTypeId: 'm1Macrophage' })).toEqual([]);
  });
});

describe('synergyLines', () => {
  const none = { placedKinds: [], runUpgradeLevels: {} };

  it('shows the Opsonized Engulf of an M1 Macrophage, active only with a B Cell kind placed', () => {
    expect(synergyLines(config, 'm1Macrophage', none)).toEqual([
      expect.objectContaining({
        id: 'm1EngulfOpsonized',
        text: 'Opsonized: Engulfs below 80% HP',
        partnerIcons: ['targeted'],
        active: false,
      }),
    ]);
    expect(synergyLines(config, 'm1Macrophage', { ...none, placedKinds: ['m1Macrophage', 'plasmaCell'] })[0]!.active).toBe(true);
    expect(synergyLines(config, 'm1Macrophage', { ...none, placedKinds: ['m1Macrophage', 'neutrophil'] })[0]!.active).toBe(false);
  });

  it('shows Opsonization amplifying the other damage sources on every B Cell kind, active with a Macrophage or Neutrophil placed', () => {
    for (const kind of ['bCell', 'plasmaCell', 'memoryBCell'] as const) {
      const [line] = synergyLines(config, kind, { ...none, placedKinds: [kind] });
      expect(line).toMatchObject({ id: 'opsonizationAmplifies', partnerIcons: ['phagocytosis', 'chemical'], active: false });
    }
    expect(synergyLines(config, 'plasmaCell', { ...none, placedKinds: ['plasmaCell', 'degranulatingNeutrophil'] })[0]!.active).toBe(true);
  });

  it('shows Slow holding Pathogens in range on the Neutrophil and NETotic Neutrophil only, active with a Macrophage kind', () => {
    expect(synergyLines(config, 'neutrophil', { ...none, placedKinds: ['m2Macrophage'] })).toEqual([
      expect.objectContaining({ id: 'slowHoldsInRange', partnerIcons: ['phagocytosis'], active: true }),
    ]);
    expect(synergyLines(config, 'netoticNeutrophil', none)[0]).toMatchObject({ id: 'slowHoldsInRange', active: false });
    expect(synergyLines(config, 'degranulatingNeutrophil', none)).toEqual([]);
    expect(synergyLines(config, 'macrophage', none)).toEqual([]);
  });

  it('shows Tissue Repair adding to Regeneration on the M2 Macrophage, active once the Regeneration Run Upgrade is bought', () => {
    expect(synergyLines(config, 'm2Macrophage', { ...none, runUpgradeLevels: { regeneration: 0 } })).toEqual([
      {
        id: 'tissueRepairRegeneration',
        text: 'Adds to the Regeneration Run Upgrade',
        partnerIcons: ['neutral'],
        active: false,
        hint: 'Inactive: buy the Regeneration Run Upgrade.',
      },
    ]);
    expect(synergyLines(config, 'm2Macrophage', { ...none, runUpgradeLevels: { regeneration: 2 } })[0]!.active).toBe(true);
  });

  it('shows Antigen Presentation on every Dendritic Cell kind, active with a Macrophage, Neutrophil or B Cell kind placed', () => {
    for (const kind of ['dendriticCell', 'conventionalDendriticCell', 'plasmacytoidDendriticCell'] as const) {
      const [line] = synergyLines(config, kind, { placedKinds: ['memoryBCell'], runUpgradeLevels: {} });
      expect(line).toMatchObject({ id: 'antigenPresentation', active: true, partnerIcons: ['phagocytosis', 'chemical', 'targeted'] });
      expect(line!.text).toBe('Boosts the damage of neighbouring Immune Cells');
    }
    expect(synergyLines(config, 'dendriticCell', { placedKinds: ['dendriticCell'], runUpgradeLevels: {} })[0]!.active).toBe(false);
  });

  it('puts the synergies of each Differentiated Type on its choice', () => {
    const choices = differentiationChoices(config, availableAt('neutrophil'), { placedKinds: ['macrophage'], runUpgradeLevels: {} });
    expect(choices.map((choice) => choice.synergies.map((line) => [line.id, line.active]))).toEqual([
      [['slowHoldsInRange', true]],
      [],
    ]);
  });

  it('speaks Czech', () => {
    setLanguage('cs');
    expect(synergyLines(config, 'm1Macrophage', none)[0]!.text).toBe('Opsonizované pohltí pod 80 % HP');
  });
});

describe('immuneCellSynergies', () => {
  it('reads the lineup and Run Upgrades of a Run for the card of a placed Immune Cell', () => {
    const run = {
      config,
      slots: [
        { immuneCell: { immuneCellTypeId: 'macrophage', differentiatedTypeId: 'm2Macrophage' } },
        { immuneCell: { immuneCellTypeId: 'neutrophil', differentiatedTypeId: null } },
        { immuneCell: null },
      ],
      runUpgrades: { regeneration: { level: 1 } },
    } as const;
    expect(immuneCellSynergies(run, run.slots[1].immuneCell).map((line) => line.active)).toEqual([true]);
    expect(immuneCellSynergies(run, run.slots[0].immuneCell).map((line) => line.active)).toEqual([true]);
  });
});

describe('differentiationChoices in a Slot of a Slot Site', () => {
  const sited = pinSlotSites(config);
  const changesIn = (immuneCellTypeId: ImmuneCellTypeId, slotSite: SlotSiteId) =>
    differentiationChoices(sited, availableAt(immuneCellTypeId), undefined, slotSite).map((choice) =>
      choice.changes.map((change) => [change.stat, change.kind, change.value]),
    );

  it('compares the stats as they would be in this Slot, its bonus included', () => {
    // Memory B Cell: range 200, +20 % in a Blood Vessel = 240 (the B Cell's 170 → 204).
    expect(changesIn('bCell', 'bloodVessel')[1]).toContainEqual(['range', 'better', '240']);
    // Plasmacytoid: 10 % × 1.48 = 14.8 %, +15 % in a Lymphoid Follicle = 17 %.
    expect(changesIn('dendriticCell', 'lymphoidFollicle')[1]![0]).toEqual(['damageBonus', 'worse', '+17%']);
  });
});
