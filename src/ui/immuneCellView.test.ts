import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config as balanceConfig, type GameConfig } from '../data/config';
import { pinAntigenPresentation } from '../test/pinnedAntigenPresentation';
import { setLanguage } from '../i18n';
import { apoptosisButtonText, levelUpMilestoneBadge, milestoneProgressText, presentationBadge } from './immuneCellView';

/** Antigen Presentation at its design defaults, independent of balancing. */
const config = pinAntigenPresentation(balanceConfig);

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const cfg: GameConfig = {
  ...config,
  immuneCellTypes: { ...config.immuneCellTypes, macrophage: { ...config.immuneCellTypes.macrophage, damage: 20 } },
  immuneCellLevels: { ...config.immuneCellLevels, damagePerLevel: 0.25, milestoneInterval: 10, milestoneDamageMultiplier: 2 },
};

describe('milestoneProgressText', () => {
  it('counts the Levels left to the next milestone and names its multiplier', () => {
    expect(milestoneProgressText(cfg, 7)).toBe('Level 7 — 3 to ×2');
    expect(milestoneProgressText(cfg, 10)).toBe('Level 10 — 10 to ×2');
    setLanguage('cs');
    expect(milestoneProgressText(cfg, 9)).toBe('Úroveň 9 – ještě 1 do ×2');
  });

  it('counts the Levels to the next milestone of a Dendritic Cell kind without a damage multiplier', () => {
    expect(milestoneProgressText(config, 7, 'conventionalDendriticCell')).toBe('Level 7 — 3 to milestone');
    expect(milestoneProgressText(config, 7, 'macrophage')).toBe('Level 7 — 3 to ×2');
  });
});

describe('levelUpMilestoneBadge', () => {
  it('calls out a milestone on the Level up button only when the next Level is one', () => {
    expect(levelUpMilestoneBadge(cfg, 'macrophage', 9)).toBe('×2');
    expect(levelUpMilestoneBadge(cfg, 'macrophage', 10)).toBeNull();
    expect(levelUpMilestoneBadge(cfg, 'dendriticCell', 19)).toBe('milestone');
    setLanguage('cs');
    expect(levelUpMilestoneBadge(cfg, 'plasmacytoidDendriticCell', 29)).toBe('milník');
  });
});

describe('presentationBadge', () => {
  it('gives the Slot menu a short tag with a hint for an Immune Cell boosted by Antigen Presentation, or nothing', () => {
    expect(presentationBadge(0.46)).toMatchObject({ label: '+46% presentation' });
    expect(presentationBadge(0.46)!.hint).toMatch(/Dendritic Cell/);
    expect(presentationBadge(0)).toBeNull();
    setLanguage('cs');
    expect(presentationBadge(0.3)!.label).toBe('+30 % prezentace');
  });
});

describe('apoptosisButtonText', () => {
  it('names Apoptosis, then asks to confirm with the ATP refund; the hint gives the refund share', () => {
    expect(apoptosisButtonText(cfg, 23, false)).toEqual({
      label: 'Apoptosis',
      hint: 'The Immune Cell dies and frees its Slot. Returns 50% of the ATP invested.',
    });
    expect(apoptosisButtonText(cfg, 1234, true).label).toBe('Confirm: +1.23K ATP');
    setLanguage('cs');
    expect(apoptosisButtonText(cfg, 1234, true)).toEqual({
      label: 'Potvrdit: +1,23K ATP',
      hint: 'Imunitní buňka zanikne a uvolní svou pozici. Vrátí 50 % vložených ATP.',
    });
    expect(apoptosisButtonText(cfg, 23, false).label).toBe('Apoptóza');
  });
});
