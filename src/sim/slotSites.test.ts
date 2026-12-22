import { describe, expect, it } from 'vitest';
import { config as balanceConfig, slotSiteIds, type SlotSiteId } from '../data/config';
import { pinSlotSites, withoutSlotSiteBonuses as withNoSiteBonuses } from '../test/pinnedSlotSites';
import { noAdaptations } from './metaProgress';
import {
  advanceRun,
  createRun,
  differentiate,
  immuneCellStatsInSlot,
  placeImmuneCell,
  slotSiteBonus,
  tissueRepair,
  type Run,
} from './run';

/** Slot Sites at their design defaults, independent of balancing. */
const config = pinSlotSites(balanceConfig);

const seeds = Array.from({ length: 200 }, (_, i) => i + 1);

const sitesOf = (seed: number): SlotSiteId[] => createRun(config, seed).slots.map((slot) => slot.slotSite);

describe('Slot Site layout', () => {
  it('gives every Slot, locked ones too, exactly one Slot Site, split 3/3/2 over the 8 Slots', () => {
    for (const seed of seeds) {
      const sites = sitesOf(seed);
      expect(sites).toHaveLength(8);
      const counts = slotSiteIds.map((id) => sites.filter((site) => site === id).length).sort();
      expect(counts).toEqual([2, 3, 3]);
    }
  });

  it('puts every Slot Site among the first 5 Slots in unlock order', () => {
    for (const seed of seeds) {
      expect(new Set(sitesOf(seed).slice(0, 5)).size).toBe(3);
    }
  });

  it('is the same for the same seed, whatever the Adaptations, and varies between seeds', () => {
    expect(createRun(config, 7, { ...noAdaptations, macrophage: 1, lymphVessel: 3 }).slots.map((s) => s.slotSite)).toEqual(sitesOf(7));
    const layouts = new Set(seeds.map((seed) => sitesOf(seed).join()));
    expect(layouts.size).toBeGreaterThan(50);
    // Which Slot Site has only two Slots is random too.
    const shortSites = new Set(seeds.map((seed) => slotSiteIds.find((id) => sitesOf(seed).filter((s) => s === id).length === 2)));
    expect(shortSites.size).toBe(3);
  });
});

/** Immune Cell stats pinned for exact numbers: Macrophage 10 damage, 1 attack/s, range 100. */
const statsConfig = {
  ...config,
  immuneCellTypes: {
    ...config.immuneCellTypes,
    macrophage: { ...config.immuneCellTypes.macrophage, damage: 10, attacksPerSecond: 1, range: 100 },
    dendriticCell: {
      ...config.immuneCellTypes.dendriticCell,
      antigenPresentation: { damageBonus: 0.3, range: 130, mutationSlowdown: 0.3 },
    },
  },
};

describe('Slot Site bonus', () => {
  it('Blood Vessel raises the range of a combat Immune Cell by 20 %, nothing else', () => {
    expect(immuneCellStatsInSlot(statsConfig, 'macrophage', 1, 'bloodVessel')).toMatchObject({
      damage: 10,
      attacksPerSecond: 1,
      range: 120,
    });
  });

  it('Lymph Duct raises the attack speed by 15 %, Lymphoid Follicle the damage by 15 %', () => {
    expect(immuneCellStatsInSlot(statsConfig, 'macrophage', 1, 'lymphDuct')).toMatchObject({ damage: 10, attacksPerSecond: 1.15, range: 100 });
    expect(immuneCellStatsInSlot(statsConfig, 'macrophage', 1, 'lymphoidFollicle')).toMatchObject({ attacksPerSecond: 1, range: 100 });
    expect(immuneCellStatsInSlot(statsConfig, 'macrophage', 1, 'lymphoidFollicle').damage).toBeCloseTo(11.5, 9);
  });

  it('multiplies with Level and milestones: applies to the final stats', () => {
    const plain = immuneCellStatsInSlot(withNoSiteBonuses(statsConfig), 'macrophage', 10, 'lymphoidFollicle');
    const boosted = immuneCellStatsInSlot(statsConfig, 'macrophage', 10, 'lymphoidFollicle');
    expect(boosted.damage).toBeCloseTo(plain.damage * 1.15, 9);
    expect(boosted.damageMultiplier).toBe(plain.damageMultiplier);
  });

  it('raises Tissue Repair in a Lymphoid Follicle like damage', () => {
    const repair = (site: SlotSiteId) => immuneCellStatsInSlot(statsConfig, 'm2Macrophage', 1, site).tissueRepairPerSecond;
    expect(repair('lymphoidFollicle')).toBeCloseTo(repair('bloodVessel') * 1.15, 9);
    expect(repair('bloodVessel')).toBe(repair('lymphDuct'));
  });

  it('raises a Dendritic Cell’s Antigen Presentation by 15 % relative in a Lymphoid Follicle (+30 % → +34.5 %), its reach stays 130', () => {
    const follicle = immuneCellStatsInSlot(statsConfig, 'dendriticCell', 1, 'lymphoidFollicle');
    expect(follicle.antigenPresentation!.damageBonus).toBeCloseTo(0.345, 9);
    expect(follicle.antigenPresentation!.range).toBe(130);
    expect(follicle.range).toBe(130);
    for (const site of ['bloodVessel', 'lymphDuct'] as const) {
      const stats = immuneCellStatsInSlot(statsConfig, 'dendriticCell', 1, site);
      expect(stats.antigenPresentation!.damageBonus).toBe(0.3);
      expect(stats).toMatchObject({ damage: 0, attacksPerSecond: 0, range: 130 });
    }
  });

  it('tells which bonuses apply to a kind: none of the combat ones for a Dendritic Cell', () => {
    expect(slotSiteBonus(statsConfig, 'bloodVessel', 'macrophage')).toEqual({ range: 0.2, attackSpeed: 0, damage: 0, antigenPresentation: 0 });
    expect(slotSiteBonus(statsConfig, 'lymphoidFollicle', 'plasmaCell')).toEqual({ range: 0, attackSpeed: 0, damage: 0.15, antigenPresentation: 0 });
    expect(slotSiteBonus(statsConfig, 'bloodVessel', 'dendriticCell')).toEqual({ range: 0, attackSpeed: 0, damage: 0, antigenPresentation: 0 });
    expect(slotSiteBonus(statsConfig, 'lymphoidFollicle', 'conventionalDendriticCell')).toEqual({
      range: 0,
      attackSpeed: 0,
      damage: 0,
      antigenPresentation: 0.15,
    });
  });
});

