import { describe, expect, it } from 'vitest';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import {
  adaptationIds,
  combatImmuneCellTypeIds,
  config,
  runUpgradeIds,
  slotSiteIds,
  type AdaptationConfig,
  type GameConfig,
  type ImmuneCellTypeId,
} from '../data/config';
import { advanceRun, createRun, differentiatedTypesOf } from './run';
import {
  bossKillSeconds,
  greedyStrategy as greedy,
  defaultDifferentiationChoices,
  greedyStrategyWith,
  preferredSlotSites,
  simulateMetaProgression,
  slotSiteStrategy,
  simulateRun,
  spendMemoryGreedily,
  type DifferentiationChoices,
  type Strategy,
} from './headless';
import { resistedDamageTypes, type ResistedDamageType } from './damage';
import { adaptationCost, memoryPayout, newMetaProgress, noAdaptations, runModifiers } from './metaProgress';

/** Resistance as whole-ish percentages for the META_TABLE. */
const resistanceColumns = (resistance: Readonly<Record<ResistedDamageType, number>>) =>
  Object.fromEntries(resistedDamageTypes.map((damageType) => [`res% ${damageType}`, Math.round(resistance[damageType] * 1000) / 10]));

const noPurchases: Strategy = { decisionIntervalSeconds: 1, decide: () => {} };

const TEN_MINUTES = 600;
/** Long enough for the Runs after Run 10 in the META_TABLE (Wave 24 is at 10 minutes). */
const THIRTY_MINUTES = 1800;

/** Waves of the defeated bosses and their kill times, e.g. "10 (8.3 s)". */
const bossColumn = (defeats: readonly Parameters<typeof bossKillSeconds>[0][]) =>
  defeats.map((defeat) => `${defeat.wave} (${bossKillSeconds(defeat).toFixed(1)} s)`).join(', ');

describe('headless Run (smoke)', () => {
  it('the first Pathogen is destroyed within 3 s, without purchases', () => {
    const run = createRun(config, 1);
    advanceRun(run, 3);
    expect(run.pathogensDestroyed).toBeGreaterThanOrEqual(1);
  });

  it('a Run without purchases Collapses around Wave 3–5 within about 1–2 minutes', () => {
    const summary = simulateRun(config, 1, noPurchases, TEN_MINUTES);
    expect(summary.reason).toBe('collapse');
    expect(summary.waveReached).toBeGreaterThanOrEqual(3);
    expect(summary.waveReached).toBeLessThanOrEqual(5);
    expect(summary.durationSeconds).toBeGreaterThanOrEqual(60);
    expect(summary.durationSeconds).toBeLessThanOrEqual(150);
  });

  it('a greedy Run gets noticeably further, and still Collapses', () => {
    const baseline = simulateRun(config, 1, noPurchases, TEN_MINUTES);
    const summary = simulateRun(config, 1, greedy, TEN_MINUTES);
    expect(summary.reason).toBe('collapse');
    expect(summary.waveReached).toBeGreaterThanOrEqual(baseline.waveReached + 2);
  });

  it('is deterministic: the same seed gives the same Run End', () => {
    expect(simulateRun(config, 7, greedy, TEN_MINUTES)).toEqual(simulateRun(config, 7, greedy, TEN_MINUTES));
  });

  it('Collapses no-purchase Runs in the same Wave range across seeds', () => {
    for (const seed of [2, 3, 4, 5]) {
      const summary = simulateRun(config, seed, noPurchases, TEN_MINUTES);
      expect(summary.reason).toBe('collapse');
      expect(summary.waveReached).toBeGreaterThanOrEqual(3);
      expect(summary.waveReached).toBeLessThanOrEqual(5);
    }
  });
});

describe('spending Memory greedily between Runs', () => {
  const adaptation: AdaptationConfig = { branch: 'body', revealWave: 0, baseCost: 100, costGrowth: 2, effectPerLevel: 1, maxLevel: Infinity };
  const cfg: GameConfig = {
    ...config,
    adaptations: {
      ...(Object.fromEntries(adaptationIds.map((id) => [id, adaptation])) as GameConfig['adaptations']),
      resilience: { ...adaptation, baseCost: 5 },
      healing: { ...adaptation, baseCost: 7 },
      acceleration: { ...adaptation, baseCost: 6, maxLevel: 1 },
    },
  };

  it('repeatedly buys the cheapest affordable Adaptation until none is affordable', () => {
    const { progress, bought } = spendMemoryGreedily(cfg, { ...newMetaProgress(), memory: 30 });
    // 5 (Resilience) → 6 (Acceleration) → 7 (Healing) → 10 (Resilience 2); 2 Memory left, next cheapest is 14.
    expect(bought).toEqual(['resilience', 'acceleration', 'healing', 'resilience']);
    expect(progress.memory).toBe(2);
    expect(progress.adaptations).toEqual({ ...noAdaptations, resilience: 2, acceleration: 1, healing: 1 });
  });
});

