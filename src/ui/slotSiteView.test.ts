import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { setLanguage } from '../i18n';
import { pinSlotSites } from '../test/pinnedSlotSites';
import { placementOption, placementUnavailableReason, slotMenuStats, slotSiteBubble, slotSiteHeading } from './slotSiteView';

/** Slot Site bonuses at their design defaults, independent of balancing. */
const config = pinSlotSites(pinAntigenPresentation(balanceConfig));

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

describe('slotSiteHeading', () => {
  it('names the Slot Site and the bonus it gives a fighting Immune Cell', () => {
    expect(slotSiteHeading(config, 'bloodVessel')).toBe('Blood Vessel · +20% range');
    expect(slotSiteHeading(config, 'lymphDuct')).toBe('Lymph Duct · +15% attack speed');
    setLanguage('cs');
    expect(slotSiteHeading(config, 'bloodVessel')).toBe('Krevní céva · +20 % dosahu');
    expect(slotSiteHeading(config, 'lymphoidFollicle')).toBe('Lymfatický folikul · +15 % poškození');
  });
});

describe('slotSiteBubble', () => {
  it('shows the Slot Site with the bonus for fighting Immune Cells', () => {
    expect(slotSiteBubble(config, 'lymphDuct', ['macrophage', 'neutrophil'])).toEqual({
      title: 'Lymph Duct',
      lines: ['+15% attack speed'],
    });
  });

  it('adds what it does for a Dendritic Cell once one is unlocked', () => {
    expect(slotSiteBubble(config, 'lymphoidFollicle', ['macrophage', 'dendriticCell']).lines).toEqual([
      '+15% damage',
      'Dendritic Cell: +15% Antigen Presentation',
    ]);
    setLanguage('cs');
    expect(slotSiteBubble(config, 'bloodVessel', ['dendriticCell']).lines).toEqual(['+20 % dosahu', 'Dendritická buňka: bez účinku']);
  });
});

describe('placementOption', () => {
  /** A Macrophage with round Level 1 stats. */
  const cfg: GameConfig = {
    ...config,
    immuneCellTypes: {
      ...config.immuneCellTypes,
      macrophage: { ...config.immuneCellTypes.macrophage, damage: 20, attacksPerSecond: 1, range: 100 },
    },
  };
  const texts = (option: ReturnType<typeof placementOption>) => option.stats.map((item) => [item.text, item.boosted]);

  it('shows Level 1 stats in this Slot, the boosted one marked, and the bonus', () => {
    const vessel = placementOption(cfg, 'macrophage', 'bloodVessel');
    expect(texts(vessel)).toEqual([
      ['20 damage', false],
      ['1/s', false],
      ['range 120', true],
    ]);
    expect(vessel.bonus).toBe('+20% range');
    setLanguage('cs');
    expect(texts(placementOption(cfg, 'macrophage', 'lymphoidFollicle'))).toEqual([
      ['23 poškození', true],
      ['1/s', false],
      ['dosah 100', false],
    ]);
  });

  it('says a Dendritic Cell gets nothing from a Slot Site without effect', () => {
    const duct = placementOption(cfg, 'dendriticCell', 'lymphDuct');
    expect(texts(duct)).toEqual([['+25% to neighbours', false]]);
    expect(duct.bonus).toBe('no effect');
    // 25 % × 1.15 = 28.75 % → "+29%".
    expect(texts(placementOption(cfg, 'dendriticCell', 'lymphoidFollicle'))).toEqual([['+29% to neighbours', true]]);
  });
});

describe('slotMenuStats', () => {
  it("includes a neighbouring Dendritic Cell's Antigen Presentation in the damage of an Immune Cell in its Slot", () => {
    const stats = { damage: 40, attacksPerSecond: 0.92, range: 150, antigenPresentation: null };
    const bonus = { range: 0, attackSpeed: 0.15, damage: 0, antigenPresentation: 0 };
    expect(slotMenuStats('neutrophil', stats, bonus, 0.25).map((item) => [item.text, item.boosted])).toEqual([
      ['50 damage', false],
      ['0.92/s', true],
      ['range 150', false],
    ]);
  });
});

describe('placementUnavailableReason', () => {
  it('is null when the ATP covers the cost', () => {
    expect(placementUnavailableReason(20, 20)).toBeNull();
    expect(placementUnavailableReason(20, 35.5)).toBeNull();
  });

  it('says how much ATP is missing, rounded up to whole ATP', () => {
    expect(placementUnavailableReason(20, 7.4)).toBe('Not enough ATP: 13 more needed');
    setLanguage('cs');
    expect(placementUnavailableReason(1500, 0)).toBe('Nedostatek ATP: chybí 1,5K');
  });
});
