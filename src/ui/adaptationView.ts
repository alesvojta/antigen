import { abilityIds, adaptationIds, memoryTreeBranches, type AbilityId, type AdaptationId, type GameConfig, type MemoryTreeBranch } from '../data/config';
import { formatNumber, formatStat, getLanguage, t } from '../i18n';
import { adaptationEffect, isAdaptationAvailable, unlockedImmuneCellType, type AdaptationLevels } from '../sim';

/** Adaptations whose effect is a fraction, shown as a percentage. */
const percentAdaptations: ReadonlySet<AdaptationId> = new Set([
  'efficientMetabolism',
  'cheaperSynthesis',
  'immunologicalMemory',
]);

/** Percentage Adaptations that compound per level; their total is shown rounded to whole percent. */
const compoundingPercentAdaptations: ReadonlySet<AdaptationId> = new Set(['strongerLymphNode', 'resilience']);

/** Adaptations whose effect is a number with a unit (`memoryTree.effects`). */
type EffectAdaptationId = Exclude<AdaptationId, 'macrophage' | 'neutrophil' | 'bCell' | 'dendriticCell' | 'lymphVessel' | AbilityId>;

const isAbilityUnlock = (id: AdaptationId): id is AbilityId => (abilityIds as readonly AdaptationId[]).includes(id);

/** The total effect of an Adaptation at `level`, as shown in the Memory Tree (e.g. "+56% max HP", "−9.75%", "2×"). */
export function adaptationEffectText(config: GameConfig, id: AdaptationId, level: number): string {
  // Unlocking an Immune Cell Type (Macrophage's first Slot is in its description).
  if (unlockedImmuneCellType(id) || isAbilityUnlock(id)) return level > 0 ? t('memoryTree.unlocked') : t('memoryTree.locked');
  const effect = adaptationEffect(config, id, level);
  if (id === 'lymphVessel') return t('memoryTree.slotCount', { count: effect });
  // Acceleration's effect is extra speed steps; players see the resulting top speed.
  const value = compoundingPercentAdaptations.has(id)
    ? Math.round(effect * 100)
    : percentAdaptations.has(id)
      ? effect * 100
      : id === 'acceleration'
        ? 1 + effect
        : effect;
  return t(`memoryTree.effects.${id as EffectAdaptationId}`, { value: formatNumber(value, getLanguage()) });
}

/** An Adaptation's description in the Memory Tree; an Ability unlock names its effect and Cooldown from the config. */
export function adaptationDescriptionText(config: GameConfig, id: AdaptationId): string {
  if (!isAbilityUnlock(id)) return t(`memoryTree.descriptions.${id}`);
  const language = getLanguage();
  const seconds = (value: number) => formatStat(value, language);
  const percent = (fraction: number) => formatStat(fraction * 100, language);
  const { fever, inflammation, vaccination } = config.abilities;
  switch (id) {
    case 'fever':
      return t('memoryTree.descriptions.fever', {
        strength: percent(fever.slowStrength),
        duration: seconds(fever.durationSeconds),
        cooldown: seconds(fever.cooldownSeconds),
      });
    case 'inflammation':
      return t('memoryTree.descriptions.inflammation', {
        bonus: percent(inflammation.damageBonus),
        duration: seconds(inflammation.durationSeconds),
        cooldown: seconds(inflammation.cooldownSeconds),
      });
    case 'vaccination':
      return t('memoryTree.descriptions.vaccination', {
        drop: percent(vaccination.resistanceDrop),
        cooldown: seconds(vaccination.cooldownSeconds),
      });
  }
}

export interface MemoryTreeBranchView {
  readonly branch: MemoryTreeBranch;
  readonly adaptationIds: readonly AdaptationId[];
}

/**
 * Branches and Adaptations the Memory Tree shows, in display order. An
 * Adaptation that requires another stays hidden until that one is bought
 * (progressive reveal); empty branches are left out.
 */
export function memoryTreeBranchesShown(config: GameConfig, adaptations: AdaptationLevels): MemoryTreeBranchView[] {
  return memoryTreeBranches
    .map((branch) => ({
      branch,
      adaptationIds: adaptationIds.filter(
        (id) => config.adaptations[id].branch === branch && isAdaptationAvailable(config, adaptations, id),
      ),
    }))
    .filter(({ adaptationIds: ids }) => ids.length > 0);
}
