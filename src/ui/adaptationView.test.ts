import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config, type GameConfig } from '../data/config';
import { setLanguage } from '../i18n';
import { adaptationEffectText } from './adaptationView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const cfg: GameConfig = {
  ...config,
  adaptations: {
    ...config.adaptations,
    resilience: { ...config.adaptations.resilience, effectPerLevel: 25 },
    cheaperSynthesis: { ...config.adaptations.cheaperSynthesis, effectPerLevel: 0.05 },
    immunologicalMemory: { ...config.adaptations.immunologicalMemory, effectPerLevel: 0.1 },
    acceleration: { ...config.adaptations.acceleration, effectPerLevel: 1 },
  },
};

describe('adaptationEffectText', () => {
  it('shows the total bonus at a level, in the unit of the Adaptation', () => {
    expect(adaptationEffectText(cfg, 'resilience', 2)).toBe('+50 HP');
    expect(adaptationEffectText(cfg, 'immunologicalMemory', 3)).toBe('+30%');
    expect(adaptationEffectText(cfg, 'cheaperSynthesis', 2)).toBe('−9.75%'); // 1 − 0.95²
    expect(adaptationEffectText(cfg, 'acceleration', 0)).toBe('1×');
    expect(adaptationEffectText(cfg, 'acceleration', 1)).toBe('2×');
  });

  it('uses Czech number formatting and spacing', () => {
    setLanguage('cs');
    expect(adaptationEffectText(cfg, 'cheaperSynthesis', 2)).toBe('−9,75 %');
    expect(adaptationEffectText(cfg, 'resilience', 1)).toBe('+25 HP');
  });
});
