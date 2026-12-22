import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { pinAbilities } from '../test/pinnedAbilities';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { castAbility } from './abilities';
import { noAdaptations } from './metaProgress';
import { advanceRun, createRun, differentiate, placeImmuneCell, purchaseImmuneCellLevel, triggerApoptosis } from './run';

const config = pinAbilities(withoutSlotSiteBonuses(balanceConfig));

/**
 * What the Run publishes about what happened in it (`Run.encounters`), for
 * layers outside the simulation such as the Immunopedia. Only first
 * occurrences matter, so short-lived things must not slip through.
 */
describe('Run encounters', () => {
  it('starts with nothing encountered', () => {
    expect(createRun(config, 1).encounters).toEqual({
      destroyedPathogenTypes: [],
      placedImmuneCellTypes: [],
      differentiatedImmuneCellTypes: [],
      castAbilities: [],
      apoptosis: false,
      resistanceChanged: false,
    });
  });

  it('records each Pathogen Type when it is first destroyed, a Candida Spore destroyed in the step it appeared included', () => {
    const cfg: GameConfig = {
      ...config,
      // The Lymph Node destroys every Pathogen at once, wherever it is.
      lymphNode: { ...config.lymphNode, damage: 1e12, attacksPerSecond: 1000, range: 1e6, maxHp: 1e9 },
      waves: { ...config.waves, firstThemedWave: 1, themeCycle: ['candida'], themeShare: 1 },
    };
    const run = createRun(cfg, 3);
    advanceRun(run, 20);
    expect(run.pathogensDestroyed).toBeGreaterThan(0);
    expect(run.pathogens.some((p) => p.pathogenTypeId === 'candidaSpore')).toBe(false);
    expect([...run.encounters.destroyedPathogenTypes].sort()).toEqual(['candida', 'candidaSpore']);
  });

  it('does not record a Pathogen Type that has only appeared, not been destroyed', () => {
    const cfg: GameConfig = {
      ...config,
      lymphNode: { ...config.lymphNode, damage: 0, maxHp: 1e9 },
    };
    const run = createRun(cfg, 3);
    advanceRun(run, 5);
    expect(run.pathogens.length).toBeGreaterThan(0);
    expect(run.encounters.destroyedPathogenTypes).toEqual([]);
  });

  const rich: GameConfig = { ...config, startingAtp: 1e9 };
  const allUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, lymphVessel: 1, fever: 1, inflammation: 1, vaccination: 1 };

  it('records placed Immune Cell Types, still there after Apoptosis, and that Apoptosis happened', () => {
    const run = createRun(rich, 1, allUnlocked);
    placeImmuneCell(run, 0, 'neutrophil');
    placeImmuneCell(run, 1, 'macrophage');
    placeImmuneCell(run, 0, 'neutrophil'); // occupied: nothing new
    expect(run.encounters.apoptosis).toBe(false);
    triggerApoptosis(run, 0);
    expect(run.encounters.placedImmuneCellTypes).toEqual(['neutrophil', 'macrophage']);
    expect(run.encounters.apoptosis).toBe(true);
  });

  it('records the Immune Cell Type of each Differentiation, even after its Immune Cell is gone', () => {
    const run = createRun(rich, 1, allUnlocked);
    placeImmuneCell(run, 0, 'macrophage');
    while (run.slots[0]!.immuneCell!.level < config.differentiationLevel) purchaseImmuneCellLevel(run, 0);
    differentiate(run, 0, 'm1Macrophage');
    triggerApoptosis(run, 0);
    expect(run.encounters.differentiatedImmuneCellTypes).toEqual(['macrophage']);
  });

  it('records cast Abilities, not refused casts', () => {
    const run = createRun(rich, 1, allUnlocked);
    castAbility(run, 'fever');
    castAbility(run, 'vaccination'); // no Resistance yet: refused
    expect(run.encounters.castAbilities).toEqual(['fever']);
  });

  it('records a Mutation once it changed a Resistance', () => {
    const cfg: GameConfig = {
      ...rich,
      lymphNode: { ...config.lymphNode, range: 0, maxHp: 1e9 },
      slots: { ...config.slots, ringRadius: 0 },
      immuneCellTypes: { ...config.immuneCellTypes, macrophage: { ...config.immuneCellTypes.macrophage, range: 1e6, engulfThreshold: 0 } },
      pathogenTypes: { ...config.pathogenTypes, streptococcus: { ...config.pathogenTypes.streptococcus, hp: 1e9, speed: 0 } },
      waves: { ...config.waves, durationSeconds: 2, firstThemedWave: 1000 },
    };
    const run = createRun(cfg, 1, allUnlocked);
    advanceRun(run, 2.1); // Wave 2 without any non-Neutral damage: Mutation changes nothing
    expect(run.lastMutation).not.toBeNull();
    expect(run.encounters.resistanceChanged).toBe(false);
    placeImmuneCell(run, 0, 'macrophage');
    advanceRun(run, 2);
    expect(run.resistance.phagocytosis).toBeGreaterThan(0);
    expect(run.encounters.resistanceChanged).toBe(true);
  });
});
