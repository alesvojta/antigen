import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { factIds } from '../data/immunopedia';
import { castAbility, createRun, differentiate, noAdaptations, placeImmuneCell, purchaseImmuneCellLevel, contract, triggerApoptosis } from '../sim';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import {
  discoverEntries,
  entriesEncountered,
  entriesFromPastProgress,
  factOfRunEnd,
  markEntryRead,
  newImmunopediaProgress,
} from './immunopedia';

const config: GameConfig = { ...withoutSlotSiteBonuses(balanceConfig), startingAtp: 1e9 };
const everything = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, dendriticCell: 1, lymphVessel: 3, fever: 1, inflammation: 1, vaccination: 1 };

describe('Entries encountered in a Run', () => {
  it('reveals the Lymph Node as soon as a Run starts, nothing else', () => {
    expect(entriesEncountered(createRun(config, 1, everything))).toEqual(['lymphNode']);
  });

  it('reveals an Immune Cell Type when placed and its Differentiation Entry at its first Differentiation', () => {
    const run = createRun(config, 1, everything);
    placeImmuneCell(run, 0, 'bCell');
    placeImmuneCell(run, 1, 'macrophage');
    while (run.slots[1]!.immuneCell!.level < config.differentiationLevel) purchaseImmuneCellLevel(run, 1);
    differentiate(run, 1, 'm2Macrophage');
    expect(entriesEncountered(run)).toEqual(['lymphNode', 'macrophage', 'bCell', 'macrophageDifferentiation']);
  });

  it('reveals Abilities when cast, Apoptosis when used and Immunological Memory at Run End', () => {
    const run = createRun(config, 1, everything);
    placeImmuneCell(run, 0, 'neutrophil');
    triggerApoptosis(run, 0);
    castAbility(run, 'inflammation');
    contract(run);
    expect(entriesEncountered(run)).toEqual(['lymphNode', 'neutrophil', 'inflammation', 'immunologicalMemory', 'apoptosis']);
  });

  it('reveals a Pathogen Type once destroyed; a destroyed Candida Spore reveals Candida', () => {
    const run = createRun(config, 1, everything);
    const encounters = run.encounters as unknown as { destroyedPathogenTypes: string[]; resistanceChanged: boolean };
    encounters.destroyedPathogenTypes.push('candidaSpore', 'schistosoma');
    encounters.resistanceChanged = true;
    expect(entriesEncountered(run)).toEqual(['lymphNode', 'candida', 'schistosoma', 'resistanceMutation']);
  });
});

describe('Immunopedia progress', () => {
  it('starts with nothing discovered', () => {
    expect(newImmunopediaProgress()).toEqual({ discovered: [], unread: [] });
  });

  it('adds new Entries as discovered and unread, in Immunopedia order, and reports only the new ones', () => {
    const first = discoverEntries(newImmunopediaProgress(), ['macrophage', 'lymphNode']);
    expect(first.newEntries).toEqual(['lymphNode', 'macrophage']);
    expect(first.progress).toEqual({ discovered: ['lymphNode', 'macrophage'], unread: ['lymphNode', 'macrophage'] });

    const read = markEntryRead(first.progress, 'lymphNode');
    const second = discoverEntries(read, ['lymphNode', 'fever']);
    expect(second.newEntries).toEqual(['fever']);
    expect(second.progress).toEqual({ discovered: ['lymphNode', 'macrophage', 'fever'], unread: ['macrophage', 'fever'] });
  });

  it('keeps the same progress when nothing is new, or the Entry is already read', () => {
    const progress = discoverEntries(newImmunopediaProgress(), ['lymphNode']).progress;
    expect(discoverEntries(progress, ['lymphNode']).progress).toBe(progress);
    const read = markEntryRead(progress, 'lymphNode');
    expect(markEntryRead(read, 'lymphNode')).toBe(read);
    expect(markEntryRead(read, 'fever')).toBe(read);
  });
});

describe('Entries from past progress (save migration)', () => {
  it('reveals the Lymph Node and nothing else for a player who has done nothing', () => {
    expect(entriesFromPastProgress(config, { adaptations: noAdaptations, bestWave: 0, runsCompleted: 0, bossesDefeated: 0 })).toEqual(['lymphNode']);
  });

  it('reveals unlocked Immune Cell Types, Pathogen Types up to the Best Wave, a defeated boss and Memory after a Run End', () => {
    const cfg: GameConfig = {
      ...config,
      waves: { ...config.waves, firstThemedWave: 2, themeCycle: ['influenza', 'candida'] },
      bossWave: { ...config.bossWave, interval: 4 },
    };
    const adaptations = { ...noAdaptations, macrophage: 1, neutrophil: 1 };
    expect(entriesFromPastProgress(cfg, { adaptations, bestWave: 2, runsCompleted: 1, bossesDefeated: 0 })).toEqual([
      'lymphNode',
      'macrophage',
      'neutrophil',
      'streptococcus',
      'influenza',
      'immunologicalMemory',
    ]);
    // The boss only once defeated: its Entry unlocks when it is destroyed, not when it appears.
    expect(entriesFromPastProgress(cfg, { adaptations, bestWave: 4, runsCompleted: 3, bossesDefeated: 0 })).not.toContain('schistosoma');
    expect(entriesFromPastProgress(cfg, { adaptations, bestWave: 4, runsCompleted: 3, bossesDefeated: 1 })).toEqual([
      'lymphNode',
      'macrophage',
      'neutrophil',
      'streptococcus',
      'influenza',
      'candida',
      'schistosoma',
      'immunologicalMemory',
    ]);
  });
});

describe('Fact of a Run End', () => {
  it('shows the first Fact after the first Run End, then each in order, starting over once all were shown', () => {
    expect(factOfRunEnd(1)).toBe(factIds[0]);
    expect(factOfRunEnd(2)).toBe(factIds[1]);
    expect(factOfRunEnd(factIds.length)).toBe(factIds[factIds.length - 1]);
    expect(factOfRunEnd(factIds.length + 1)).toBe(factIds[0]);
  });
});
