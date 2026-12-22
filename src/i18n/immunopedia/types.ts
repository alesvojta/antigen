import type { EntryId, FactId } from '../../data/immunopedia';

/** Text of one Entry in one language. Plain text, no markup. */
export interface EntryText {
  readonly title: string;
  /** "How it works": 2–4 short sentences. */
  readonly summary: string;
  /** How the game models it (1–2 sentences). */
  readonly inGame: string;
  /** How it really is, admitting where the game departs from reality (1–2 sentences). */
  readonly inReality: string;
  /** One surprising true detail. */
  readonly funFact: string;
}

/** All Immunopedia texts of one language; typed so a missing Entry or Fact fails the build. */
export interface ImmunopediaTexts {
  readonly entries: Readonly<Record<EntryId, EntryText>>;
  readonly facts: Readonly<Record<FactId, string>>;
}
