/** Damage categories (GLOSSARY: Damage Type). Resistance never applies to Neutral (ADR 0003). */
export type DamageType = 'phagocytosis' | 'chemical' | 'targeted' | 'neutral';

/** Damage Types that Resistance applies to: every one but Neutral. */
export type ResistedDamageType = Exclude<DamageType, 'neutral'>;

export const resistedDamageTypes: readonly ResistedDamageType[] = ['phagocytosis', 'chemical', 'targeted'];

/** One value per resisted Damage Type (Resistance, Mutation changes). */
export type ResistanceValues = Readonly<Record<ResistedDamageType, number>>;