const allUnlocked = { ...noAdaptations, macrophage: 1, neutrophil: 1, bCell: 1, dendriticCell: 1, lymphVessel: 7 };

/** The index of the first Slot with this Slot Site. */
const slotWith = (run: Run, site: SlotSiteId) => run.slots.find((slot) => slot.slotSite === site)!.index;

/** A Run whose Immune Cells cost nothing and whose one still, tough Streptococcus is reachable from every Slot. */
function arenaRun(seed = 1): Run {
  return createRun(
    {
      ...statsConfig,
      startingAtp: 1000,
      differentiationLevel: 1,
      battlefield: { radius: 100 },
      lymphNode: { ...statsConfig.lymphNode, range: 0, maxHp: 1e9 },
      immuneCellTypes: {
        ...statsConfig.immuneCellTypes,
        macrophage: { ...statsConfig.immuneCellTypes.macrophage, placementCost: 0, range: 1000 },
        dendriticCell: { ...statsConfig.immuneCellTypes.dendriticCell, placementCost: 0 },
      },
      pathogenTypes: {
        ...statsConfig.pathogenTypes,
        streptococcus: { radius: 10, hp: 1e6, speed: 0, contactDamagePerSecond: 0, atpReward: 0, spawnWeight: 1 },
      },
      waves: { ...statsConfig.waves, durationSeconds: 1000, spawnIntervalSeconds: 1000, spawnRateGrowth: 1, hpGrowth: 1, firstThemedWave: 1000 },
    },
    seed,
    allUnlocked,
  );
}

describe('Slot Site in a Run', () => {
  it('a placed Immune Cell gets its Slot’s bonus, and keeps it with each Level and Differentiation', () => {
    const run = arenaRun();
    const vessel = slotWith(run, 'bloodVessel');
    placeImmuneCell(run, vessel, 'macrophage');
    expect(run.slots[vessel]!.immuneCell!.range).toBe(1200);
    differentiate(run, vessel, 'm2Macrophage');
    expect(run.slots[vessel]!.immuneCell!.range).toBe(immuneCellStatsInSlot(arenaRun().config, 'm2Macrophage', 1, 'bloodVessel').range);
  });

  it('a hit from a Lymphoid Follicle deals 15 % more', () => {
    const run = arenaRun();
    const follicle = slotWith(run, 'lymphoidFollicle');
    placeImmuneCell(run, follicle, 'macrophage');
    advanceRun(run, 0.5);
    expect(run.damageThisRun.bySource.macrophage).toBeCloseTo(11.5, 9);
  });

  it('a Dendritic Cell in a Lymphoid Follicle presents +34.5 % to its neighbours, on top of their own Slot Site bonus', () => {
    // On the ring every Slot has neighbours within 130.
    const run = arenaRun();
    const dendritic = slotWith(run, 'lymphoidFollicle');
    const neighbour = run.slots.find(
      (slot) => slot.index !== dendritic && Math.hypot(slot.x - run.slots[dendritic]!.x, slot.y - run.slots[dendritic]!.y) <= 130,
    )!;
    placeImmuneCell(run, dendritic, 'dendriticCell');
    placeImmuneCell(run, neighbour.index, 'macrophage');
    advanceRun(run, 0.5);
    const siteFactor = neighbour.slotSite === 'lymphoidFollicle' ? 1.15 : 1;
    expect(run.damageThisRun.bySource.macrophage).toBeCloseTo(10 * siteFactor * 1.345, 9);
  });

  it('Tissue Repair of an M2 Macrophage in a Lymphoid Follicle is 15 % higher', () => {
    const run = arenaRun();
    const follicle = slotWith(run, 'lymphoidFollicle');
    placeImmuneCell(run, follicle, 'macrophage');
    differentiate(run, follicle, 'm2Macrophage');
    expect(tissueRepair(run)).toBeCloseTo(statsConfig.differentiatedTypes.m2Macrophage.tissueRepairPerSecond! * 1.15, 9);
  });
});
