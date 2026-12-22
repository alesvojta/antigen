import { useEffect, useRef, useState } from 'preact/hooks';
import type { AdaptationId, MemoryTreeBranch } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { adaptationCost } from '../sim';
import {
  adaptationDescriptionText,
  adaptationEffectText,
  defaultMemoryTreeTab,
  memoryTreeRevealHint,
  memoryTreeTabs,
  type MemoryTreeTabView,
} from './adaptationView';
import { SaveBackupSection, type SaveBackup } from './SaveBackupSection';

/** Between Runs: spend Memory on Adaptations, then start a New Run. */
export function MemoryTreeScreen({
  controller,
  onNewRun,
  saveBackup,
}: {
  controller: GameController;
  onNewRun: () => void;
  /** Save export and import; the section is left out without it. */
  saveBackup?: SaveBackup | undefined;
}) {
  const { progress } = controller;
  const { config } = controller.run;
  const language = getLanguage();
  const tabs = memoryTreeTabs(config, progress);
  const revealHint = memoryTreeRevealHint(config, progress);
  // Focus New Run for keyboard players without scrolling to it: the screen opens at the top, title visible.
  const newRunButton = useRef<HTMLButtonElement>(null);
  useEffect(() => newRunButton.current?.focus({ preventScroll: true }), []);

  return (
    <div class="overlay memory-tree" role="dialog" aria-modal="true" aria-labelledby="memory-tree-title">
      <div class="overlay-card memory-tree-card">
        <header class="memory-tree-header">
          <h2 id="memory-tree-title">{t('memoryTree.title')}</h2>
          <dl class="memory-tree-balance">
            <dt>{t('memoryTree.memory')}</dt>
            <dd class="memory">{formatNumber(progress.memory, language)}</dd>
            <dt>{t('memoryTree.bestWave')}</dt>
            <dd>{formatNumber(progress.bestWave, language)}</dd>
            <dt>{t('memoryTree.runsCompleted')}</dt>
            <dd>{formatNumber(progress.runsCompleted, language)}</dd>
            <dt>{t('memoryTree.bossesDefeated')}</dt>
            <dd>{formatNumber(progress.bossesDefeated, language)}</dd>
          </dl>
        </header>
        <p class="memory-tree-intro">{t('memoryTree.intro')}</p>
        {tabs.length === 1 ? (
          <section class="memory-tree-branch">
            <h3>{t(`memoryTree.branches.${tabs[0]!.branch}`)}</h3>
            <AdaptationList controller={controller} tab={tabs[0]!} />
          </section>
        ) : (
          <MemoryTreeTabs controller={controller} tabs={tabs} />
        )}
        {revealHint && <p class="memory-tree-intro">{revealHint}</p>}
        <button type="button" class="primary" onClick={onNewRun} ref={newRunButton}>
          {t('memoryTree.newRun')}
        </button>
        {saveBackup && <SaveBackupSection saveBackup={saveBackup} progress={progress} />}
      </div>
    </div>
  );
}

/**
 * The branches as text tabs (like the damage overview's), so the card holds
 * one branch at a time. Opens on the first branch with something to buy; the
 * choice then stays put (buying does not switch it). A count on a tab marks
 * Adaptations to buy that are out of sight.
 */
function MemoryTreeTabs({ controller, tabs }: { controller: GameController; tabs: readonly MemoryTreeTabView[] }) {
  const [chosen, setChosen] = useState<MemoryTreeBranch | null>(() => defaultMemoryTreeTab(tabs));
  const selected = tabs.find((tab) => tab.branch === chosen)?.branch ?? tabs[0]?.branch;
  const tabButtons = useRef<Partial<Record<MemoryTreeBranch, HTMLButtonElement | null>>>({});

  // Arrow keys move between tabs (roving tabindex: only the selected tab is in the Tab order).
  const onKeyDown = (event: KeyboardEvent) => {
    const index = tabs.findIndex((tab) => tab.branch === selected);
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    let next: number | undefined;
    if (step !== undefined) next = (index + step + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    const branch = tabs[next]!.branch;
    setChosen(branch);
    tabButtons.current[branch]?.focus();
  };

  return (
    <>
      <div class="text-tabs memory-tree-tabs" role="tablist" aria-label={t('memoryTree.branchTabs')} onKeyDown={onKeyDown}>
        {tabs.map(({ branch, purchasable }) => (
          <button
            key={branch}
            ref={(button) => {
              tabButtons.current[branch] = button;
            }}
            type="button"
            role="tab"
            id={`memory-tree-tab-${branch}`}
            aria-selected={branch === selected}
            aria-controls={`memory-tree-panel-${branch}`}
            tabIndex={branch === selected ? 0 : -1}
            onClick={() => setChosen(branch)}
          >
            {t(`memoryTree.branches.${branch}`)}
            {purchasable > 0 && (
              <>
                <span class="memory-tree-tab-badge" aria-hidden="true">
                  {formatNumber(purchasable, getLanguage())}
                </span>
                {/* Leading comma and space keep the accessible name readable: "Body, 7 Adaptations to buy". */}
                <span class="visually-hidden">, {t('memoryTree.purchasableCount', { count: purchasable })}</span>
              </>
            )}
          </button>
        ))}
      </div>
      {/* Only the selected panel shows; the card is pinned to the top (styles.css), so switching moves only its bottom edge. */}
      {tabs.map((tab) => (
        <div
          key={tab.branch}
          role="tabpanel"
          id={`memory-tree-panel-${tab.branch}`}
          aria-labelledby={`memory-tree-tab-${tab.branch}`}
          hidden={tab.branch !== selected}
        >
          {tab.branch === selected && <AdaptationList controller={controller} tab={tab} />}
        </div>
      ))}
    </>
  );
}

function AdaptationList({ controller, tab }: { controller: GameController; tab: MemoryTreeTabView }) {
  return (
    <ul class="memory-tree-adaptations">
      {tab.adaptationIds.map((id) => (
        <AdaptationItem key={id} controller={controller} id={id} />
      ))}
    </ul>
  );
}

function AdaptationItem({ controller, id }: { controller: GameController; id: AdaptationId }) {
  const config = controller.run.config;
  const { maxLevel } = config.adaptations[id];
  const level = controller.progress.adaptations[id];
  const maxed = level >= maxLevel;
  const cost = adaptationCost(config, id, level);
  const affordable = controller.progress.memory >= cost;
  const language = getLanguage();
  const current = adaptationEffectText(config, id, level);

  return (
    <li class="adaptation">
      <div class="adaptation-info">
        <span class="adaptation-name">{t(`memoryTree.names.${id}`)}</span>
        <span class="adaptation-level">
          {Number.isFinite(maxLevel) ? t('memoryTree.levelOfMax', { level, maxLevel }) : t('memoryTree.level', { level })}
        </span>
        <span class="adaptation-description">{adaptationDescriptionText(config, id)}</span>
        <span class="adaptation-effect">
          {maxed ? current : t('memoryTree.effectChange', { current, next: adaptationEffectText(config, id, level + 1) })}
        </span>
      </div>
      <button
        type="button"
        class="adaptation-buy"
        disabled={maxed || !affordable}
        onClick={() => controller.purchaseAdaptation(id)}
      >
        {maxed ? t('memoryTree.maxLevel') : t('memoryTree.buy', { cost: formatNumber(cost, language) })}
      </button>
    </li>
  );
}
