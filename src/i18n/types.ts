import type { en } from './en';

/** Plural forms keyed by Intl.PluralRules category; `other` is always required. */
export type PluralForms = { readonly other: string } & {
  readonly [K in Exclude<Intl.LDMLPluralRule, 'other'>]?: string;
};

type Widen<T> = T extends string
  ? string
  : T extends { readonly other: string }
    ? PluralForms
    : { readonly [K in keyof T]: Widen<T[K]> };

/** Shape every language must match exactly: same keys as `en`, any strings. */
export type Dictionary = Widen<typeof en>;

type Leaf = string | PluralForms;

/** Dot-path keys of all leaves, e.g. `'hud.wave'`. */
export type TranslationKey<T = Dictionary> = {
  [K in keyof T & string]: T[K] extends Leaf ? K : `${K}.${TranslationKey<T[K]>}`;
}[keyof T & string];

export type LeafAt<P extends string, T = Dictionary> = P extends `${infer H}.${infer R}`
  ? H extends keyof T
    ? LeafAt<R, T[H]>
    : never
  : P extends keyof T
    ? T[P]
    : never;

export type Params = Record<string, string | number>;

export type Language = 'en' | 'cs';
