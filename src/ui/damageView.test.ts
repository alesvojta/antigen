import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type ImmuneCellTypeId } from '../data/config';
import { setLanguage } from '../i18n';
import { damageSources, resistedDamageTypes, type DamageRecord, type Run } from '../sim';
import { damageOverview, type DamageOverviewInput } from './damageView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const record = (bySource: Partial<DamageRecord['bySource']>, pathogensDestroyed = 0): DamageRecord => ({
  bySource: { ...(Object.fromEntries(damageSources.map((source) => [source, 0])) as DamageRecord['bySource']), ...bySource },
  pathogensDestroyed,
});

/** A Run with these Immune Cells placed (one per Slot) and these damage records. */
const input = (
  placed: readonly ImmuneCellTypeId[],
  damageThisRun: DamageRecord,
  damageLastWave: DamageRecord | null = null,
  mutationEnabled = true,
  resistance: Partial<Run['resistance']> = {},
): DamageOverviewInput => ({
  config,
  mutationEnabled,
  resistance: { ...(Object.fromEntries(resistedDamageTypes.map((damageType) => [damageType, 0])) as Run['resistance']), ...resistance },
  slots: placed.map((immuneCellTypeId) => ({ immuneCell: { immuneCellTypeId } })),
  damageThisRun,
  damageLastWave,
});

describe('damageOverview', () => {
  it('heads the Run with the total damage and Pathogens destroyed, then a row per source, largest first', () => {
    const run = input(['neutrophil', 'macrophage', 'neutrophil'], record({ macrophage: 300, neutrophil: 1450.4, lymphNode: 250 }, 42));
    expect(damageOverview(run, 'run')).toEqual({
      total: '2K',
      pathogensDestroyed: '42 Pathogens destroyed',
      growthLegend: null,
      rows: [
        { source: 'neutrophil', damageType: 'chemical', name: 'Neutrophil ×2', value: '1.45K', percent: '73%', share: 1450.4 / 2000.4, growth: null },
        { source: 'macrophage', damageType: 'phagocytosis', name: 'Macrophage ×1', value: '300', percent: '15%', share: 300 / 2000.4, growth: null },
        { source: 'lymphNode', damageType: 'neutral', name: 'Lymph Node', value: '250', percent: '12%', share: 250 / 2000.4, growth: null },
      ],
    });
  });

  it('keeps an Immune Cell Type that dealt damage but has none placed now (Apoptosis), without a count', () => {
    const rows = damageOverview(input(['neutrophil'], record({ macrophage: 30, neutrophil: 10 })), 'run')!.rows;
    expect(rows.map((row) => row.name)).toEqual(['Macrophage', 'Neutrophil ×1', 'Lymph Node']);
  });

  it('leaves out Immune Cell Types neither placed nor with damage; the Lymph Node always has a row', () => {
    const overview = damageOverview(input([], record({})), 'run')!;
    expect(overview.rows).toEqual([
      { source: 'lymphNode', damageType: 'neutral', name: 'Lymph Node', value: '0', percent: '0%', share: 0, growth: null },
    ]);
    expect(overview.total).toBe('0');
  });

  it('has no row for a placed Dendritic Cell, which deals no damage', () => {
    const rows = damageOverview(input(['macrophage', 'dendriticCell'], record({ macrophage: 30 })), 'run')!.rows;
    expect(rows.map((row) => row.name)).toEqual(['Macrophage ×1', 'Lymph Node']);
  });

  it('has nothing for the last Wave before the first Wave is completed', () => {
    expect(damageOverview(input(['macrophage'], record({ macrophage: 10 })), 'lastWave')).toBeNull();
  });

  it('marks in the last Wave the Damage Types whose Resistance grows: a third of the damage without the Lymph Node', () => {
    // Without the Lymph Node: Phagocytosis 40 / 120 ≥ a third grows; Chemical 80 / 120 grows too; with the
    // Lymph Node's 240 they are only 11% and 22% of all damage.
    const lastWave = record({ macrophage: 40, neutrophil: 80, lymphNode: 240 }, 7);
    const overview = damageOverview(input(['macrophage', 'neutrophil'], record({}), lastWave), 'lastWave')!;
    expect(overview.pathogensDestroyed).toBe('7 Pathogens destroyed');
    expect(overview.growthLegend).toBe(
      '▲ Resistance grows: the Damage Type dealt at least 33% of the Immune Cells’ damage (Lymph Node not counted).',
    );
    expect(overview.rows.map(({ source, percent, growth }) => ({ source, percent, growth }))).toEqual([
      { source: 'lymphNode', percent: '67%', growth: null },
      { source: 'neutrophil', percent: '22%', growth: 'Resistance grows: 67% of the Immune Cells’ damage (Lymph Node not counted), at least 33% needed' },
      { source: 'macrophage', percent: '11%', growth: 'Resistance grows: 33% of the Immune Cells’ damage (Lymph Node not counted), at least 33% needed' },
    ]);
  });

  it('does not mark a share below the threshold, nor anything without Mutation or for the whole Run', () => {
    const lastWave = record({ macrophage: 30, neutrophil: 70 });
    const growth = (mutationEnabled: boolean, period: 'run' | 'lastWave') =>
      damageOverview(input(['macrophage', 'neutrophil'], lastWave, lastWave, mutationEnabled), period)!.rows.map((row) => [row.source, row.growth !== null]);
    expect(growth(true, 'lastWave')).toEqual([['neutrophil', true], ['macrophage', false], ['lymphNode', false]]);
    expect(growth(false, 'lastWave')).toEqual([['neutrophil', false], ['macrophage', false], ['lymphNode', false]]);
    expect(growth(true, 'run')).toEqual([['neutrophil', false], ['macrophage', false], ['lymphNode', false]]);
    expect(damageOverview(input([], lastWave, lastWave, false), 'lastWave')!.growthLegend).toBeNull();
    expect(damageOverview(input([], lastWave, lastWave, true), 'run')!.growthLegend).toBeNull();
  });

  it('does not mark a Damage Type whose Resistance is already at its cap', () => {
    const lastWave = record({ macrophage: 50, neutrophil: 50 });
    const growth = (chemical: number) =>
      damageOverview(input(['macrophage', 'neutrophil'], lastWave, lastWave, true, { chemical }), 'lastWave')!.rows.map((row) => [row.source, row.growth !== null]);
    expect(growth(config.mutation.maxResistance)).toEqual([['macrophage', true], ['neutrophil', false], ['lymphNode', false]]);
    expect(growth(config.mutation.maxResistance - 0.01)).toEqual([['macrophage', true], ['neutrophil', true], ['lymphNode', false]]);
  });

  it('is translated, with Czech plurals and number format', () => {
    setLanguage('cs');
    const overview = damageOverview(input(['bCell', 'bCell'], record({ bCell: 1234, lymphNode: 66 }, 3)), 'run')!;
    expect(overview.pathogensDestroyed).toBe('Zničeny 3 patogeny');
    expect(overview.total).toBe('1,3K');
    expect(overview.rows.map(({ name, value, percent }) => ({ name, value, percent }))).toEqual([
      { name: 'B-lymfocyt ×2', value: '1,23K', percent: '95 %' },
      { name: 'Uzlina', value: '66', percent: '5,1 %' },
    ]);
  });
});
