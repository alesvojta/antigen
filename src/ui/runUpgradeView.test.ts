import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { createRun, type Run } from '../sim';
import { affordableRunUpgradeCount, atpText, regenerationValueText } from './runUpgradeView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

// Base costs: damage 5, maxHp 5, attackSpeed 8, regeneration 8, range 10, atpGain 15.
const withAtp = (run: Run, atp: number): Run => ({ ...run, atp });

describe('atpText', () => {
  it('rounds the ATP down, so the shown amount is affordable', () => {
    expect(atpText({ atp: 6.97 })).toBe('6');
  });

  it('formats large numbers for the current language', () => {
    expect(atpText({ atp: 1234.9 })).toBe('1.23K');
    setLanguage('cs');
    expect(atpText({ atp: 1234.9 })).toBe('1,23K');
  });
});

describe('affordableRunUpgradeCount', () => {
  it('counts the Run Upgrades the current ATP can buy', () => {
    const run = createRun(config, 1);
    expect(affordableRunUpgradeCount(withAtp(run, 4))).toBe(0);
    expect(affordableRunUpgradeCount(withAtp(run, 5))).toBe(2);
    expect(affordableRunUpgradeCount(withAtp(run, 9.5))).toBe(4);
    expect(affordableRunUpgradeCount(withAtp(run, 1000))).toBe(6);
  });

  it('leaves out Run Upgrades at their max Level', () => {
    const rangeMaxed: GameConfig = {
      ...config,
      runUpgrades: { ...config.runUpgrades, range: { ...config.runUpgrades.range, maxLevel: 0 } },
    };
    expect(affordableRunUpgradeCount(withAtp(createRun(rangeMaxed, 1), 1000))).toBe(5);
  });
});

describe('regenerationValueText', () => {
  it('shows the Regeneration alone, or with the Tissue Repair of M2 Macrophages added', () => {
    expect(regenerationValueText(0.5, 0)).toBe('0.5 HP/s');
    expect(regenerationValueText(0.5, 2.25)).toBe('0.5 HP/s + 2.3 Tissue Repair');
    setLanguage('cs');
    expect(regenerationValueText(0.5, 1)).toBe('0,5 HP/s + 1 oprava tkáně');
  });
});