describe('spending Memory greedily on Adaptations with requirements', () => {
  const adaptation: AdaptationConfig = { branch: 'body', revealWave: 0, baseCost: 100, costGrowth: 2, effectPerLevel: 1, maxLevel: Infinity };
  const cfg: GameConfig = {
    ...config,
    adaptations: {
      ...(Object.fromEntries(adaptationIds.map((id) => [id, adaptation])) as GameConfig['adaptations']),
      macrophage: { ...adaptation, branch: 'innate', baseCost: 12, maxLevel: 1 },
      lymphVessel: { ...adaptation, baseCost: 5, requires: 'macrophage' },
    },
  };

  it('skips an Adaptation until its requirement is bought, then buys it', () => {
    const { bought, progress } = spendMemoryGreedily(cfg, { ...newMetaProgress(), memory: 30 });
    // Lymph Vessel (5) is cheapest but needs Macrophage (12) first; then 5 and 10.
    expect(bought).toEqual(['macrophage', 'lymphVessel', 'lymphVessel']);
    expect(progress.memory).toBe(3);
  });
});

describe('spending Memory greedily on Immune Cell Type unlocks', () => {
  /** Best Wave at which every Adaptation is revealed, so only the unlock rules decide. */
  const allRevealed = Math.max(...adaptationIds.map((id) => config.adaptations[id].revealWave));

  it('buys an affordable Immune Cell Type unlock before cheaper Adaptations, then the cheapest', () => {
    const progress = { ...newMetaProgress(), bestWave: allRevealed, memory: 80, adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 2 } };
    const { bought } = spendMemoryGreedily(config, progress);
    // Neutrophil (60) first, although Stronger Lymph Node and Resilience cost 8; then those two.
    expect(bought).toEqual(['neutrophil', 'strongerLymphNode', 'resilience']);
  });

  it('buys B Cell first too, once its 90 Memory are affordable and a 4th Slot would hold it', () => {
    const progress = { ...newMetaProgress(), bestWave: allRevealed, memory: 95, adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 3, neutrophil: 1 } };
    const { bought } = spendMemoryGreedily(config, progress);
    expect(bought[0]).toBe('bCell');
  });

  it('does not buy B Cell while only 3 Slots are unlocked, since no Slot would hold it', () => {
    const progress = { ...newMetaProgress(), bestWave: allRevealed, memory: 95, adaptations: { ...noAdaptations, macrophage: 1, lymphVessel: 2, neutrophil: 1 } };
    const { bought } = spendMemoryGreedily(config, progress);
    expect(bought).not.toContain('bCell');
    expect(bought.length).toBeGreaterThan(0); // the Memory goes to other Adaptations instead
  });

  it('buys Dendritic Cell only once a Slot would hold it: not while the 4th Slot goes to B Cell', () => {
    const fourSlots = { ...noAdaptations, macrophage: 1, lymphVessel: 3, neutrophil: 1, bCell: 1 };
    expect(spendMemoryGreedily(config, { ...newMetaProgress(), bestWave: allRevealed, memory: 125, adaptations: fourSlots }).bought).not.toContain('dendriticCell');
    const fiveSlots = { ...fourSlots, lymphVessel: 4 };
    expect(spendMemoryGreedily(config, { ...newMetaProgress(), bestWave: allRevealed, memory: 125, adaptations: fiveSlots }).bought[0]).toBe('dendriticCell');
  });

  it('buys Macrophage, the unlock that brings its own first Slot, with no Slots unlocked', () => {
    const { bought } = spendMemoryGreedily(config, { ...newMetaProgress(), bestWave: allRevealed, memory: config.adaptations.macrophage.baseCost });
    expect(bought).toEqual(['macrophage']);
  });
});

