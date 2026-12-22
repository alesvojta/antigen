import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { adaptationIds, config, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { newMetaProgress, noAdaptations, type AdaptationLevels, type MetaProgress } from '../sim';
import { pinAbilities } from '../test/pinnedAbilities';
import {
  adaptationDescriptionText,
  adaptationEffectText,
  defaultMemoryTreeTab,
  memoryTreeBranchesShown,
  memoryTreeRevealHint,
  memoryTreeTabs,
} from './adaptationView';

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

describe('Ability unlocks', () => {
  const pinned = pinAbilities(config);

  it('shows Fever, Inflammation and Vaccination as locked or unlocked', () => {
    for (const id of ['fever', 'inflammation', 'vaccination'] as const) {
      expect(adaptationEffectText(pinned, id, 0)).toBe('Locked');
      expect(adaptationEffectText(pinned, id, 1)).toBe('Unlocked');
    }
  });

  it('describes each Ability with its effect and Cooldown from the config', () => {
    expect(adaptationDescriptionText(pinned, 'fever')).toBe('Unlocks the Fever Ability: all Pathogens move 40% slower for 8 s. Cooldown 60 s');
    expect(adaptationDescriptionText(pinned, 'inflammation')).toBe(
      'Unlocks the Inflammation Ability: all damage to Pathogens is 50% higher for 10 s. Cooldown 75 s',
    );
    expect(adaptationDescriptionText(pinned, 'vaccination')).toBe(
      'Unlocks the Vaccination Ability: at once lowers the highest Resistance by 12%. Cooldown 100 s',
    );
    setLanguage('cs');
    expect(adaptationDescriptionText(pinned, 'fever')).toBe('Odemyká schopnost horečka: všechny patogeny jsou na 8 s o 40 % pomalejší. Nabíjení 60 s');
  });

  it('describes other Adaptations without numbers', () => {
    expect(adaptationDescriptionText(pinned, 'healing')).toBe('Lymph Node regeneration at the start of a Run');
  });
});

describe('memoryTreeBranchesShown', () => {
  /** Best Wave high enough to reveal every Adaptation, so only `requires` hides any. */
  const allRevealed = Math.max(...adaptationIds.map((id) => config.adaptations[id].revealWave));
  const revealed = (adaptations: AdaptationLevels): MetaProgress => ({ ...newMetaProgress(), bestWave: allRevealed, adaptations });

  it('after the first Run shows only the Adaptations revealed at Wave 1', () => {
    const shown = memoryTreeBranchesShown(config, { ...newMetaProgress(), bestWave: 1 });
    expect(shown).toEqual([
      { branch: 'innate', adaptationIds: ['macrophage'] },
      { branch: 'body', adaptationIds: ['strongerLymphNode', 'resilience'] },
    ]);
  });

  it('shows a bought Adaptation even below its Reveal Wave', () => {
    const shown = memoryTreeBranchesShown(config, { ...newMetaProgress(), bestWave: 1, adaptations: { ...noAdaptations, healing: 1 } });
    expect(shown.flatMap((b) => b.adaptationIds)).toContain('healing');
  });

  it('lists the Innate branch first, and hides Lymph Vessel until Macrophage is bought', () => {
    const before = memoryTreeBranchesShown(config, revealed(noAdaptations));
    expect(before.map((b) => b.branch)).toEqual(['innate', 'adaptive', 'body']);
    expect(before[0]!.adaptationIds).toEqual(['macrophage']);
    expect(before.flatMap((b) => b.adaptationIds)).not.toContain('lymphVessel');

    const after = memoryTreeBranchesShown(config, revealed({ ...noAdaptations, macrophage: 1 }));
    expect(after.find((b) => b.branch === 'body')!.adaptationIds).toContain('lymphVessel');
  });

  it('reveals Neutrophil in the Innate branch, after Macrophage, once Macrophage is bought', () => {
    const after = memoryTreeBranchesShown(config, revealed({ ...noAdaptations, macrophage: 1 }));
    expect(after[0]!.adaptationIds).toEqual(['macrophage', 'neutrophil']);
  });

  it('reveals B Cell at the top of the Adaptive branch once Macrophage is bought', () => {
    const before = memoryTreeBranchesShown(config, revealed(noAdaptations));
    expect(before.find((b) => b.branch === 'adaptive')!.adaptationIds).toEqual(['immunologicalMemory']);
    const after = memoryTreeBranchesShown(config, revealed({ ...noAdaptations, macrophage: 1 }));
    expect(after.find((b) => b.branch === 'adaptive')!.adaptationIds).toEqual(['bCell', 'immunologicalMemory']);
  });

  it('shows Fever and Inflammation in the Body branch, and reveals Vaccination in the Adaptive branch once Neutrophil is bought', () => {
    const before = memoryTreeBranchesShown(config, revealed({ ...noAdaptations, macrophage: 1 }));
    expect(before.find((b) => b.branch === 'body')!.adaptationIds).toEqual(expect.arrayContaining(['fever', 'inflammation']));
    expect(before.flatMap((b) => b.adaptationIds)).not.toContain('vaccination');
    const after = memoryTreeBranchesShown(config, revealed({ ...noAdaptations, macrophage: 1, neutrophil: 1 }));
    expect(after.find((b) => b.branch === 'adaptive')!.adaptationIds).toEqual(['bCell', 'immunologicalMemory', 'vaccination']);
  });
});

describe('memoryTreeRevealHint', () => {
  it('names the nearest Reveal Wave above Best Wave', () => {
    expect(memoryTreeRevealHint(config, { ...newMetaProgress(), bestWave: 7 })).toBe('Reach Wave 9 to reveal more Adaptations.');
  });

  it('is in Czech in Czech', () => {
    setLanguage('cs');
    expect(memoryTreeRevealHint(config, { ...newMetaProgress(), bestWave: 1 })).toBe('Dosáhni vlny 6 a odhalíš další adaptace.');
  });

  it('is null once every Adaptation is revealed', () => {
    expect(memoryTreeRevealHint(config, { ...newMetaProgress(), bestWave: 14 })).toBeNull();
  });
});

describe('memoryTreeTabs', () => {
  /** Costs pinned so the test does not follow balancing: Macrophage 12, Stronger Lymph Node and Resilience 8, Lymph Vessel 15. */
  const pinned: GameConfig = {
    ...config,
    adaptations: {
      ...config.adaptations,
      macrophage: { ...config.adaptations.macrophage, revealWave: 1, baseCost: 12, maxLevel: 1 },
      strongerLymphNode: { ...config.adaptations.strongerLymphNode, revealWave: 1, baseCost: 8, costGrowth: 2, maxLevel: Infinity },
      resilience: { ...config.adaptations.resilience, revealWave: 1, baseCost: 8, costGrowth: 2, maxLevel: Infinity },
      lymphVessel: { ...config.adaptations.lymphVessel, revealWave: 1, baseCost: 15 },
    },
  };
  const afterFirstRun = (memory: number, adaptations: AdaptationLevels = noAdaptations): MetaProgress => ({
    ...newMetaProgress(),
    bestWave: 1,
    memory,
    adaptations,
  });

  it('counts the Adaptations in each shown branch the player can buy now', () => {
    expect(memoryTreeTabs(pinned, afterFirstRun(10))).toEqual([
      { branch: 'innate', adaptationIds: ['macrophage'], purchasable: 0 },
      { branch: 'body', adaptationIds: ['strongerLymphNode', 'resilience'], purchasable: 2 },
    ]);
  });

  it('counts the cost at the current level and leaves out Adaptations at their max level', () => {
    const tabs = memoryTreeTabs(pinned, afterFirstRun(14, { ...noAdaptations, macrophage: 1, strongerLymphNode: 1 }));
    // Macrophage is maxed; Stronger Lymph Node now costs 16, Lymph Vessel 15, Resilience still 8.
    expect(tabs.map((tab) => [tab.branch, tab.purchasable])).toEqual(expect.arrayContaining([['innate', 0], ['body', 1]]));
  });

  it('opens on the first branch with something to buy', () => {
    expect(defaultMemoryTreeTab(memoryTreeTabs(pinned, afterFirstRun(10)))).toBe('body');
    expect(defaultMemoryTreeTab(memoryTreeTabs(pinned, afterFirstRun(12)))).toBe('innate');
  });

  it('opens on the first shown branch when nothing can be bought', () => {
    expect(defaultMemoryTreeTab(memoryTreeTabs(pinned, afterFirstRun(0)))).toBe('innate');
  });
});
