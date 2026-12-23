import { runUpgradeIds, type RunUpgradeId } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, formatStat, getLanguage, t, type FormatStatOptions } from '../i18n';
import { runUpgradeStat, tissueRepair } from '../sim';
import { CollapsibleSection } from './CollapsibleSection';
import { affordableRunUpgradeCount, atpText, regenerationValueText } from './runUpgradeView';

/**
 * Attack speed and the ATP Gain multiplier show two decimals, so their small
 * gains (×1.1 → ×1.21 with Efficient Metabolism) stay visible.
 */
const twoDecimals: FormatStatOptions = { smallValueDecimals: 2 };
const statFormat: Partial<Record<RunUpgradeId, FormatStatOptions>> = { attackSpeed: twoDecimals, atpGain: twoDecimals };

/** Run Upgrades of the Lymph Node; the heading collapses the section (a saved UI preference) and shows the ATP while expanded. */
export function RunUpgradeList({
  controller,
  disabled,
  collapsed,
  onCollapsedChange,
}: {
  controller: GameController;
  disabled: boolean;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
}) {
  const run = controller.run;
  const language = getLanguage();
  const ended = disabled || run.runEnd !== null;

  return (
    <CollapsibleSection
      id="run-upgrades"
      class="run-upgrades"
      title={t('runUpgrades.title')}
      summary={t('runUpgrades.affordableSummary', {
        affordable: formatNumber(ended ? 0 : affordableRunUpgradeCount(run), language),
      })}
      expandedSummary={
        <>
          {t('hud.atp')} <strong class="atp-balance">{atpText(run)}</strong>
        </>
      }
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
    >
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
                  {id === 'regeneration'
                    ? regenerationValueText(value, tissueRepair(run))
                    : t(`runUpgrades.values.${id}`, { value: formatStat(value, language, statFormat[id]) })}
                </span>
                <span class="run-upgrade-cost">
                  {maxed ? t('runUpgrades.maxLevel') : t('runUpgrades.cost', { cost: formatNumber(upgrade.cost, language) })}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </CollapsibleSection>
  );
}
