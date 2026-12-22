import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { setLanguage } from '../i18n';
import { createRun } from '../sim';
import { battlefieldHud } from './battlefieldHudView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const runWith = (wave: number, atp: number) => Object.assign(createRun(config, 1), { wave, atp });

describe('battlefieldHud', () => {
  it('shows the Wave and the ATP rounded down, like the panel', () => {
    expect(battlefieldHud(runWith(3, 6.97))).toEqual({ wave: '3', atp: '6', bossWave: null });
  });

  it('formats large numbers for the current language', () => {
    expect(battlefieldHud(runWith(12, 1234.9)).atp).toBe('1.23K');
    setLanguage('cs');
    expect(battlefieldHud(runWith(12, 1234.9)).atp).toBe('1,23K');
  });

  it('marks every tenth Wave as a Boss Wave', () => {
    expect(battlefieldHud(runWith(10, 0)).bossWave).toBe('Boss Wave');
    expect(battlefieldHud(runWith(20, 0)).bossWave).toBe('Boss Wave');
    expect(battlefieldHud(runWith(11, 0)).bossWave).toBeNull();
    setLanguage('cs');
    expect(battlefieldHud(runWith(10, 0)).bossWave).toBe('Vlna s bossem');
  });
});
