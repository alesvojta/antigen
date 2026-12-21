import { cs } from './cs';
import { en } from './en';
import { formatNumber } from './format';
import { getLanguage } from './language';
import type { Dictionary, LeafAt, Language, Params, PluralForms, TranslationKey } from './types';

const dictionaries: Record<Language, Dictionary> = { en, cs };

type ArgsFor<K extends TranslationKey> =
  LeafAt<K> extends PluralForms ? [params: Params & { count: number }] : [params?: Params];

function lookup(dictionary: Dictionary, key: string): string | PluralForms {
  let node: unknown = dictionary;
  for (const part of key.split('.')) node = (node as Record<string, unknown>)[part];
  return node as string | PluralForms;
}

function interpolate(template: string, params: Params, language: Language): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === 'number' ? formatNumber(value, language) : value;
  });
}

/**
 * Translate a dot-path key into the current language.
 * Plural keys require a numeric `count` param; `{name}` placeholders are
 * replaced from params, numbers formatted via `formatNumber`.
 */
export function t<K extends TranslationKey>(key: K, ...args: ArgsFor<K>): string {
  const params: Params = args[0] ?? {};
  const language = getLanguage();
  const entry = lookup(dictionaries[language], key);
  if (typeof entry === 'string') return interpolate(entry, params, language);
  const count = Number(params['count']);
  const category = new Intl.PluralRules(language).select(count);
  return interpolate(entry[category] ?? entry.other, params, language);
}
