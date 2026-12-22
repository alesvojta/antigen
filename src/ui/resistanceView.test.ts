import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { setLanguage } from '../i18n';
import type { Mutation, ResistanceValues } from '../sim';
import { mutationNotice, resistanceHint, resistanceIndicators } from './resistanceView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const resistance: ResistanceValues = { phagocytosis: 0.084, chemical: 0.12, targeted: 0 };
const mutation: Mutation = { wave: 7, changes: { phagocytosis: 0.021, chemical: -0.02, targeted: 0 }, slowdown: 0 };

describe('resistanceIndicators', () => {
  it('shows nothing while Mutation is off in the Run', () => {
    expect(resistanceIndicators({ mutationEnabled: false, resistance, lastMutation: null })).toBeNull();
  });

  it('shows each non-Neutral Damage Type with its Resistance and the change from the last Mutation', () => {
    expect(resistanceIndicators({ mutationEnabled: true, resistance, lastMutation: mutation })).toEqual([
      { damageType: 'phagocytosis', value: '8.4%', trend: 'up', change: '+2.1%', label: 'Phagocytosis Resistance: 8.4% (+2.1%)' },
      { damageType: 'chemical', value: '12%', trend: 'down', change: '−2%', label: 'Chemical Resistance: 12% (−2%)' },
      { damageType: 'targeted', value: '0%', trend: null, change: '', label: 'Targeted Resistance: 0%' },
    ]);
  });

  it('has no trend before the first Mutation', () => {
    const indicators = resistanceIndicators({ mutationEnabled: true, resistance, lastMutation: null })!;
    expect(indicators.map((i) => i.trend)).toEqual([null, null, null]);
  });

  it('is translated, with the Czech decimal comma and spaced percent sign', () => {
    setLanguage('cs');
    const [phagocytosis] = resistanceIndicators({ mutationEnabled: true, resistance, lastMutation: mutation })!;
    expect(phagocytosis).toMatchObject({ value: '8,4 %', change: '+2,1 %', label: 'Rezistence vůči fagocytóze: 8,4 % (+2,1 %)' });
  });
});

describe('mutationNotice', () => {
  it('titles the notice and lists every Resistance increase as a Damage Type item, largest first', () => {
    const both: Mutation = { wave: 3, changes: { phagocytosis: 0.02, chemical: 0.04, targeted: -0.02 }, slowdown: 0 };
    expect(mutationNotice(both)).toEqual({
      title: 'Pathogens mutated',
      label: 'Resistance:',
      slowedBy: null,
      items: [
        { damageType: 'chemical', change: '+4%', name: 'Chemical', label: 'Chemical +4%' },
        { damageType: 'phagocytosis', change: '+2%', name: 'Phagocytosis', label: 'Phagocytosis +2%' },
      ],
    });
    setLanguage('cs');
    expect(mutationNotice(both)).toEqual({
      title: 'Patogeny zmutovaly',
      label: 'Rezistence:',
      slowedBy: null,
      items: [
        { damageType: 'chemical', change: '+4 %', name: 'chemické poškození', label: 'chemické poškození +4 %' },
        { damageType: 'phagocytosis', change: '+2 %', name: 'fagocytóza', label: 'fagocytóza +2 %' },
      ],
    });
  });

  it('names Targeted damage in Czech', () => {
    setLanguage('cs');
    const targeted: Mutation = { wave: 3, changes: { phagocytosis: 0, chemical: 0, targeted: 0.023 }, slowdown: 0 };
    expect(mutationNotice(targeted)?.items).toEqual([
      { damageType: 'targeted', change: '+2,3 %', name: 'cílené poškození', label: 'cílené poškození +2,3 %' },
    ]);
  });

  it('adds that Antigen Presentation slowed the Mutation, with how much', () => {
    const slowed: Mutation = { wave: 4, changes: { phagocytosis: 0.042, chemical: 0, targeted: 0 }, slowdown: 0.3 };
    expect(mutationNotice(slowed)?.slowedBy).toBe('Antigen Presentation slowed the Mutation by 30%.');
    expect(mutationNotice({ ...slowed, slowdown: 0 })?.slowedBy).toBeNull();
    setLanguage('cs');
    expect(mutationNotice(slowed)?.slowedBy).toBe('Prezentace antigenu zpomalila mutaci o 30 %.');
  });

  it('says nothing when no Resistance rose (drops show only as arrows), or before any Mutation', () => {
    expect(mutationNotice({ wave: 3, changes: { phagocytosis: -0.02, chemical: 0, targeted: 0 }, slowdown: 0 })).toBeNull();
    expect(mutationNotice(null)).toBeNull();
  });
});

describe('resistanceHint', () => {
  it('explains how Mutation changes Resistance, with the growth threshold from config', () => {
    expect(resistanceHint(config)).toBe(
      'Mutation raises Resistance to Damage Types that dealt at least 33% of the Immune Cells’ damage in the last Wave; the others slowly drop.',
    );
    const half = { ...config, mutation: { ...config.mutation, decayBelowShare: 0.5 } };
    setLanguage('cs');
    expect(resistanceHint(half)).toBe(
      'Mutace zvyšuje rezistenci vůči typům poškození, které v minulé vlně udělily aspoň 50 % poškození imunitních buněk; vůči ostatním pomalu klesá.',
    );
  });
});
