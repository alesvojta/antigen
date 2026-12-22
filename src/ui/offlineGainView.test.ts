import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { offlineGainView } from './offlineGainView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const gain = (awaySeconds: number, memory = 120, capped = false) => ({
  awaySeconds,
  memory,
  countedSeconds: Math.min(awaySeconds, 8 * 3600),
  capped,
});

describe('Welcome back card', () => {
  it('shows the time away in whole minutes, then hours and minutes, then days and hours', () => {
    expect(offlineGainView(gain(61)).away).toBe('1 minute');
    expect(offlineGainView(gain(45 * 60 + 59)).away).toBe('45 minutes');
    expect(offlineGainView(gain(3600)).away).toBe('1 hour');
    expect(offlineGainView(gain(2 * 3600 + 5 * 60)).away).toBe('2 hours 5 minutes');
    expect(offlineGainView(gain(26 * 3600 + 40 * 60)).away).toBe('1 day 2 hours');
    expect(offlineGainView(gain(3 * 86400 + 10 * 60)).away).toBe('3 days');
  });

  it('shows the Memory gained, and a note only when the time was capped', () => {
    expect(offlineGainView(gain(3600, 1234)).memory).toBe('+1.23K');
    expect(offlineGainView(gain(3600)).cappedNote).toBeNull();
    expect(offlineGainView(gain(30 * 3600, 720, true)).cappedNote).toBe('Only the first 8 hours count.');
  });

  it('speaks Czech with Czech plurals', () => {
    setLanguage('cs');
    expect(offlineGainView(gain(60)).away).toBe('1 minuta');
    expect(offlineGainView(gain(2 * 3600 + 3 * 60)).away).toBe('2 hodiny 3 minuty');
    expect(offlineGainView(gain(5 * 86400 + 5 * 3600)).away).toBe('5 dní 5 hodin');
    expect(offlineGainView(gain(30 * 3600, 720, true)).cappedNote).toBe('Počítá se nejvýš 8 hodin.');
  });
});
