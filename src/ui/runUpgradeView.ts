import { runUpgradeIds } from '../data/config';
import type { Run } from '../sim';

/** How many Run Upgrades the Run's ATP can buy right now (max Level ones excluded). */
export function affordableRunUpgradeCount(run: Run): number {
  return runUpgradeIds.filter((id) => {
    const upgrade = run.runUpgrades[id];
    return upgrade.level < run.config.runUpgrades[id].maxLevel && run.atp >= upgrade.cost;
  }).length;
}
