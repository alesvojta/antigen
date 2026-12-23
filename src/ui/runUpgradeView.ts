import { runUpgradeIds } from '../data/config';
import { formatNumber, formatStat, getLanguage, t } from '../i18n';
import type { Run } from '../sim';

/** The Run's ATP rounded down: Run Upgrade costs are whole ATP, so "6" shown means a cost of 6 is affordable. */
export function atpText(run: Pick<Run, 'atp'>): string {
  return formatNumber(Math.floor(run.atp), getLanguage());
}

/** How many Run Upgrades the Run's ATP can buy right now (max Level ones excluded). */
export function affordableRunUpgradeCount(run: Run): number {
  return runUpgradeIds.filter((id) => {
    const upgrade = run.runUpgrades[id];
    return upgrade.level < run.config.runUpgrades[id].maxLevel && run.atp >= upgrade.cost;
  }).length;
}

/**
 * The Lymph Node's Regeneration (Run Upgrade) as shown on its row, with the
 * Tissue Repair of placed M2 Macrophages added when there is any.
 */
export function regenerationValueText(regenerationPerSecond: number, tissueRepairPerSecond: number): string {
  const language = getLanguage();
  const value = formatStat(regenerationPerSecond, language);
  return tissueRepairPerSecond > 0
    ? t('runUpgrades.regenerationWithTissueRepair', { value, repair: formatStat(tissueRepairPerSecond, language) })
    : t('runUpgrades.values.regeneration', { value });
}
