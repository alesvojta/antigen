import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { newMetaProgress } from '../sim';
import { saveImportComparison, saveImportError } from './saveBackupView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

describe('Save backup', () => {
  it('compares Memory and Best Wave now with the imported save', () => {
    const now = { ...newMetaProgress(), memory: 1234, bestWave: 17 };
    const imported = { ...newMetaProgress(), memory: 50, bestWave: 3 };
    expect(saveImportComparison(now, imported)).toEqual([
      { label: 'Memory', now: '1.23K', imported: '50' },
      { label: 'Best Wave', now: '17', imported: '3' },
    ]);
  });

  it('explains an invalid save and a save from a newer version differently', () => {
    expect(saveImportError('invalid')).toBe('This is not a valid Antigen save.');
    expect(saveImportError('newerVersion')).toBe('This save is from a newer version of Antigen. Update the game and try again.');
  });

  it('speaks Czech', () => {
    setLanguage('cs');
    expect(saveImportComparison(newMetaProgress(), newMetaProgress()).map((row) => row.label)).toEqual(['Paměť', 'Rekordní vlna']);
    expect(saveImportError('invalid')).toBe('Tohle není platná uložená hra Antigenu.');
  });
});
