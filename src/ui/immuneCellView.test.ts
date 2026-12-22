import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type DifferentiatedTypeId, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { immuneCellLevelStats, immuneCellTypeOf, tissueRepairAtLevel, type ImmuneCellKindId } from '../sim';
import {
  apoptosisButtonText,
  immuneCellRole,
  immuneCellStatRows,
  milestoneProgressText,
  nextLevelPreview,
} from './immuneCellView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const cfg: GameConfig = {
  ...config,
  immuneCellTypes: { ...config.immuneCellTypes, macrophage: { ...config.immuneCellTypes.macrophage, damage: 20 } },
  immuneCellLevels: { ...config.immuneCellLevels, damagePerLevel: 0.25, milestoneInterval: 10, milestoneDamageMultiplier: 2 },
};

describe('milestoneProgressText', () => {
  it('counts the Levels left to the next milestone and names its multiplier', () => {
    expect(milestoneProgressText(cfg, 7)).toBe('Level 7 — 3 to ×2');
    expect(milestoneProgressText(cfg, 10)).toBe('Level 10 — 10 to ×2');
    setLanguage('cs');
    expect(milestoneProgressText(cfg, 9)).toBe('Úroveň 9 — ještě 1 do ×2');
  });
});

describe('nextLevelPreview', () => {
  it('shows the damage now and at the next Level', () => {
    expect(nextLevelPreview(cfg, 'macrophage', 7)).toEqual({ text: '50 → 55 damage', milestone: false });
  });

  it('rounds the damage like other stats: whole from 10 up, one decimal below', () => {
    const withDamage = (damage: number): GameConfig => ({
      ...cfg,
      immuneCellTypes: { ...cfg.immuneCellTypes, macrophage: { ...cfg.immuneCellTypes.macrophage, damage } },
    });
    // Level 2: × 1.25, Level 3: × 1.5
    expect(nextLevelPreview(withDamage(25), 'macrophage', 2).text).toBe('31 → 38 damage');
    setLanguage('cs');
    expect(nextLevelPreview(withDamage(3), 'macrophage', 2).text).toBe('3,8 → 4,5 poškození');
  });

  it('calls out a milestone when the next Level is one', () => {
    // Level 9: 20 × (1 + 8 × 0.25) = 60; Level 10: 20 × (1 + 9 × 0.25) × 2 = 130
    expect(nextLevelPreview(cfg, 'macrophage', 9)).toEqual({ text: '60 → 130 damage (milestone ×2)', milestone: true });
    setLanguage('cs');
    expect(nextLevelPreview(cfg, 'macrophage', 9).text).toBe('60 → 130 poškození (milník ×2)');
  });
});

describe('immuneCellStatRows', () => {
  const at = (kind: ImmuneCellKindId, level: number) => ({
    immuneCellTypeId: immuneCellTypeOf(config, kind),
    differentiatedTypeId: kind === immuneCellTypeOf(config, kind) ? null : (kind as DifferentiatedTypeId),
    level,
    ...immuneCellLevelStats(config, kind, level),
    tissueRepairPerSecond: tissueRepairAtLevel(config, kind, level),
  });
  const labelsAndValues = (rows: ReturnType<typeof immuneCellStatRows>) => rows.map((row) => [row.label, row.value]);

  it("shows a Neutrophil's stats with its splash radius and slow, attack speed to two decimals", () => {
    expect(labelsAndValues(immuneCellStatRows(config, at('neutrophil', 2)))).toEqual([
      ['Damage', '13 (Chemical)'],
      ['Next Level', '13 → 15 damage'],
      ['Attack Speed', '1.05/s'],
      ['Range', '80'],
      ['Splash Radius', '35'],
      ['Slow', '−40% for 1.5 s'],
    ]);
    setLanguage('cs');
    expect(immuneCellStatRows(config, at('neutrophil', 2)).at(-1)).toMatchObject({ label: 'Zpomalení', value: '−40 % na 1,5 s' });
  });

  it("shows a B Cell's stats with its Opsonization, attack speed to two decimals", () => {
    expect(labelsAndValues(immuneCellStatRows(config, at('bCell', 1)))).toEqual([
      ['Damage', '5 (Targeted)'],
      ['Next Level', '5 → 6.3 damage'],
      ['Attack Speed', '1.25/s'],
      ['Range', '170'],
      ['Opsonization', '+75% damage for 4 s'],
    ]);
    setLanguage('cs');
    expect(immuneCellStatRows(config, at('bCell', 1)).at(-1)).toMatchObject({ label: 'Opsonizace', value: '+75 % poškození na 4 s' });
  });

  it("shows a Macrophage's Engulf and Digestion, but no splash or slow", () => {
    expect(labelsAndValues(immuneCellStatRows(config, at('macrophage', 1))).map(([label]) => label)).toEqual([
      'Damage',
      'Next Level',
      'Attack Speed',
      'Range',
      'Engulf',
      'Digestion',
    ]);
  });

  it('explains every mechanic row with a hint', () => {
    const rows = (['macrophage', 'neutrophil', 'bCell'] as const).flatMap((id) => immuneCellStatRows(config, at(id, 1)));
    const hinted = rows.filter((row) => row.hint).map((row) => row.label);
    expect(hinted).toEqual(['Engulf', 'Digestion', 'Splash Radius', 'Slow', 'Opsonization']);
  });

  it('shows the milestone bonus once a milestone Level is reached, and flags a milestone next Level', () => {
    const rows = immuneCellStatRows(config, at('neutrophil', 10));
    expect(rows.find((row) => row.label === 'Milestone bonus')?.value).toBe('×2 damage');
    expect(immuneCellStatRows(config, at('degranulatingNeutrophil', 9)).find((row) => row.label === 'Next Level')?.milestone).toBe(true);
  });
});

