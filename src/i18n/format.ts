import type { Language } from './types';

export type NumberNotation = 'suffix' | 'scientific';

let currentNotation: NumberNotation = 'suffix';

/** The notation picked by the player (docs/design/accessibility.md); suffixes until set. */
export function getNumberNotation(): NumberNotation {
  return currentNotation;
}

/** Use `notation` wherever numbers are formatted without an explicit one. */
export function setNumberNotation(notation: NumberNotation): void {
  currentNotation = notation;
}

const SUFFIXES = ['', 'K', 'M', 'B', 'T'] as const;
const SIGNIFICANT_DIGITS = 3;

/**
 * Format a game number. `suffix` notation: plain below 1000, then K/M/B/T with
 * 3 significant digits, scientific beyond T. Only the decimal separator is
 * localised; suffixes and exponent marker are the same in every language.
 * Without an explicit `notation`, the player's choice (`getNumberNotation`) applies.
 */
export function formatNumber(
  value: number,
  language: Language,
  notation: NumberNotation = getNumberNotation(),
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

export interface FormatStatOptions {
  /**
   * Decimals shown below 10 (default 1). Attack speed and ATP Gain use 2, so small gains
   * (0.84 → 0.88 attacks/s) stay visible.
   */
  readonly smallValueDecimals?: 1 | 2;
}

/**
 * Format a stat (damage, attack speed, range, HP…) for display: whole numbers
 * from 10 up, one decimal below 10 (two with `smallValueDecimals: 2`; trailing
 * zeros are dropped, as in `formatNumber`), and `formatNumber`'s K/M/B/T
 * suffixes from 1000 up. The simulation keeps the exact values; this only
 * rounds what players see.
 */
export function formatStat(value: number, language: Language, options: FormatStatOptions = {}): string {
  if (!Number.isFinite(value) || Math.abs(value) >= 1000) return formatNumber(value, language);
  const rounded = Math.abs(value) >= 10 ? Math.round(value) : value;
  if (Math.abs(rounded) >= 1000) return formatNumber(rounded, language); // 999.6 → "1K"
  return new Intl.NumberFormat(language, {
    maximumFractionDigits: options.smallValueDecimals ?? 1,
    useGrouping: false,
  }).format(rounded);
}
