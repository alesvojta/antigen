import { afterEach, describe, expect, it } from 'vitest';
import { detectLanguage, setLanguage, t } from '.';

afterEach(() => setLanguage('en'));

describe('t', () => {
  it('translates plain keys in both languages', () => {
    setLanguage('en');
    expect(t('game.title')).toBe('Antigen');
    setLanguage('cs');
    expect(t('game.title')).toBe('Antigen');
  });

  it('interpolates params and formats numeric ones', () => {
    setLanguage('en');
    expect(t('hud.wave', { wave: 12 })).toBe('Wave 12');
    setLanguage('cs');
    expect(t('hud.wave', { wave: 1500 })).toBe('Vlna 1,5K');
  });

  it('uses English plural categories', () => {
    setLanguage('en');
    expect(t('hud.pathogenCount', { count: 1 })).toBe('1 Pathogen');
    expect(t('hud.pathogenCount', { count: 0 })).toBe('0 Pathogens');
    expect(t('hud.pathogenCount', { count: 5 })).toBe('5 Pathogens');
  });

  it('uses Czech plural categories one/few/many/other', () => {
    setLanguage('cs');
    expect(t('hud.pathogenCount', { count: 1 })).toBe('1 patogen');
    expect(t('hud.pathogenCount', { count: 3 })).toBe('3 patogeny');
    expect(t('hud.pathogenCount', { count: 1.5 })).toBe('1,5 patogenu');
    expect(t('hud.pathogenCount', { count: 5 })).toBe('5 patogenů');
    expect(t('hud.pathogenCount', { count: 0 })).toBe('0 patogenů');
  });
});

describe('detectLanguage', () => {
  it('maps cs* to Czech and everything else to English', () => {
    expect(detectLanguage('cs')).toBe('cs');
    expect(detectLanguage('cs-CZ')).toBe('cs');
    expect(detectLanguage('en-US')).toBe('en');
    expect(detectLanguage('de')).toBe('en');
    expect(detectLanguage(undefined)).toBe('en');
  });
});
