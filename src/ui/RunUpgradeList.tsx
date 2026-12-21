import { runUpgradeIds } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import { runUpgradeStat } from '../sim';

/** Attack speed shows two decimals, so its small per-Level gains stay visible. */
const attackSpeedFormat: FormatStatOptions = { smallValueDecimals: 2 };

export function RunUpgradeList({ controller, disabled }: { controller: GameController; disabled: boolean }) {
  const run = controller.run;
  const language = getLanguage();
  const ended = disabled || run.runEnd !== null;

  return (
    <section class="run-upgrades">
      <h2>{t('runUpgrades.title')}</h2>
      <ul>
        {runUpgradeIds.map((id) => {
          const upgrade = run.runUpgrades[id];
          const maxed = upgrade.level >= run.config.runUpgrades[id].maxLevel;
          const affordable = run.atp >= upgrade.cost;
          const value = run.lymphNode[runUpgradeStat[id]];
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
                <span class="run-upgrade-value">
                  {t(`runUpgrades.values.${id}`, {
                    value: formatStat(value, language, id === 'attackSpeed' ? attackSpeedFormat : undefined),
                  })}
                </span>
                <span class="run-upgrade-cost">
                  {maxed ? t('runUpgrades.maxLevel') : t('runUpgrades.cost', { cost: formatNumber(upgrade.cost, language) })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
