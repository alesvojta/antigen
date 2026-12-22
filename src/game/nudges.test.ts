import { describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { castAbility, createRun, noAdaptations, placeImmuneCell, purchaseRunUpgrade, contract } from '../sim';
import { withoutSlotSiteBonuses } from '../test/pinnedSlotSites';
import { activeNudge, markNudgeDone, nudgesDoneFromPastProgress, readyAbility } from './nudges';

const config: GameConfig = withoutSlotSiteBonuses(balanceConfig);
const macrophage = { ...noAdaptations, macrophage: 1 };
const withAtp = (startingAtp: number): GameConfig => ({ ...config, startingAtp });

describe('the active Nudge', () => {
  it('shows none while ATP is short of the cheapest Run Upgrade', () => {
    // The cheapest Run Upgrades (Damage, Max HP) cost 5 ATP.
    expect(activeNudge(createRun(withAtp(4), 1, noAdaptations), [])).toBeNull();
  });

  it('points to Run Upgrades once ATP covers the cheapest one', () => {
    expect(activeNudge(createRun(withAtp(5), 1, noAdaptations), [])).toBe('runUpgrades');
  });

  it('stops pointing to Run Upgrades once one was bought in this Run', () => {
    const run = createRun(withAtp(20), 1, noAdaptations);
    purchaseRunUpgrade(run, 'damage');
    expect(activeNudge(run, [])).toBeNull();
  });

  it('points to placing an Immune Cell while an Immune Cell Type is unlocked and an unlocked Slot is empty', () => {
    expect(activeNudge(createRun(withAtp(0), 1, macrophage), [])).toBe('placeImmuneCell');
    expect(activeNudge(createRun(withAtp(0), 1, noAdaptations), [])).toBeNull();
  });

  it('stops pointing to placement once every unlocked Slot is taken', () => {
    const run = createRun(withAtp(1e9), 1, macrophage);
    run.slots.forEach((slot) => slot.unlocked && placeImmuneCell(run, slot.index, 'macrophage'));
    expect(activeNudge(run, ['runUpgrades', 'levelUp'])).toBeNull();
  });

  it('points to a Level once ATP covers the next Level of some Immune Cell', () => {
    const run = createRun(withAtp(config.immuneCellTypes.macrophage.placementCost + 9), 1, macrophage);
    placeImmuneCell(run, 0, 'macrophage');
    const placed = ['runUpgrades', 'placeImmuneCell'] as const;
    // The first Level costs 10 ATP.
    expect(activeNudge(run, placed)).toBeNull();
    (run as { atp: number }).atp += 1;
    expect(activeNudge(run, placed)).toBe('levelUp');
  });

  it('points to an Ability while one is ready, naming the first ready one', () => {
    const run = createRun(withAtp(0), 1, { ...noAdaptations, fever: 1, inflammation: 1 });
    expect(activeNudge(run, [])).toBe('ability');
    expect(readyAbility(run)).toBe('fever');
    castAbility(run, 'fever');
    expect(readyAbility(run)).toBe('inflammation');
    castAbility(run, 'inflammation');
    expect(activeNudge(run, [])).toBeNull();
  });

  it('does not count Vaccination as ready while there is no Resistance to lower', () => {
    const run = createRun(withAtp(0), 1, { ...noAdaptations, vaccination: 1 });
    expect(readyAbility(run)).toBeNull();
    expect(activeNudge(run, [])).toBeNull();
  });

  it('shows the first relevant Nudge not yet done, in the agreed order', () => {
    const run = createRun(withAtp(1e9), 1, { ...macrophage, fever: 1 });
    expect(activeNudge(run, [])).toBe('placeImmuneCell');
    expect(activeNudge(run, ['placeImmuneCell'])).toBe('runUpgrades');
    placeImmuneCell(run, 0, 'macrophage');
    expect(activeNudge(run, ['runUpgrades', 'placeImmuneCell'])).toBe('levelUp');
    expect(activeNudge(run, ['runUpgrades', 'placeImmuneCell', 'levelUp'])).toBe('ability');
    expect(activeNudge(run, ['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability'])).toBeNull();
  });

  it('shows none after Run End', () => {
    const run = createRun(withAtp(1e9), 1, macrophage);
    contract(run);
    expect(activeNudge(run, [])).toBeNull();
  });
});

describe('Nudges done', () => {
  it('adds a Nudge as done once, in Nudge order', () => {
    const done = markNudgeDone(['levelUp'], 'runUpgrades');
    expect(done).toEqual(['runUpgrades', 'levelUp']);
    expect(markNudgeDone(done, 'levelUp')).toBe(done);
  });

  it('counts every Nudge done for a player who has finished a Run, none for a new one', () => {
    expect(nudgesDoneFromPastProgress(1)).toEqual(['placeImmuneCell', 'runUpgrades', 'levelUp', 'ability']);
    expect(nudgesDoneFromPastProgress(0)).toEqual([]);
  });
});