describe('spending Memory greedily on unrevealed Adaptations', () => {
  it('buys only Adaptations whose Reveal Wave the Best Wave has reached', () => {
    const progress = { ...newMetaProgress(), bestWave: 1, memory: 200 };
    const { bought } = spendMemoryGreedily(config, progress);
    expect(new Set(bought)).toEqual(new Set(['macrophage', 'lymphVessel', 'strongerLymphNode', 'resilience']));
  });
});

describe('greedy strategy with Immune Cells', () => {
  const unlocked = { ...noAdaptations, macrophage: 1, lymphVessel: 2 };

  it('saves ATP for an empty Slot first, placing a Macrophage before any other purchase', () => {
    const cfg: GameConfig = { ...config, startingAtp: config.immuneCellTypes.macrophage.placementCost + 4 };
    const run = createRun(cfg, 1, unlocked);
    greedy.decide(run);
    expect(run.slots[0]!.immuneCell?.immuneCellTypeId).toBe('macrophage');
    expect(run.slots[1]!.immuneCell).toBeNull();
    expect(Object.values(run.runUpgrades).every((u) => u.level === 0)).toBe(true);
    expect(run.atp).toBe(4); // too little for another Macrophage, and nothing else is bought while a Slot is empty
  });

  const placedTypes = (adaptations: typeof noAdaptations) => {
    const run = createRun({ ...config, startingAtp: 10_000 }, 1, adaptations);
    greedy.decide(run);
    return run.slots.filter((s) => s.unlocked).map((s) => s.immuneCell?.immuneCellTypeId);
  };
  const eightSlots = { ...noAdaptations, macrophage: 1, lymphVessel: 7 };

  it('with only Macrophage unlocked, places a Macrophage in every Slot', () => {
    expect(placedTypes(eightSlots)).toEqual(Array(8).fill('macrophage'));
  });

  it('with Neutrophil unlocked, places Macrophage, Neutrophil, Neutrophil, then alternates', () => {
    expect(placedTypes({ ...eightSlots, neutrophil: 1 })).toEqual([
      'macrophage', 'neutrophil', 'neutrophil', 'macrophage', 'neutrophil', 'macrophage', 'neutrophil', 'macrophage',
    ]);
  });

  it('places B Cell no earlier than the 4th Slot, then cycles Macrophage, Neutrophil, B Cell', () => {
    expect(placedTypes({ ...eightSlots, neutrophil: 1, bCell: 1 })).toEqual([
      'macrophage', 'neutrophil', 'neutrophil', 'bCell', 'macrophage', 'neutrophil', 'bCell', 'macrophage',
    ]);
  });

  it('without Neutrophil, fills the first three Slots with Macrophages before B Cell', () => {
    expect(placedTypes({ ...eightSlots, bCell: 1 })).toEqual([
      'macrophage', 'macrophage', 'macrophage', 'bCell', 'macrophage', 'bCell', 'macrophage', 'bCell',
    ]);
  });

  it('from the 4th Slot on cycles B Cell, Dendritic Cell, Macrophage, Neutrophil', () => {
    expect(placedTypes({ ...eightSlots, neutrophil: 1, bCell: 1, dendriticCell: 1 })).toEqual([
      'macrophage', 'neutrophil', 'neutrophil', 'bCell', 'dendriticCell', 'macrophage', 'neutrophil', 'bCell',
    ]);
  });

  it('puts a Dendritic Cell in the 4th Slot when B Cell is locked', () => {
    expect(placedTypes({ ...noAdaptations, macrophage: 1, lymphVessel: 3, neutrophil: 1, dendriticCell: 1 })).toEqual([
      'macrophage', 'neutrophil', 'neutrophil', 'dendriticCell',
    ]);
  });

  it('in a 4-Slot setup with every type unlocked, keeps both Neutrophils', () => {
    expect(placedTypes({ ...noAdaptations, macrophage: 1, lymphVessel: 3, neutrophil: 1, bCell: 1 })).toEqual([
      'macrophage', 'neutrophil', 'neutrophil', 'bCell',
    ]);
  });

  it('with every Slot filled, buys the cheapest of Run Upgrades and Levels', () => {
    const cfg: GameConfig = { ...config, startingAtp: 3 * config.immuneCellTypes.macrophage.placementCost + 500 };
    const run = createRun(cfg, 1, unlocked);
    greedy.decide(run);
    const immuneCells = run.slots.filter((s) => s.unlocked).map((s) => s.immuneCell!);
    expect(immuneCells).toHaveLength(3);
    expect(immuneCells.every((c) => c.level > 1)).toBe(true);
    expect(Object.values(run.runUpgrades).some((u) => u.level > 0)).toBe(true);
    const cheapestLeft = Math.min(
      ...immuneCells.map((c) => c.levelCost),
      ...runUpgradeIds.filter((id) => run.runUpgrades[id].level < cfg.runUpgrades[id].maxLevel).map((id) => run.runUpgrades[id].cost),
    );
    expect(run.atp).toBeLessThan(cheapestLeft);
  });
});

