import { runUpgradeIds, type RunUpgradeId } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import type { LymphNode } from '../sim';

/** Lymph Node stat shown on each Run Upgrade button (display only; the sim applies the effect). */
const displayedStat = {
  damage: 'damage',
  attackSpeed: 'attacksPerSecond',
  range: 'range',
  maxHp: 'maxHp',
  regeneration: 'regenerationPerSecond',
  atpGain: 'atpGainMultiplier',
} as const satisfies Record<RunUpgradeId, keyof LymphNode>;

export function RunUpgradeList({ controller }: { controller: GameController }) {
  const run = controller.run;
  const language = getLanguage();
  const ended = run.runEnd !== null;

  return (
    <section class="run-upgrades">
      <h2>{t('runUpgrades.title')}</h2>
      <ul>
        {runUpgradeIds.map((id) => {
          const upgrade = run.runUpgrades[id];
          const maxed = upgrade.level >= run.config.runUpgrades[id].maxLevel;
          const affordable = run.atp >= upgrade.cost;
          const value = run.lymphNode[displayedStat[id]];
          return (
            <li key={id}>
              <button
                type="button"
                class="run-upgrade"
                disabled={ended || maxed || !affordable}
                onClick={() => controller.purchaseRunUpgrade(id)}
              >
                <span class="run-upgrade-name">{t(`runUpgrades.names.${id}`)}</span>
                <span class="run-upgrade-level">{t('runUpgrades.level', { level: upgrade.level })}</span>
                <span class="run-upgrade-value">{t(`runUpgrades.values.${id}`, { value: formatNumber(value, language) })}</span>
                <span class="run-upgrade-cost">
                  {maxed ? t('runUpgrades.maxLevel') : t('runUpgrades.cost', { cost: upgrade.cost })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
