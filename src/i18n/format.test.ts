import { describe, expect, it } from 'vitest';
import { formatNumber } from './format';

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
