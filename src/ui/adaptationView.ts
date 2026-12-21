import type { AdaptationId, GameConfig } from '../data/config';
import { formatNumber, getLanguage, t } from '../i18n';
import { adaptationEffect } from '../sim';

/** Adaptations whose effect is a fraction, shown as a percentage. */
const percentAdaptations: ReadonlySet<AdaptationId> = new Set([
  'efficientMetabolism',
  'cheaperSynthesis',
  'immunologicalMemory',
]);

/** The total effect of an Adaptation at `level`, as shown in the Memory Tree (e.g. "+50 HP", "−9.75%", "2×"). */
export function adaptationEffectText(config: GameConfig, id: AdaptationId, level: number): string {
  const effect = adaptationEffect(config, id, level);
  // Acceleration's effect is extra speed steps; players see the resulting top speed.
  const value = percentAdaptations.has(id) ? effect * 100 : id === 'acceleration' ? 1 + effect : effect;
  return t(`memoryTree.effects.${id}`, { value: formatNumber(value, getLanguage()) });
}
