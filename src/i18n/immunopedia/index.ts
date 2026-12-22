import type { Language } from '../types';
import { getLanguage } from '../language';
import { cs } from './cs';
import { en } from './en';
import type { EntryText, ImmunopediaTexts } from './types';
import type { EntryId, FactId } from '../../data/immunopedia';

const texts: Record<Language, ImmunopediaTexts> = { en, cs };

export function entryText(id: EntryId, language: Language = getLanguage()): EntryText {
  return texts[language].entries[id];
}

export function factText(id: FactId, language: Language = getLanguage()): string {
  return texts[language].facts[id];
}

export type { EntryText, ImmunopediaTexts };
