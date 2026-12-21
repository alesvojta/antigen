import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { noAdaptations } from '../sim';
import { adaptationEffectText, memoryTreeBranchesShown } from './adaptationView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const cfg: GameConfig = {
  ...config,
  adaptations: {
    ...config.adaptations,
    resilience: { ...config.adaptations.resilience, effectPerLevel: 0.25 },
    strongerLymphNode: { ...config.adaptations.strongerLymphNode, effectPerLevel: 0.1 },
    atpReserve: { ...config.adaptations.atpReserve, effectPerLevel: 10 },
    cheaperSynthesis: { ...config.adaptations.cheaperSynthesis, effectPerLevel: 0.05 },
    immunologicalMemory: { ...config.adaptations.immunologicalMemory, effectPerLevel: 0.1 },
    acceleration: { ...config.adaptations.acceleration, effectPerLevel: 1 },
  },
};

describe('adaptationEffectText', () => {
  it('shows the total bonus at a level, in the unit of the Adaptation', () => {
    expect(adaptationEffectText(cfg, 'atpReserve', 2)).toBe('+20 ATP');
    expect(adaptationEffectText(cfg, 'immunologicalMemory', 3)).toBe('+30%');
    expect(adaptationEffectText(cfg, 'cheaperSynthesis', 2)).toBe('−9.75%'); // 1 − 0.95²
    expect(adaptationEffectText(cfg, 'acceleration', 0)).toBe('1×');
    expect(adaptationEffectText(cfg, 'acceleration', 1)).toBe('2×');
  });

  it('shows percentage Adaptations as the compounded total, rounded to whole percent', () => {
    expect(adaptationEffectText(cfg, 'strongerLymphNode', 0)).toBe('+0% damage');
    expect(adaptationEffectText(cfg, 'strongerLymphNode', 1)).toBe('+10% damage');
    expect(adaptationEffectText(cfg, 'strongerLymphNode', 2)).toBe('+21% damage'); // 1.1² = 1.21
    expect(adaptationEffectText(cfg, 'resilience', 2)).toBe('+56% max HP'); // 1.25² = 1.5625
  });

  it('uses Czech number formatting and spacing', () => {
    setLanguage('cs');
    expect(adaptationEffectText(cfg, 'cheaperSynthesis', 2)).toBe('−9,75 %');
    expect(adaptationEffectText(cfg, 'resilience', 1)).toBe('+25 % max. HP');
  });
});

describe('adaptationEffectText for unlocks', () => {
  it('shows Macrophage as locked or unlocked', () => {
    expect(adaptationEffectText(cfg, 'macrophage', 0)).toBe('Locked');
    expect(adaptationEffectText(cfg, 'macrophage', 1)).toBe('Unlocked');
    setLanguage('cs');
    expect(adaptationEffectText(cfg, 'macrophage', 1)).toBe('Odemčeno');
  });

  it('shows Neutrophil and B Cell as locked or unlocked, like every Immune Cell Type unlock', () => {
    expect(adaptationEffectText(cfg, 'neutrophil', 0)).toBe('Locked');
    expect(adaptationEffectText(cfg, 'neutrophil', 1)).toBe('Unlocked');
    expect(adaptationEffectText(cfg, 'bCell', 0)).toBe('Locked');
    expect(adaptationEffectText(cfg, 'bCell', 1)).toBe('Unlocked');
  });

  it('counts the extra Slots of Lymph Vessel, with Czech plurals', () => {
    expect(adaptationEffectText(cfg, 'lymphVessel', 1)).toBe('+1 Slot');
    expect(adaptationEffectText(cfg, 'lymphVessel', 3)).toBe('+3 Slots');
    setLanguage('cs');
    expect(adaptationEffectText(cfg, 'lymphVessel', 1)).toBe('+1 pozice');
    expect(adaptationEffectText(cfg, 'lymphVessel', 3)).toBe('+3 pozice');
    expect(adaptationEffectText(cfg, 'lymphVessel', 5)).toBe('+5 pozic');
  });
});

describe('memoryTreeBranchesShown', () => {
  it('lists the Innate branch first, and hides Lymph Vessel until Macrophage is bought', () => {
    const before = memoryTreeBranchesShown(config, noAdaptations);
    expect(before.map((b) => b.branch)).toEqual(['innate', 'adaptive', 'body']);
    expect(before[0]!.adaptationIds).toEqual(['macrophage']);
    expect(before.flatMap((b) => b.adaptationIds)).not.toContain('lymphVessel');

    const after = memoryTreeBranchesShown(config, { ...noAdaptations, macrophage: 1 });
    expect(after.find((b) => b.branch === 'body')!.adaptationIds).toContain('lymphVessel');
  });

  it('reveals Neutrophil in the Innate branch, after Macrophage, once Macrophage is bought', () => {
    const after = memoryTreeBranchesShown(config, { ...noAdaptations, macrophage: 1 });
    expect(after[0]!.adaptationIds).toEqual(['macrophage', 'neutrophil']);
  });

  it('reveals B Cell at the top of the Adaptive branch once Macrophage is bought', () => {
    const before = memoryTreeBranchesShown(config, noAdaptations);
    expect(before.find((b) => b.branch === 'adaptive')!.adaptationIds).toEqual(['immunologicalMemory']);
    const after = memoryTreeBranchesShown(config, { ...noAdaptations, macrophage: 1 });
    expect(after.find((b) => b.branch === 'adaptive')!.adaptationIds).toEqual(['bCell', 'immunologicalMemory']);
  });
});
