import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { setLanguage } from '../i18n';
import { createRun } from '../sim';
import { battlefieldHud } from './battlefieldHudView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const runWith = (wave: number) => Object.assign(createRun(config, 1), { wave });

describe('battlefieldHud', () => {
  it('shows the Wave', () => {
    expect(battlefieldHud(runWith(3))).toEqual({ wave: '3', bossWave: null });
  });

  it('formats large numbers for the current language', () => {
    expect(battlefieldHud(runWith(1234)).wave).toBe('1.23K');
    setLanguage('cs');
    expect(battlefieldHud(runWith(1234)).wave).toBe('1,23K');
  });

  it('marks every tenth Wave as a Boss Wave', () => {
    expect(battlefieldHud(runWith(10)).bossWave).toBe('Boss Wave');
    expect(battlefieldHud(runWith(20)).bossWave).toBe('Boss Wave');
    expect(battlefieldHud(runWith(11)).bossWave).toBeNull();
    setLanguage('cs');
    expect(battlefieldHud(runWith(10)).bossWave).toBe('Vlna s bossem');
  });
});
