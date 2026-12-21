import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { formatLymphNodeHp } from './format';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

describe('formatLymphNodeHp', () => {
  it('rounds current and max HP by the same stat rule', () => {
    expect(formatLymphNodeHp(244.14, 244.14)).toBe('244 / 244 HP');
    expect(formatLymphNodeHp(120.6, 244.14)).toBe('121 / 244 HP');
    expect(formatLymphNodeHp(7.26, 100)).toBe('7.3 / 100 HP');
    expect(formatLymphNodeHp(1234, 2500)).toBe('1.23K / 2.5K HP');
  });

  it('never shows more HP than the shown max', () => {
    expect(formatLymphNodeHp(244.6, 244.4)).toBe('244 / 244 HP');
  });

  it('never shows 0 while the Lymph Node still has HP', () => {
    expect(formatLymphNodeHp(0.02, 100)).toBe('0.1 / 100 HP');
    expect(formatLymphNodeHp(0, 100)).toBe('0 / 100 HP');
  });

  it('uses the localised decimal separator', () => {
    setLanguage('cs');
    expect(formatLymphNodeHp(7.26, 100)).toBe('7,3 / 100 HP');
  });
});