describe('strategy by Slot Sites', () => {
  const rich: GameConfig = { ...config, startingAtp: 10_000 };
  const allTypes = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, dendriticCell: 1 };
  const placed = (run: ReturnType<typeof createRun>) =>
    run.slots.filter((s) => s.unlocked && s.immuneCell).map((s) => ({ type: s.immuneCell!.immuneCellTypeId, site: s.slotSite }));
  const sortedTypes = (cells: readonly { type: ImmuneCellTypeId }[]) => cells.map((c) => c.type).sort();

  it('prefers Lymphoid Follicle for Macrophage and Dendritic Cell, Lymph Duct for Neutrophil, Blood Vessel for B Cell', () => {
    expect(preferredSlotSites).toEqual({
      macrophage: 'lymphoidFollicle',
      neutrophil: 'lymphDuct',
      bCell: 'bloodVessel',
      dendriticCell: 'lymphoidFollicle',
    });
  });

  it('places the Immune Cell Types the default strategy would, matching as many preferred Slot Sites as the layout allows', () => {
    for (const lymphVessel of [2, 3, 4, 7]) {
      for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
        const adaptations = { ...allTypes, lymphVessel };
        const byDefault = createRun(rich, seed, adaptations);
        greedy.decide(byDefault);
        const bySite = createRun(rich, seed, adaptations);
        slotSiteStrategy.decide(bySite);
        const cells = placed(bySite);
        expect(sortedTypes(cells)).toEqual(sortedTypes(placed(byDefault)));
        // Most matches possible: per Slot Site, the fewer of the Immune Cells preferring it and its unlocked Slots.
        const unlockedSites = bySite.slots.filter((s) => s.unlocked).map((s) => s.slotSite);
        const best = slotSiteIds.reduce(
          (sum, site) =>
            sum + Math.min(cells.filter((c) => preferredSlotSites[c.type] === site).length, unlockedSites.filter((s) => s === site).length),
          0,
        );
        expect(cells.filter((c) => preferredSlotSites[c.type] === c.site).length).toBe(best);
      }
    }
  });

  it('places one Immune Cell at a time in the default order, into an empty Slot of its preferred Slot Site when there is one', () => {
    const cfg: GameConfig = { ...config, startingAtp: config.immuneCellTypes.macrophage.placementCost + 4 };
    const run = createRun(cfg, 3, { ...allTypes, lymphVessel: 4 });
    slotSiteStrategy.decide(run);
    const cells = placed(run);
    expect(cells).toEqual([{ type: 'macrophage', site: 'lymphoidFollicle' }]);
  });
});

describe('greedy strategy and Abilities', () => {
  const unlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, fever: 1, inflammation: 1, vaccination: 1 };
  const cooldown = (run: ReturnType<typeof createRun>, id: string) => run.abilities.find((a) => a.abilityId === id)!.cooldownSecondsLeft;

  it('casts Fever and Inflammation only with a Pathogen on the battlefield, and Vaccination only with some Resistance', () => {
    const run = createRun(config, 1, unlocked);
    greedy.decide(run);
    expect(run.abilities.every((a) => a.cooldownSecondsLeft === 0)).toBe(true);
    advanceRun(run, 0.1);
    expect(run.pathogens.length).toBeGreaterThan(0);
    greedy.decide(run);
    expect(cooldown(run, 'fever')).toBeGreaterThan(0);
    expect(cooldown(run, 'inflammation')).toBeGreaterThan(0);
    expect(cooldown(run, 'vaccination')).toBe(0);
  });

  it('casts Vaccination once some Resistance is above 0', () => {
    const run = createRun(config, 1, { ...unlocked, lymphVessel: 2 });
    for (let second = 0; second < 120 && cooldown(run, 'vaccination') === 0; second++) {
      greedy.decide(run);
      advanceRun(run, 1);
    }
    expect(run.lastVaccination).not.toBeNull();
  });

  it('can leave Abilities alone, for comparison', () => {
    const run = createRun(config, 1, unlocked);
    advanceRun(run, 0.1);
    greedyStrategyWith(defaultDifferentiationChoices, undefined, { castAbilities: false }).decide(run);
    expect(run.abilities.every((a) => a.cooldownSecondsLeft === 0)).toBe(true);
  });
});

