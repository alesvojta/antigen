import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { milestoneProgressText, nextLevelPreview } from './immuneCellView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const cfg: GameConfig = {
  ...config,
  immuneCellTypes: { macrophage: { ...config.immuneCellTypes.macrophage, damage: 20 } },
  immuneCellLevels: { ...config.immuneCellLevels, damagePerLevel: 0.25, milestoneInterval: 10, milestoneDamageMultiplier: 2 },
};

describe('milestoneProgressText', () => {
  it('counts the Levels left to the next milestone and names its multiplier', () => {
    expect(milestoneProgressText(cfg, 7)).toBe('Level 7 — 3 to ×2');
    expect(milestoneProgressText(cfg, 10)).toBe('Level 10 — 10 to ×2');
    setLanguage('cs');
    expect(milestoneProgressText(cfg, 9)).toBe('Úroveň 9 — ještě 1 do ×2');
  });
});

describe('nextLevelPreview', () => {
  it('shows the damage now and at the next Level', () => {
    expect(nextLevelPreview(cfg, 'macrophage', 7)).toEqual({ text: '50 → 55 damage', milestone: false });
  });

  it('rounds the damage like other stats: whole from 10 up, one decimal below', () => {
    const withDamage = (damage: number): GameConfig => ({
      ...cfg,
      immuneCellTypes: { macrophage: { ...cfg.immuneCellTypes.macrophage, damage } },
    });
    // Level 2: × 1.25, Level 3: × 1.5
    expect(nextLevelPreview(withDamage(25), 'macrophage', 2).text).toBe('31 → 38 damage');
    setLanguage('cs');
    expect(nextLevelPreview(withDamage(3), 'macrophage', 2).text).toBe('3,8 → 4,5 poškození');
  });

  it('calls out a milestone when the next Level is one', () => {
    // Level 9: 20 × (1 + 8 × 0.25) = 60; Level 10: 20 × (1 + 9 × 0.25) × 2 = 130
    expect(nextLevelPreview(cfg, 'macrophage', 9)).toEqual({ text: '60 → 130 damage (milestone ×2)', milestone: true });
    setLanguage('cs');
    expect(nextLevelPreview(cfg, 'macrophage', 9).text).toBe('60 → 130 poškození (milník ×2)');
  });
});
