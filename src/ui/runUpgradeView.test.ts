import { describe, expect, it } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { createRun, type Run } from '../sim';
import { affordableRunUpgradeCount } from './runUpgradeView';

// Base costs: damage 5, maxHp 5, attackSpeed 8, regeneration 8, range 10, atpGain 15.
const withAtp = (run: Run, atp: number): Run => ({ ...run, atp });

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
