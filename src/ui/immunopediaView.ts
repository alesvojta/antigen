import type { AbilityId, DifferentiatedTypeId, ImmuneCellTypeId, PathogenTypeId } from '../data/config';
import { entries, entryCategories, entryIds, type EntryCategory, type EntryId, type Source } from '../data/immunopedia';
import { formatNumber, getLanguage, t } from '../i18n';
import { entryText } from '../i18n/immunopedia';
import type { ImmunopediaProgress } from '../game/immunopedia';
import type { AbilityKeyPress } from './abilityBarView';

/** One Entry in the Immunopedia list: its title once discovered, "???" before. */
export interface EntryListItem {
  readonly entryId: EntryId;
  readonly discovered: boolean;
  readonly unread: boolean;
  readonly label: string;
}

export interface EntrySection {
  readonly category: EntryCategory;
  readonly title: string;
  /** Discovered of all in the section, e.g. "1 / 8". */
  readonly countLabel: string;
  readonly entries: readonly EntryListItem[];
}

export interface ImmunopediaList {
  /** E.g. "Discovered 7 / 19". */
  readonly countLabel: string;
  readonly sections: readonly EntrySection[];
}

/** The Immunopedia's list: every Entry by section (`entryCategories`), in Immunopedia order. */
export function immunopediaList(progress: ImmunopediaProgress): ImmunopediaList {
  const language = getLanguage();
  const count = (discovered: number, total: number) => ({
    discovered: formatNumber(discovered, language),
    total: formatNumber(total, language),
  });
  const sections = entryCategories.map((category): EntrySection => {
    const items = entryIds
      .filter((id) => entries[id].category === category)
      .map((entryId): EntryListItem => {
        const discovered = progress.discovered.includes(entryId);
        return {
          entryId,
          discovered,
          unread: discovered && progress.unread.includes(entryId),
          label: discovered ? entryText(entryId, language).title : t('immunopedia.undiscovered'),
        };
      });
    const found = items.filter((item) => item.discovered).length;
    return {
      category,
      title: t(`immunopedia.categories.${category}`),
      countLabel: t('immunopedia.sectionCount', count(found, items.length)),
      entries: items,
    };
  });
  const found = entryIds.filter((id) => progress.discovered.includes(id)).length;
  return { countLabel: t('immunopedia.totalCount', count(found, entryIds.length)), sections };
}

/** The unread count on the Immunopedia button, or null when everything is read. */
export function unreadBadge(progress: ImmunopediaProgress): { readonly count: string; readonly label: string } | null {
  const count = progress.unread.length;
  if (count === 0) return null;
  return { count: formatNumber(count, getLanguage()), label: t('immunopedia.unread', { count }) };
}

/** The notice about newly discovered Entries: the name of one, or the count and names of several. */
export function discoveryNoticeTitle(ids: readonly EntryId[]): string {
  const language = getLanguage();
  const names = ids.map((id) => entryText(id, language).title);
  return t('immunopedia.discovered', { count: ids.length, name: names[0] ?? '', names: names.join(', ') });
}

export interface EntryPage {
  readonly title: string;
  readonly sections: readonly { readonly heading: string; readonly text: string }[];
  readonly sources: readonly Source[];
}

/** An Entry's page: title, "How it works", "In the game", "In reality", "Fun fact" and sources. */
export function entryPage(entryId: EntryId): EntryPage {
  const text = entryText(entryId);
  return {
    title: text.title,
    sections: [
      { heading: t('immunopedia.howItWorks'), text: text.summary },
      { heading: t('immunopedia.inGame'), text: text.inGame },
      { heading: t('immunopedia.inReality'), text: text.inReality },
      { heading: t('immunopedia.funFact'), text: text.funFact },
    ],
    sources: entries[entryId].sources,
  };
}

/**
 * What an Entry shows as its picture until real illustrations come (M5): the
 * game's own shapes, Immune Cells and the Lymph Node drawn as on the
 * battlefield. A Differentiation Entry shows both Differentiated Types of its
 * pair side by side; Resistance and Mutation the Damage Types.
 */
export type EntryIllustration =
  | { readonly kind: 'pathogen'; readonly pathogenTypeId: PathogenTypeId }
  | { readonly kind: 'immuneCell'; readonly immuneCellTypeId: ImmuneCellTypeId }
  | { readonly kind: 'differentiation'; readonly differentiatedTypeIds: readonly [DifferentiatedTypeId, DifferentiatedTypeId] }
  | { readonly kind: 'ability'; readonly abilityId: AbilityId }
  | { readonly kind: 'damageTypes' }
  | { readonly kind: 'lymphNode' }
  | { readonly kind: 'memory' }
  | { readonly kind: 'apoptosis' };

const illustrations: Record<EntryId, EntryIllustration> = {
  lymphNode: { kind: 'lymphNode' },
  macrophage: { kind: 'immuneCell', immuneCellTypeId: 'macrophage' },
  neutrophil: { kind: 'immuneCell', immuneCellTypeId: 'neutrophil' },
  bCell: { kind: 'immuneCell', immuneCellTypeId: 'bCell' },
  dendriticCell: { kind: 'immuneCell', immuneCellTypeId: 'dendriticCell' },
  macrophageDifferentiation: { kind: 'differentiation', differentiatedTypeIds: ['m1Macrophage', 'm2Macrophage'] },
  neutrophilDifferentiation: { kind: 'differentiation', differentiatedTypeIds: ['netoticNeutrophil', 'degranulatingNeutrophil'] },
  bCellDifferentiation: { kind: 'differentiation', differentiatedTypeIds: ['plasmaCell', 'memoryBCell'] },
  dendriticCellDifferentiation: { kind: 'differentiation', differentiatedTypeIds: ['conventionalDendriticCell', 'plasmacytoidDendriticCell'] },
  streptococcus: { kind: 'pathogen', pathogenTypeId: 'streptococcus' },
  influenza: { kind: 'pathogen', pathogenTypeId: 'influenza' },
  candida: { kind: 'pathogen', pathogenTypeId: 'candida' },
  schistosoma: { kind: 'pathogen', pathogenTypeId: 'schistosoma' },
  resistanceMutation: { kind: 'damageTypes' },
  fever: { kind: 'ability', abilityId: 'fever' },
  inflammation: { kind: 'ability', abilityId: 'inflammation' },
  vaccination: { kind: 'ability', abilityId: 'vaccination' },
  immunologicalMemory: { kind: 'memory' },
  apoptosis: { kind: 'apoptosis' },
};

export function entryIllustration(entryId: EntryId): EntryIllustration {
  return illustrations[entryId];
}

/** Whether a keydown opens or closes the Immunopedia: the I key (by physical key), no modifier, not while typing. */
export function isImmunopediaKey(press: AbilityKeyPress): boolean {
  return press.code === 'KeyI' && !press.typing && !press.ctrlKey && !press.altKey && !press.metaKey && !press.shiftKey;
}
