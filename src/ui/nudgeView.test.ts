import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../data/config';
import { setLanguage } from '../i18n';
import { castAbility, createRun, noAdaptations } from '../sim';
import { nudgeText } from './nudgeView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

describe('nudgeText', () => {
  it('says what to do', () => {
    const run = createRun(config, 1, noAdaptations);
    expect(nudgeText(run, 'runUpgrades')).toBe('Spend ATP on Run Upgrades in the panel on the right.');
    expect(nudgeText(run, 'levelUp')).toBe('Click an Immune Cell to buy it a Level.');
  });

  it('names the first ready Ability and its key', () => {
    const run = createRun(config, 1, { ...noAdaptations, fever: 1, inflammation: 1 });
    expect(nudgeText(run, 'ability')).toBe('Press 1 or click Fever when Pathogens close in.');
    castAbility(run, 'fever');
    expect(nudgeText(run, 'ability')).toBe('Press 2 or click Inflammation when Pathogens close in.');
  });

  it('reads in Czech', () => {
    setLanguage('cs');
    const run = createRun(config, 1, { ...noAdaptations, fever: 1 });
    expect(nudgeText(run, 'ability')).toBe('Stiskni 1 nebo klikni na tlačítko Horečka, když se patogeny blíží.');
  });
});