describe('immuneCellStatRows of a Differentiated Type', () => {
  const at = (kind: DifferentiatedTypeId, level: number) => ({
    immuneCellTypeId: immuneCellTypeOf(config, kind),
    differentiatedTypeId: kind,
    level,
    ...immuneCellLevelStats(config, kind, level),
    tissueRepairPerSecond: tissueRepairAtLevel(config, kind, level),
  });
  const rows = (kind: DifferentiatedTypeId, level = 6) =>
    immuneCellStatRows(config, at(kind, level)).map((row) => [row.label, row.value]);

  it('reads its own config: an M1 Macrophage Engulfs earlier (more so when Opsonized) and digests faster', () => {
    // Level 6: 19 × (1 + 5 × 0.25) = 42.75; Level 7: 19 × 2.5 = 47.5
    expect(rows('m1Macrophage')).toEqual([
      ['Damage', '43 (Phagocytosis)'],
      ['Next Level', '43 → 48 damage'],
      ['Attack Speed', '1/s'],
      ['Range', '90'],
      ['Engulf', 'at most 60% HP (80% if Opsonized)'],
      ['Digestion', '0.5 s'],
    ]);
  });

  it('shows the Tissue Repair of an M2 Macrophage and no Engulf', () => {
    // Level 6: 0.5 × 2.25 = 1.125 HP/s
    expect(rows('m2Macrophage').slice(-2)).toEqual([
      ['Range', '90'],
      ['Tissue Repair', '+1.1 HP/s'],
    ]);
    setLanguage('cs');
    expect(rows('m2Macrophage').at(-1)).toEqual(['Oprava tkáně', '+1,1 HP/s']);
  });

  it('shows the NETs of a NETotic Neutrophil next to its Slow', () => {
    expect(rows('netoticNeutrophil').slice(-2)).toEqual([
      ['Slow', '−40% for 1.5 s'],
      ['NET', '−70% inside, radius 40, for 4 s'],
    ]);
  });

  it('shows the Degranulation of a Degranulating Neutrophil as damage per second', () => {
    // Level 6: 10 × 2.25 = 22.5 damage per hit, 60 % of it per second = 13.5
    expect(rows('degranulatingNeutrophil').slice(-2)).toEqual([
      ['Splash Radius', '35'],
      ['Degranulation', '14 damage/s for 3 s'],
    ]);
  });

  it('shows the antibodies per attack of a Plasma Cell and the target of a Memory B Cell', () => {
    expect(rows('plasmaCell').at(-1)).toEqual(['Antibodies', '3 per attack, each at another Pathogen']);
    expect(rows('memoryBCell').slice(-2)).toEqual([
      ['Opsonization', '+100% damage for 8 s'],
      ['Target', 'The Pathogen with the most HP'],
    ]);
  });

  it('explains every new mechanic row with a hint', () => {
    const kinds: DifferentiatedTypeId[] = ['m1Macrophage', 'm2Macrophage', 'netoticNeutrophil', 'degranulatingNeutrophil', 'plasmaCell', 'memoryBCell'];
    for (const kind of kinds) {
      const unhinted = immuneCellStatRows(config, at(kind, 6))
        .filter((row) => !row.hint)
        .map((row) => row.key);
      expect(unhinted.every((key) => ['damage', 'damageMultiplier', 'nextLevel', 'attackSpeed', 'range'].includes(key))).toBe(true);
    }
  });

  it('previews the next Level as usual while the Differentiation choice is open', () => {
    // Macrophage, Level 5: 25 × 2 = 50; Level 6: 25 × 2.25 = 56.25.
    const available = {
      immuneCellTypeId: 'macrophage' as const,
      differentiatedTypeId: null,
      level: 5,
      ...immuneCellLevelStats(config, 'macrophage', 5),
      tissueRepairPerSecond: 0,
    };
    expect(immuneCellStatRows(config, available).find((row) => row.key === 'nextLevel')?.value).toBe('50 → 56 damage');
  });
});

describe('apoptosisButtonText', () => {
  it('names Apoptosis, then asks to confirm with the ATP refund; the hint gives the refund share', () => {
    expect(apoptosisButtonText(cfg, 23, false)).toEqual({
      label: 'Apoptosis',
      hint: 'The Immune Cell dies and frees its Slot. Returns 50% of the ATP invested.',
    });
    expect(apoptosisButtonText(cfg, 1234, true).label).toBe('Confirm: +1.23K ATP');
    setLanguage('cs');
    expect(apoptosisButtonText(cfg, 1234, true)).toEqual({
      label: 'Potvrdit: +1,23K ATP',
      hint: 'Imunitní buňka zanikne a uvolní svou Pozici. Vrátí 50 % vložených ATP.',
    });
    expect(apoptosisButtonText(cfg, 23, false).label).toBe('Apoptóza');
  });
});

describe('immuneCellRole', () => {
  it('gives a differentiated Immune Cell its short role, and nothing to an undifferentiated one', () => {
    expect(immuneCellRole({ differentiatedTypeId: 'm2Macrophage' })).toBe('Heals the Lymph Node');
    expect(immuneCellRole({ differentiatedTypeId: null })).toBeNull();
  });
});
