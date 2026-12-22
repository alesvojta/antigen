import { useEffect, useRef } from 'preact/hooks';
import type { AdaptationId } from '../data/config';
import type { GameController } from '../game/controller';
import { formatNumber, getLanguage, t } from '../i18n';
import { adaptationCost } from '../sim';
import { adaptationDescriptionText, adaptationEffectText, memoryTreeBranchesShown, memoryTreeRevealHint } from './adaptationView';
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
  const branches = memoryTreeBranchesShown(config, progress);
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
        {branches.map(({ branch, adaptationIds: ids }) => (
          <section key={branch} class="memory-tree-branch">
            <h3>{t(`memoryTree.branches.${branch}`)}</h3>
            <ul>
              {ids.map((id) => (
                <AdaptationItem key={id} controller={controller} id={id} />
              ))}
            </ul>
          </section>
        ))}
        {revealHint && <p class="memory-tree-intro">{revealHint}</p>}
        <button type="button" class="primary" onClick={onNewRun} ref={newRunButton}>
          {t('memoryTree.newRun')}
        </button>
        {saveBackup && <SaveBackupSection saveBackup={saveBackup} progress={progress} />}
      </div>
    </div>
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