describe('greedy strategy and Differentiation', () => {
  const unlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, lymphVessel: 3 };
  const rich: GameConfig = { ...config, startingAtp: 10_000 };
  const kinds = (run: ReturnType<typeof createRun>) => run.slots.filter((s) => s.unlocked).map((s) => s.immuneCell?.differentiatedTypeId);

  it('differentiates at the Differentiation Level into M1 Macrophage, Degranulating Neutrophil and Plasma Cell by default, and levels on', () => {
    const run = createRun(rich, 1, unlocked);
    greedy.decide(run);
    expect(kinds(run)).toEqual(['m1Macrophage', 'degranulatingNeutrophil', 'degranulatingNeutrophil', 'plasmaCell']);
    expect(run.slots.every((s) => !s.immuneCell || s.immuneCell.level > config.differentiationLevel)).toBe(true);
  });

  it('differentiates a Dendritic Cell into a Conventional Dendritic Cell by default, or not at all when its choice is null', () => {
    const withDendriticCell = { ...noAdaptations, macrophage: 1, neutrophil: 1, dendriticCell: 1, lymphVessel: 3 };
    const run = createRun(rich, 1, withDendriticCell);
    greedy.decide(run);
    expect(kinds(run)[3]).toBe('conventionalDendriticCell');
    const undifferentiated = createRun(rich, 1, withDendriticCell);
    greedyStrategyWith({ ...defaultDifferentiationChoices, dendriticCell: null }).decide(undifferentiated);
    expect(undifferentiated.slots[3]!.immuneCell).toMatchObject({ immuneCellTypeId: 'dendriticCell', differentiatedTypeId: null });
    expect(undifferentiated.slots[3]!.immuneCell!.level).toBeGreaterThan(config.differentiationLevel);
  });

  it('takes the Differentiated Type chosen per Immune Cell Type', () => {
    const run = createRun(rich, 1, unlocked);
    greedyStrategyWith({ macrophage: 'm2Macrophage', neutrophil: 'netoticNeutrophil', bCell: 'memoryBCell', dendriticCell: 'plasmacytoidDendriticCell' }).decide(run);
    expect(kinds(run)).toEqual(['m2Macrophage', 'netoticNeutrophil', 'netoticNeutrophil', 'memoryBCell']);
  });
});

