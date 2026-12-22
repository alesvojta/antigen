import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { entries, entryIds } from '../data/immunopedia';
import { setLanguage } from '../i18n';
import { entryText } from '../i18n/immunopedia';
import {
  discoveryNoticeTitle,
  entryIllustration,
  entryPage,
  immunopediaList,
  isImmunopediaKey,
  unreadBadge,
} from './immunopediaView';

beforeEach(() => setLanguage('en'));
afterEach(() => setLanguage('en'));

const press = { code: 'KeyI', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, typing: false };

describe('immunopediaList', () => {
  it('lists every Entry by section, discovered ones by title, the rest as ???, with counts', () => {
    const list = immunopediaList({ discovered: ['lymphNode', 'macrophage', 'candida'], unread: ['candida'] });
    expect(list.countLabel).toBe(`Discovered 3 / ${entryIds.length}`);
    expect(list.sections.map((s) => [s.category, s.title, s.countLabel])).toEqual([
      ['body', 'Body', '1 / 1'],
      ['immuneCells', 'Immune Cells', '1 / 8'],
      ['pathogens', 'Pathogens', '1 / 4'],
      ['mechanics', 'Mechanics', '0 / 6'],
    ]);
    const immuneCells = list.sections[1]!.entries;
    expect(immuneCells[0]).toEqual({ entryId: 'macrophage', discovered: true, unread: false, label: entryText('macrophage').title });
    expect(immuneCells[1]).toEqual({ entryId: 'neutrophil', discovered: false, unread: false, label: '???' });
    expect(list.sections[2]!.entries.find((e) => e.entryId === 'candida')).toMatchObject({ discovered: true, unread: true });
  });

  it('keeps every section in Immunopedia order and covers all Entries once', () => {
    const list = immunopediaList({ discovered: [], unread: [] });
    expect(list.sections.flatMap((s) => s.entries.map((e) => e.entryId))).toEqual([...entryIds]);
  });
});

describe('unreadBadge', () => {
  it('counts unread Entries, none when all are read', () => {
    expect(unreadBadge({ discovered: ['lymphNode'], unread: [] })).toBeNull();
    expect(unreadBadge({ discovered: ['lymphNode', 'fever'], unread: ['lymphNode', 'fever'] })).toEqual({ count: '2', label: '2 new Entries' });
  });

  it('uses Czech plurals', () => {
    setLanguage('cs');
    expect(unreadBadge({ discovered: [], unread: ['fever'] })?.label).toBe('1 nové heslo');
    expect(unreadBadge({ discovered: [], unread: ['fever', 'apoptosis', 'lymphNode'] })?.label).toBe('3 nová hesla');
    expect(unreadBadge({ discovered: [], unread: ['fever', 'apoptosis', 'lymphNode', 'candida', 'bCell'] })?.label).toBe('5 nových hesel');
  });
});

describe('discoveryNoticeTitle', () => {
  it('names one new Entry, or counts and names several', () => {
    expect(discoveryNoticeTitle(['macrophage'])).toBe(`New Immunopedia Entry: ${entryText('macrophage').title}`);
    expect(discoveryNoticeTitle(['lymphNode', 'streptococcus'])).toBe(
      `2 new Immunopedia Entries: ${entryText('lymphNode').title}, ${entryText('streptococcus').title}`,
    );
  });

  it('reads naturally in Czech', () => {
    setLanguage('cs');
    expect(discoveryNoticeTitle(['macrophage'])).toBe(`Nové heslo v Imunopedii: ${entryText('macrophage', 'cs').title}`);
  });
});

describe('entryPage', () => {
  it('shows the Entry text in sections and its sources', () => {
    const text = entryText('fever');
    const page = entryPage('fever');
    expect(page.title).toBe(text.title);
    expect(page.sections).toEqual([
      { heading: 'How it works', text: text.summary },
      { heading: 'In the game', text: text.inGame },
      { heading: 'In reality', text: text.inReality },
      { heading: 'Fun fact', text: text.funFact },
    ]);
    expect(page.sources).toEqual(entries.fever.sources);
  });
});

describe('entryIllustration', () => {
  it('draws game shapes: Pathogens, Immune Cells, Abilities, Damage Types and the Lymph Node', () => {
    expect(entryIllustration('candida')).toEqual({ kind: 'pathogen', pathogenTypeId: 'candida' });
    expect(entryIllustration('bCell')).toEqual({ kind: 'immuneCell', immuneCellTypeId: 'bCell' });
    expect(entryIllustration('vaccination')).toEqual({ kind: 'ability', abilityId: 'vaccination' });
    expect(entryIllustration('resistanceMutation')).toEqual({ kind: 'damageTypes' });
    expect(entryIllustration('lymphNode')).toEqual({ kind: 'lymphNode' });
    for (const id of entryIds) expect(entryIllustration(id)).toBeDefined();
  });

  it('shows both Differentiated Types of a Differentiation Entry side by side', () => {
    expect(entryIllustration('macrophageDifferentiation')).toEqual({
      kind: 'differentiation',
      differentiatedTypeIds: ['m1Macrophage', 'm2Macrophage'],
    });
    expect(entryIllustration('neutrophilDifferentiation')).toEqual({
      kind: 'differentiation',
      differentiatedTypeIds: ['netoticNeutrophil', 'degranulatingNeutrophil'],
    });
    expect(entryIllustration('bCellDifferentiation')).toEqual({
      kind: 'differentiation',
      differentiatedTypeIds: ['plasmaCell', 'memoryBCell'],
    });
    expect(entryIllustration('dendriticCellDifferentiation')).toEqual({
      kind: 'differentiation',
      differentiatedTypeIds: ['conventionalDendriticCell', 'plasmacytoidDendriticCell'],
    });
  });
});

describe('isImmunopediaKey', () => {
  it('is the I key without modifiers, not while typing', () => {
    expect(isImmunopediaKey(press)).toBe(true);
    expect(isImmunopediaKey({ ...press, code: 'KeyO' })).toBe(false);
    expect(isImmunopediaKey({ ...press, typing: true })).toBe(false);
    expect(isImmunopediaKey({ ...press, metaKey: true })).toBe(false);
    expect(isImmunopediaKey({ ...press, shiftKey: true })).toBe(false);
  });
});
