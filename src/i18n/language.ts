import type { Language } from './types';

/** `cs*` → Czech, anything else → English. */
export function detectLanguage(browserLanguage: string | undefined): Language {
  return browserLanguage?.toLowerCase().startsWith('cs') ? 'cs' : 'en';
}

let current: Language = detectLanguage(globalThis.navigator?.language);

export function getLanguage(): Language {
  return current;
}

/** Override the detected language (e.g. from settings). */
export function setLanguage(language: Language): void {
  current = language;
}
