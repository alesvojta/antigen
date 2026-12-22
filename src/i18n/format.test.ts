import { afterEach, describe, expect, it } from 'vitest';
import { formatNumber, formatStat, getNumberNotation, setNumberNotation } from './format';

describe('formatNumber', () => {
  it('shows small numbers plainly with up to 2 decimals', () => {
    expect(formatNumber(0, 'en')).toBe('0');
    expect(formatNumber(999, 'en')).toBe('999');
    expect(formatNumber(12.345, 'en')).toBe('12.35');
    expect(formatNumber(12.5, 'cs')).toBe('12,5');
  });

  it('uses K/M/B/T suffixes with 3 significant digits', () => {
    expect(formatNumber(1000, 'en')).toBe('1K');
    expect(formatNumber(1234, 'en')).toBe('1.23K');
    expect(formatNumber(12_345, 'en')).toBe('12.3K');
    expect(formatNumber(123_456, 'en')).toBe('123K');
    expect(formatNumber(4_560_000, 'en')).toBe('4.56M');
    expect(formatNumber(7.8e9, 'en')).toBe('7.8B');
    expect(formatNumber(9.99e12, 'en')).toBe('9.99T');
  });

  it('rolls over to the next suffix when rounding reaches 1000', () => {
    expect(formatNumber(999_950, 'en')).toBe('1M');
    expect(formatNumber(999_999_999_999_999, 'en')).toBe('1e15');
  });

  it('switches to scientific notation beyond T', () => {
    expect(formatNumber(1.234e15, 'en')).toBe('1.23e15');
    expect(formatNumber(5e300, 'en')).toBe('5e300');
  });

  it('localises only the decimal separator', () => {
    expect(formatNumber(1234, 'cs')).toBe('1,23K');
    expect(formatNumber(1.234e15, 'cs')).toBe('1,23e15');
  });

  it('handles negative numbers', () => {
    expect(formatNumber(-1234, 'en')).toBe('-1.23K');
  });

  it('supports forced scientific notation', () => {
    expect(formatNumber(1234, 'en', 'scientific')).toBe('1.23e3');
    expect(formatNumber(12, 'en', 'scientific')).toBe('12');
  });
});

describe('formatStat', () => {
  it('shows values of 10 and more as whole numbers', () => {
    expect(formatStat(15.63, 'en')).toBe('16');
    expect(formatStat(15.63, 'cs')).toBe('16');
    expect(formatStat(10, 'en')).toBe('10');
    expect(formatStat(999.4, 'en')).toBe('999');
  });

  it('shows values below 10 with one decimal, with the localised separator', () => {
    expect(formatStat(0.84, 'en')).toBe('0.8');
    expect(formatStat(1.16, 'cs')).toBe('1,2');
    expect(formatStat(9.94, 'en')).toBe('9.9');
  });

  it('drops a zero decimal, like formatNumber', () => {
    expect(formatStat(2, 'cs')).toBe('2');
    expect(formatStat(2.04, 'en')).toBe('2');
    expect(formatStat(0, 'en')).toBe('0');
  });

  it('keeps K/M/B suffixes from 1000 up, also when rounding reaches 1000', () => {
    expect(formatStat(1234.5, 'en')).toBe('1.23K');
    expect(formatStat(4_560_000, 'cs')).toBe('4,56M');
    expect(formatStat(999.6, 'en')).toBe('1K');
  });
});

describe('formatStat with two decimals (attack speed)', () => {
  const twoDecimals = { smallValueDecimals: 2 } as const;

  it('shows values below 10 with up to two decimals, so small gains stay visible', () => {
    expect(formatStat(0.84, 'en', twoDecimals)).toBe('0.84');
    expect(formatStat(0.876, 'cs', twoDecimals)).toBe('0,88');
    expect(formatStat(9.994, 'en', twoDecimals)).toBe('9.99');
  });

  it('drops trailing zeros', () => {
    expect(formatStat(0.8, 'en', twoDecimals)).toBe('0.8');
    expect(formatStat(2, 'cs', twoDecimals)).toBe('2');
    expect(formatStat(1.004, 'en', twoDecimals)).toBe('1');
  });

  it('keeps whole numbers from 10 up', () => {
    expect(formatStat(12.345, 'en', twoDecimals)).toBe('12');
    expect(formatStat(9.996, 'en', twoDecimals)).toBe('10');
  });
});

describe('the chosen number notation', () => {
  afterEach(() => setNumberNotation('suffix'));

  it('starts as suffixes', () => {
    expect(getNumberNotation()).toBe('suffix');
    expect(formatNumber(4_560_000, 'en')).toBe('4.56M');
  });

  it('applies to numbers and stats formatted without an explicit notation', () => {
    setNumberNotation('scientific');
    expect(formatNumber(4_560_000, 'cs')).toBe('4,56e6');
    expect(formatStat(12_345, 'en')).toBe('1.23e4');
    expect(formatStat(12.4, 'en')).toBe('12');
    expect(formatNumber(4_560_000, 'en', 'suffix')).toBe('4.56M');
  });
});
