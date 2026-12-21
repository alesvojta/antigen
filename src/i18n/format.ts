import type { Language } from './types';

export type NumberNotation = 'suffix' | 'scientific';

const SUFFIXES = ['', 'K', 'M', 'B', 'T'] as const;
const SIGNIFICANT_DIGITS = 3;

/**
 * Format a game number. `suffix` notation: plain below 1000, then K/M/B/T with
 * 3 significant digits, scientific beyond T. Only the decimal separator is
 * localised; suffixes and exponent marker are the same in every language.
 */
export function formatNumber(
  value: number,
  language: Language,
  notation: NumberNotation = 'suffix',
): string {
  if (!Number.isFinite(value)) return new Intl.NumberFormat(language).format(value);
  const abs = Math.abs(value);

  if (abs < 1000) {
    return new Intl.NumberFormat(language, {
      maximumFractionDigits: 2,
      useGrouping: false,
    }).format(value);
  }

  if (notation === 'suffix') {
    const mantissaFormat = new Intl.NumberFormat(language, {
      maximumSignificantDigits: SIGNIFICANT_DIGITS,
      useGrouping: false,
    });
    let tier = Math.floor(Math.log10(abs) / 3);
    // Rounding can push the mantissa to 1000 (999_950 → "1000K"); bump the tier.
    if (tier < SUFFIXES.length && Number(Math.abs(value / 1000 ** tier).toPrecision(SIGNIFICANT_DIGITS)) >= 1000) {
      tier += 1;
    }
    if (tier < SUFFIXES.length) {
      return mantissaFormat.format(value / 1000 ** tier) + SUFFIXES[tier];
    }
  }

  return new Intl.NumberFormat(language, {
    notation: 'scientific',
    maximumSignificantDigits: SIGNIFICANT_DIGITS,
  })
    .format(value)
    .replace('E', 'e');
}