describe('meta progression (balancing)', () => {
  const runs = simulateMetaProgression(config, { runCount: 10, firstSeed: 1, strategy: greedy, maxSeconds: TEN_MINUTES });

  /** Seeds the 4th Slot comparison averages over: one seed alone swings by 2–3 Waves. */
  const comparisonSeeds = [10, 11, 12, 13, 14, 15];

  if (process.env['META_TABLE']) {
    // Runs 11–15 too (docs/design/boss-wave.md): the Wave 20 boss and longer Runs. Runs 1–10 equal `runs`.
    const longRuns = simulateMetaProgression(config, { runCount: 15, firstSeed: 1, strategy: greedy, maxSeconds: THIRTY_MINUTES });
    console.table(
      longRuns.map((r, i) => ({
        run: i + 1,
        wave: r.waveReached,
        'bosses defeated': bossColumn(r.bossDefeats),
        memoryPayout: r.memoryPayout,
        bought: r.adaptationsBought.join(', '),
        memoryLeft: r.progress.memory,
        ...resistanceColumns(r.resistance),
      })),
    );
    const mutating = runs.filter((r) => r.mutationEnabled);
    const average = (damageType: ResistedDamageType) =>
      mutating.reduce((sum, r) => sum + r.resistance[damageType], 0) / Math.max(1, mutating.length);
    console.log(
      `Average Resistance at Run End over the ${mutating.length} Runs with Mutation:`,
      resistanceColumns({ phagocytosis: average('phagocytosis'), chemical: average('chemical'), targeted: average('targeted') }),
    );
    // docs/design/differentiation.md: Run 10 with the other Differentiated Type of each pair.
    const variants = combatImmuneCellTypeIds.flatMap((immuneCellTypeId) =>
      differentiatedTypesOf(config, immuneCellTypeId).map((differentiatedTypeId) => {
        const choices = { ...defaultDifferentiationChoices, [immuneCellTypeId]: differentiatedTypeId };
        const isDefault = defaultDifferentiationChoices[immuneCellTypeId] === differentiatedTypeId;
        const variantRuns = isDefault
          ? runs
          : simulateMetaProgression(config, { runCount: 10, firstSeed: 1, strategy: greedyStrategyWith(choices), maxSeconds: TEN_MINUTES });
        return {
          differentiatedType: differentiatedTypeId,
          default: isDefault,
          'run 10 wave': variantRuns[9]!.waveReached,
          ...resistanceColumns(variantRuns[9]!.resistance),
        };
      }),
    );
    console.table(variants);
    // docs/design/slot-sites.md: Run 10 placed by Slot Sites.
    const slotSites = slotSiteComparison();
    console.table([
      { strategy: 'default', 'run 10 waves (seeds 10–15)': slotSites.byDefault.join(', ') },
      { strategy: 'by Slot Sites', 'run 10 waves (seeds 10–15)': slotSites.bySlotSite.join(', '), gain: Math.round(slotSites.gain * 100) / 100 },
    ]);
    // docs/design/abilities.md: Run 10 with all three Abilities, cast or not.
    const abilities = abilityComparison();
    console.table([
      { abilities: 'not cast', 'run 10 waves (seeds 10–15)': abilities.notCasting.join(', ') },
      { abilities: 'cast', 'run 10 waves (seeds 10–15)': abilities.casting.join(', '), gain: Math.round(abilities.gain * 100) / 100 },
    ]);
    // docs/design/dendritic-cell.md and boss-wave.md: Run 10 with a Dendritic Cell (and, for reference, a B Cell) in the 4th Slot.
    console.table(
      fourthSlotComparison().map((row) => ({
        '4th Slot': row.label,
        'run 10 waves (seeds 10–15)': row.waves.join(', '),
        'average wave': Math.round(row.average * 100) / 100,
        'wave 10 boss defeated': `${row.bossDefeatedSeeds} / ${comparisonSeeds.length}`,
        'average kill seconds': row.averageKillSeconds === null ? '–' : Math.round(row.averageKillSeconds * 10) / 10,
      })),
    );
  }

  /**
   * Run 10 again (same Adaptations but without B Cell, seeds 10–15) with the
   * default 4th Slot (Macrophage), and with one more Immune Cell Type unlocked, so the greedy
   * strategy puts it in the 4th Slot (W, presenting to the Macrophage on N and
   * the Neutrophil on S): a Dendritic Cell kept undifferentiated or
   * differentiated into either Differentiated Type, and a B Cell as either
   * Differentiated Type. Each also tells in how many seeds the Wave 10 boss
   * was defeated and its average kill time there (null if never).
   */
  function fourthSlotComparison() {
    // Without B Cell, so the 4th Slot of the default holds a Macrophage. Since the boss pays Memory,
    // the greedy meta progression buys B Cell after Run 9 (it used to be after Run 10).
    const adaptations = { ...runs[9]!.adaptationsAtStart, bCell: 0 };
    // Without Slot Site bonuses: this compares Immune Cell kinds, and the random Slot Site of the
    // 4th Slot would only add noise (docs/design/slot-sites.md).
    const comparedConfig = withoutSlotSiteBonuses(config);
    const variant = (label: string, unlock: 'dendriticCell' | 'bCell' | null, choices: Partial<DifferentiationChoices> = {}) => {
      const summaries = comparisonSeeds.map((seed) =>
        simulateRun(
          comparedConfig,
          seed,
          greedyStrategyWith({ ...defaultDifferentiationChoices, ...choices }),
          TEN_MINUTES,
          unlock ? { ...adaptations, [unlock]: 1 } : adaptations,
        ),
      );
      const waves = summaries.map((summary) => summary.waveReached);
      const killSeconds = summaries.flatMap((summary) =>
        summary.bossDefeats.filter((defeat) => defeat.wave === 10).map(bossKillSeconds),
      );
      return {
        label,
        waves,
        average: waves.reduce((sum, wave) => sum + wave, 0) / waves.length,
        bossDefeatedSeeds: killSeconds.length,
        averageKillSeconds: killSeconds.length === 0 ? null : killSeconds.reduce((sum, seconds) => sum + seconds, 0) / killSeconds.length,
      };
    };
    return [
      variant('default (Macrophage)', null),
      variant('Dendritic Cell', 'dendriticCell', { dendriticCell: null }),
      variant('Conventional Dendritic Cell', 'dendriticCell', { dendriticCell: 'conventionalDendriticCell' }),
      variant('Plasmacytoid Dendritic Cell', 'dendriticCell', { dendriticCell: 'plasmacytoidDendriticCell' }),
      variant('B Cell (Plasma Cell)', 'bCell'),
      variant('B Cell (Memory B Cell)', 'bCell', { bCell: 'memoryBCell' }),
    ];
  }

  /**
   * docs/design/abilities.md: Run 10 (Adaptations of `runs[9]` plus all three
   * Abilities, which the greedy meta progression buys only after Run 10) over
   * the comparison seeds, the default strategy casting Abilities and the same
   * strategy leaving them alone.
   */
  function abilityComparison() {
    const adaptations = { ...runs[9]!.adaptationsAtStart, fever: 1, inflammation: 1, vaccination: 1 };
    const waves = (strategy: Strategy) =>
      comparisonSeeds.map((seed) => simulateRun(config, seed, strategy, TEN_MINUTES, adaptations).waveReached);
    const average = (values: readonly number[]) => values.reduce((sum, wave) => sum + wave, 0) / values.length;
    const casting = waves(greedy);
    const notCasting = waves(greedyStrategyWith(defaultDifferentiationChoices, undefined, { castAbilities: false }));
    return { casting, notCasting, gain: average(casting) - average(notCasting) };
  }

  /** Run 10 (same Adaptations as `runs[9]`, default strategy) over the comparison seeds. */
  function run10BossDefeats() {
    return comparisonSeeds.map((seed) =>
      simulateRun(config, seed, greedy, TEN_MINUTES, runs[9]!.adaptationsAtStart).bossDefeats.filter((defeat) => defeat.wave === 10),
    );
  }

  /** docs/design/slot-sites.md: Run 10 (Adaptations of `runs[9]`) over the comparison seeds, default strategy and by Slot Sites. */
  function slotSiteComparison() {
    const waves = (strategy: Strategy) =>
      comparisonSeeds.map((seed) => simulateRun(config, seed, strategy, TEN_MINUTES, runs[9]!.adaptationsAtStart).waveReached);
    const average = (values: readonly number[]) => values.reduce((sum, wave) => sum + wave, 0) / values.length;
    const byDefault = waves(greedy);
    const bySlotSite = waves(slotSiteStrategy);
    return { byDefault, bySlotSite, gain: average(bySlotSite) - average(byDefault) };
  }

  it('Run 10 by Slot Sites gets on average 0–1.5 Waves further than the default strategy: placement helps, but is not required', () => {
    const { gain } = slotSiteComparison();
    expect(gain).toBeGreaterThanOrEqual(0 - 1e-9);
    expect(gain).toBeLessThanOrEqual(1.5 + 1e-9);
  });

  it('Run 10 casting Abilities gets on average 0.5–2 Waves further than without casting: Abilities help, but do not decide', () => {
    const { gain } = abilityComparison();
    expect(gain).toBeGreaterThanOrEqual(0.5 - 1e-9);
    expect(gain).toBeLessThanOrEqual(2 + 1e-9);
  });

  it('Run 10 defeats the Wave 10 boss in at least 4 of the 6 comparison seeds', () => {
    expect(run10BossDefeats().filter((defeats) => defeats.length > 0).length).toBeGreaterThanOrEqual(4);
  });

  it('Run 10 takes on average at least 6 s to kill the Wave 10 boss, so the boss is felt', () => {
    const killSeconds = run10BossDefeats().flat().map(bossKillSeconds);
    expect(killSeconds.length).toBeGreaterThan(0);
    expect(killSeconds.reduce((sum, seconds) => sum + seconds, 0) / killSeconds.length).toBeGreaterThanOrEqual(6);
  });

  it('Run 10 with a Dendritic Cell in the 4th Slot gets on average at most 1 Wave less than the default, and its two Differentiated Types within 1.5 Waves', () => {
    const averages = Object.fromEntries(fourthSlotComparison().map((row) => [row.label, row.average]));
    for (const label of ['Dendritic Cell', 'Conventional Dendritic Cell', 'Plasmacytoid Dendritic Cell']) {
      expect(averages[label]).toBeGreaterThanOrEqual(averages['default (Macrophage)']! - 1 - 1e-9);
    }
    expect(Math.abs(averages['Conventional Dendritic Cell']! - averages['Plasmacytoid Dendritic Cell']!)).toBeLessThanOrEqual(1.5);
  });

  it('is deterministic', () => {
    expect(simulateMetaProgression(config, { runCount: 3, firstSeed: 1, strategy: greedy, maxSeconds: TEN_MINUTES })).toEqual(
      runs.slice(0, 3),
    );
  });

  it('starts each Run with the Adaptations bought so far and pays out by the Wave reached', () => {
    expect(runs[0]!.waveReached).toBe(simulateRun(config, 1, greedy, TEN_MINUTES).waveReached);
    for (const run of runs) {
      const bossWaves = run.bossDefeats.map((defeat) => defeat.wave);
      expect(run.memoryPayout).toBe(memoryPayout(config, run.waveReached, run.adaptationsAtStart, bossWaves));
    }
  });

  it('the first Run pays for 1–3 cheap Adaptations', () => {
    expect(runs[0]!.adaptationsBought.length).toBeGreaterThanOrEqual(1);
    expect(runs[0]!.adaptationsBought.length).toBeLessThanOrEqual(3);
  });

  it('a few Runs of buying Adaptations reach Wave 8–10, and Runs never get much worse', () => {
    expect(Math.max(...runs.slice(0, 6).map((r) => r.waveReached))).toBeGreaterThanOrEqual(8);
    expect(runs[9]!.waveReached).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < runs.length; i++) {
      expect(runs[i]!.waveReached).toBeGreaterThanOrEqual(runs[i - 1]!.waveReached - 1);
    }
  });

  it('Macrophage is bought after Run 1 or 2, and Lymph Vessel follows within a few Runs', () => {
    const macrophageRun = runs.findIndex((r) => r.adaptationsBought.includes('macrophage'));
    expect(macrophageRun).toBeGreaterThanOrEqual(0);
    expect(macrophageRun).toBeLessThanOrEqual(1);
    const lymphVesselRun = runs.findIndex((r) => r.adaptationsBought.includes('lymphVessel'));
    expect(lymphVesselRun).toBeGreaterThan(macrophageRun);
    expect(lymphVesselRun).toBeLessThanOrEqual(macrophageRun + 3);
  });

  it('Neutrophil is bought within the first few Runs', () => {
    const neutrophilRun = runs.findIndex((r) => r.adaptationsBought.includes('neutrophil'));
    expect(neutrophilRun).toBeGreaterThanOrEqual(1);
    expect(neutrophilRun).toBeLessThanOrEqual(4);
  });

  it('B Cell is bought once there is a Slot for it: with the 4th Slot or one Run later', () => {
    // The greedy placement puts the B Cell in the 4th Slot at the earliest.
    const fourthSlotRun = runs.findIndex(
      (r) => runModifiers(config, r.progress.adaptations).unlockedSlotCount >= 4,
    );
    const bCellRun = runs.findIndex((r) => r.adaptationsBought.includes('bCell'));
    expect(fourthSlotRun).toBeGreaterThanOrEqual(0);
    expect(bCellRun).toBeGreaterThanOrEqual(fourthSlotRun);
    expect(bCellRun).toBeLessThanOrEqual(fourthSlotRun + 1);
  });

  it('Level milestones and percentage Adaptations carry Runs to Wave 16–20 by Run 10', () => {
    expect(runs[9]!.waveReached).toBeGreaterThanOrEqual(16);
    expect(runs[9]!.waveReached).toBeLessThanOrEqual(20);
  });

  it('has no hard plateau: Run 10 gets at least 2 Waves further than Run 6', () => {
    expect(runs[9]!.waveReached).toBeGreaterThanOrEqual(runs[5]!.waveReached + 2);
  });

  it('costs stay in reach: the cheapest Adaptation never costs more than a Run pays', () => {
    const last = runs[runs.length - 1]!;
    const cheapest = Math.min(
      ...adaptationIds
        .filter((id) => last.progress.adaptations[id] < config.adaptations[id].maxLevel)
        .map((id) => adaptationCost(config, id, last.progress.adaptations[id])),
    );
    expect(cheapest).toBeLessThanOrEqual(last.memoryPayout);
  });
});
