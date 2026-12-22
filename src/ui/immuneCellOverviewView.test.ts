import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as balanceConfig, type DifferentiatedTypeId, type GameConfig, type SlotSiteId } from '../data/config';
import { setLanguage } from '../i18n';
import { immuneCellStatsInSlot, immuneCellTypeOf, type ImmuneCellKindId } from '../sim';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { pinSlotSites } from '../test/pinnedSlotSites';
import { immuneCellOverview } from './immuneCellOverviewView';

/** Slot Site bonuses and Antigen Presentation at their design defaults; a Macrophage with round Level 1 stats. */
const pinned = pinSlotSites(pinAntigenPresentation(balanceConfig));
const config: GameConfig = {
  ...pinned,
  immuneCellTypes: {
    ...pinned.immuneCellTypes,
    macrophage: { ...pinned.immuneCellTypes.macrophage, damage: 20, attacksPerSecond: 1, range: 100 },
  },
};

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

/** A Slot far from the others (no Antigen Presentation reaches it unless placed `near`). */
function slot(
  index: number,
  slotSite: SlotSiteId,
  content: { kind: ImmuneCellKindId; level: number } | 'empty' | 'locked',
  near = false,
) {
  const position = near ? { x: 1000, y: index } : { x: index * 10_000, y: 0 };
  if (content === 'empty' || content === 'locked') {
    return { index, ...position, unlocked: content === 'empty', slotSite, immuneCell: null };
  }
  const { kind, level } = content;
  const immuneCellTypeId = immuneCellTypeOf(config, kind);
  return {
    index,
    ...position,
    unlocked: true,
    slotSite,
    immuneCell: {
      immuneCellTypeId,
      differentiatedTypeId: kind === immuneCellTypeId ? null : (kind as DifferentiatedTypeId),
      level,
      ...immuneCellStatsInSlot(config, kind, level, slotSite),
    },
  };
}

const overview = (slots: ReturnType<typeof slot>[]) => immuneCellOverview({ config, slots } as never);

describe('immuneCellOverview', () => {
  it('lists each occupied Slot in Slot order with its Immune Cell, Level and short stats', () => {
    const { rows } = overview([slot(0, 'bloodVessel', { kind: 'macrophage', level: 1 }), slot(1, 'lymphDuct', 'empty')]);
    expect(rows).toEqual([
      {
        slotIndex: 0,
        slot: '1',
        slotLabel: 'Slot 1 · Blood Vessel · +20% range',
        name: 'Macrophage',
        level: 'Lv 1',
        stats: '20 damage · 1/s · range 120',
        differentiation: null,
      },
    ]);
  });

  it('marks an Immune Cell whose Differentiation is open, and names a differentiated one by its Differentiated Type', () => {
    setLanguage('cs');
    const { rows } = overview([
      slot(0, 'lymphoidFollicle', { kind: 'macrophage', level: 20 }),
      slot(1, 'lymphDuct', { kind: 'plasmacytoidDendriticCell', level: 20 }),
    ]);
    expect(rows.map((row) => [row.slot, row.name, row.level, row.differentiation])).toEqual([
      ['1', 'Makrofág', 'Úr. 20', 'Lze diferencovat'],
      ['2', 'Plazmacytoidní dendritická buňka', 'Úr. 20', null],
    ]);
  });

  it("shows a Dendritic Cell's damage bonus, and includes it in the damage of a neighbouring Immune Cell", () => {
    const { rows } = overview([
      slot(0, 'lymphDuct', { kind: 'dendriticCell', level: 1 }, true),
      slot(1, 'bloodVessel', { kind: 'macrophage', level: 1 }, true),
    ]);
    // Dendritic Cell, Level 1: +25 % to neighbours; the Macrophage's 20 damage × 1.25 = 25.
    expect(rows.map((row) => row.stats)).toEqual(['+25% to neighbours', '25 damage · 1/s · range 120']);
  });

  it('sums up the empty Slots in one line and leaves locked Slots out', () => {
    const one = overview([slot(0, 'lymphDuct', { kind: 'macrophage', level: 3 }), slot(1, 'lymphDuct', 'empty'), slot(2, 'bloodVessel', 'locked')]);
    expect(one.rows.map((row) => row.slotIndex)).toEqual([0]);
    expect(one.emptySlots).toBe('1 empty Slot');
    expect(overview([slot(0, 'lymphDuct', { kind: 'macrophage', level: 3 }), slot(1, 'bloodVessel', 'locked')]).emptySlots).toBeNull();
    const empties = (count: number) => overview(Array.from({ length: count }, (_, i) => slot(i, 'lymphDuct', 'empty'))).emptySlots;
    expect(empties(3)).toBe('3 empty Slots');
    setLanguage('cs');
    expect([empties(1), empties(2), empties(5)]).toEqual(['1 volná pozice', '2 volné pozice', '5 volných pozic']);
  });
});
