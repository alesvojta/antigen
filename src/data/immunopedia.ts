/**
 * Immunopedia (GLOSSARY: Immunopedia, Entry, Fact): which Entries and Facts
 * exist, their category and sources. Texts live per language in
 * `src/i18n/immunopedia/`. Every Entry and Fact cites at least one source
 * (DESIGN: Vzdělávací vrstva, docs/design/immunopedia.md).
 */

export type EntryId =
  | 'lymphNode'
  | 'macrophage'
  | 'neutrophil'
  | 'bCell'
  | 'dendriticCell'
  | 'macrophageDifferentiation'
  | 'neutrophilDifferentiation'
  | 'bCellDifferentiation'
  | 'dendriticCellDifferentiation'
  | 'streptococcus'
  | 'influenza'
  | 'candida'
  | 'schistosoma'
  | 'resistanceMutation'
  | 'fever'
  | 'inflammation'
  | 'vaccination'
  | 'immunologicalMemory'
  | 'apoptosis';

/** Display order within the Immunopedia. */
export const entryIds: readonly EntryId[] = [
  'lymphNode',
  'macrophage',
  'neutrophil',
  'bCell',
  'dendriticCell',
  'macrophageDifferentiation',
  'neutrophilDifferentiation',
  'bCellDifferentiation',
  'dendriticCellDifferentiation',
  'streptococcus',
  'influenza',
  'candida',
  'schistosoma',
  'resistanceMutation',
  'fever',
  'inflammation',
  'vaccination',
  'immunologicalMemory',
  'apoptosis',
];

/** Immunopedia sections, in display order. */
export type EntryCategory = 'body' | 'immuneCells' | 'pathogens' | 'mechanics';

export const entryCategories: readonly EntryCategory[] = ['body', 'immuneCells', 'pathogens', 'mechanics'];

/** A citable source; titles stay in the source's language (not translated). */
export interface Source {
  readonly title: string;
  readonly url: string;
}

export interface EntryData {
  readonly category: EntryCategory;
  readonly sources: readonly Source[];
}

/** OpenStax Microbiology section; `slug` is the section page name in the book's URL. */
function microbiology(section: string, slug: string): Source {
  return { title: `OpenStax Microbiology, ${section}`, url: `https://openstax.org/books/microbiology/pages/${slug}` };
}

/** OpenStax Biology 2e section; `slug` is the section page name in the book's URL. */
function biology(section: string, slug: string): Source {
  return { title: `OpenStax Biology 2e, ${section}`, url: `https://openstax.org/books/biology-2e/pages/${slug}` };
}

const MICRO_HELMINTHS = microbiology('5.2 Parasitic Helminths', '5-2-parasitic-helminths');
const MICRO_FUNGI = microbiology('5.3 Fungi', '5-3-fungi');
const MICRO_VIRUSES = microbiology('6.1 Viruses', '6-1-viruses');
const MICRO_GROWTH = microbiology('9.1 How Microbes Grow', '9-1-how-microbes-grow');
const MICRO_MUTATIONS = microbiology('11.5 Mutations', '11-5-mutations');
const MICRO_DRUG_RESISTANCE = microbiology('14.5 Drug Resistance', '14-5-drug-resistance');
const MICRO_VIRULENCE = microbiology(
  '15.3 Virulence Factors of Bacterial and Viral Pathogens',
  '15-3-virulence-factors-of-bacterial-and-viral-pathogens',
);
const MICRO_EUKARYOTIC_VIRULENCE = microbiology(
  '15.4 Virulence Factors of Eukaryotic Pathogens',
  '15-4-virulence-factors-of-eukaryotic-pathogens',
);
const MICRO_CHEMICAL_DEFENSES = microbiology('17.2 Chemical Defenses', '17-2-chemical-defenses');
const MICRO_CELLULAR_DEFENSES = microbiology('17.3 Cellular Defenses', '17-3-cellular-defenses');
const MICRO_PHAGOCYTOSIS = microbiology(
  '17.4 Pathogen Recognition and Phagocytosis',
  '17-4-pathogen-recognition-and-phagocytosis',
);
const MICRO_INFLAMMATION_FEVER = microbiology('17.5 Inflammation and Fever', '17-5-inflammation-and-fever');
const MICRO_ADAPTIVE_OVERVIEW = microbiology(
  '18.1 Overview of Specific Adaptive Immunity',
  '18-1-overview-of-specific-adaptive-immunity',
);
const MICRO_ANTIGEN_PRESENTING = microbiology(
  '18.2 Major Histocompatibility Complexes and Antigen-Presenting Cells',
  '18-2-major-histocompatibility-complexes-and-antigen-presenting-cells',
);
const MICRO_T_CELLS = microbiology('18.3 T Lymphocytes and Cellular Immunity', '18-3-t-lymphocytes-and-cellular-immunity');
const MICRO_B_CELLS = microbiology('18.4 B Lymphocytes and Humoral Immunity', '18-4-b-lymphocytes-and-humoral-immunity');
const MICRO_VACCINES = microbiology('18.5 Vaccines', '18-5-vaccines');
const MICRO_RESPIRATORY_VIRUSES = microbiology(
  '22.3 Viral Infections of the Respiratory Tract',
  '22-3-viral-infections-of-the-respiratory-tract',
);
const MICRO_UROGENITAL_FUNGI = microbiology(
  '23.5 Fungal Infections of the Reproductive System',
  '23-5-fungal-infections-of-the-reproductive-system',
);
const MICRO_LYMPHATIC_ANATOMY = microbiology(
  '25.1 Anatomy of the Circulatory and Lymphatic Systems',
  '25-1-anatomy-of-the-circulatory-and-lymphatic-systems',
);
const MICRO_LYMPHATIC_PARASITES = microbiology(
  '25.4 Parasitic Infections of the Circulatory and Lymphatic Systems',
  '25-4-parasitic-infections-of-the-circulatory-and-lymphatic-systems',
);
const BIO_INNATE = biology('42.1 Innate Immune Response', '42-1-innate-immune-response');
const BIO_ADAPTIVE = biology('42.2 Adaptive Immune Response', '42-2-adaptive-immune-response');
const BIO_ANTIBODIES = biology('42.3 Antibodies', '42-3-antibodies');

const MACROPHAGE_POLARIZATION: Source = {
  title:
    'Krzyszczyk et al. (2018), The Role of Macrophages in Acute and Chronic Wound Healing and Interventions to Promote Pro-wound Healing Phenotypes, Frontiers in Physiology',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5938667/',
};
const PLASMACYTOID_DENDRITIC_CELLS: Source = {
  title: 'Reizis (2019), Plasmacytoid Dendritic Cells: Development, Regulation, and Function, Immunity',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6342491/',
};
const CDC_GROUP_A_STREP: Source = {
  title: 'CDC, About Group A Strep Infection',
  url: 'https://www.cdc.gov/group-a-strep/about/index.html',
};
const CDC_INFLUENZA: Source = { title: 'CDC, About Influenza', url: 'https://www.cdc.gov/flu/about/index.html' };
const CDC_FLU_VACCINE: Source = {
  title: 'CDC, Key Facts About Seasonal Flu Vaccine',
  url: 'https://www.cdc.gov/flu/vaccines/keyfacts.html',
};
const CDC_CANDIDIASIS: Source = { title: 'CDC, Candidiasis Basics', url: 'https://www.cdc.gov/candidiasis/about/index.html' };
const CANDIDA_MYCOLOGY: Source = { title: 'Mycology, University of Adelaide: Candida', url: 'https://mycology.adelaide.edu.au/candida' };
const WHO_SCHISTOSOMIASIS: Source = {
  title: 'WHO, Schistosomiasis fact sheet',
  url: 'https://www.who.int/news-room/fact-sheets/detail/schistosomiasis',
};
const CDC_ANTIMICROBIAL_RESISTANCE: Source = {
  title: 'CDC, About Antimicrobial Resistance',
  url: 'https://www.cdc.gov/antimicrobial-resistance/about/index.html',
};
const TISSUE_MACROPHAGES: Source = {
  title: 'Epelman et al. (2014), Origin and Functions of Tissue Macrophages, Immunity',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4470379/',
};
const NEUTROPHIL_TRAPS: Source = {
  title: 'Sørensen and Borregaard (2016), Neutrophil extracellular traps – the dark side of neutrophils, Journal of Clinical Investigation',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4855925/',
};
const SCHISTOSOME_DISGUISE: Source = {
  title: 'Loukas et al. (2001), Receptor for Fc on the Surfaces of Schistosomes, Infection and Immunity',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC98357/',
};
const SCHISTOSOME_STEM_CELLS: Source = {
  title: 'Collins et al. (2016), Stem cell progeny contribute to the schistosome host-parasite interface, eLife',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4841766/',
};
const THYMIC_SELECTION: Source = {
  title: 'Palmer (2003), Negative selection – clearing out the bad apples from the T-cell repertoire, Nature Reviews Immunology',
  url: 'https://www.nature.com/articles/nri1085',
};
const CANDIDA_CARRIAGE: Source = {
  title: 'Delavy et al. (2023), Unveiling Candida albicans intestinal carriage in healthy volunteers, Gut Microbes',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10732203/',
};
const VARIOLATION_IN_CHINA: Source = {
  title: 'Variolation Techniques, Medical Explanations, and Dissemination in Late Imperial China (2026), Emerging Infectious Diseases',
  url: 'https://wwwnc.cdc.gov/eid/article/32/10/26-0729_article',
};
const PENICILLIN_RESISTANT_STAPHYLOCOCCUS: Source = {
  title: 'Shaffer (2013), The Challenge of Antibiotic-Resistant Staphylococcus, Yale Journal of Biology and Medicine',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3670445/',
};
const GROUP_A_STREP_TYPES: Source = {
  title: 'Bessen et al. (2015), Molecular epidemiology and genomics of group A Streptococcus, Infection, Genetics and Evolution',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4416080/',
};
const LANCEFIELD_GROUPS: Source = {
  title: 'Lancefield (1933), A Serological Differentiation of Human and Other Groups of Hemolytic Streptococci, Journal of Experimental Medicine',
  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2132252/',
};
const CDC_EMM_TYPING: Source = {
  title: 'CDC, Group A Strep: emm Typing',
  url: 'https://www.cdc.gov/strep-lab/php/group-a-strep/emm-typing.html',
};
const CLOSTRIDIOIDES_NAME: Source = {
  title: 'Lawson et al. (2016), Reclassification of Clostridium difficile as Clostridioides difficile, Anaerobe',
  url: 'https://pubmed.ncbi.nlm.nih.gov/27370902/',
};
const NOBEL_METCHNIKOFF: Source = {
  title: 'NobelPrize.org, Ilya Mechnikov – Biographical',
  url: 'https://www.nobelprize.org/prizes/medicine/1908/mechnikov/biographical/',
};
const MEDLINEPLUS_LYMPH_NODES: Source = {
  title: 'MedlinePlus, Lymphoid hyperplasia',
  url: 'https://medlineplus.gov/ency/article/001320.htm',
};
const WHO_SMALLPOX: Source = {
  title: 'WHO, Smallpox',
  url: 'https://www.who.int/health-topics/smallpox',
};
const WHO_FOODBORNE_FLUKES: Source = {
  title: 'WHO, Foodborne trematode infections fact sheet',
  url: 'https://www.who.int/news-room/fact-sheets/detail/foodborne-trematode-infections',
};
const WHO_ZOONOTIC_INFLUENZA: Source = {
  title: 'WHO, Influenza (avian and other zoonotic) fact sheet',
  url: 'https://www.who.int/news-room/fact-sheets/detail/influenza-(avian-and-other-zoonotic)',
};
const WHO_VACCINES: Source = {
  title: 'WHO, How do vaccines work?',
  url: 'https://www.who.int/news-room/feature-stories/detail/how-do-vaccines-work',
};
const WHO_RABIES: Source = {
  title: 'WHO, Rabies fact sheet',
  url: 'https://www.who.int/news-room/fact-sheets/detail/rabies',
};

export const entries: Readonly<Record<EntryId, EntryData>> = {
  lymphNode: { category: 'body', sources: [MICRO_LYMPHATIC_ANATOMY, BIO_ADAPTIVE] },
  macrophage: { category: 'immuneCells', sources: [MICRO_CELLULAR_DEFENSES, MICRO_PHAGOCYTOSIS, MICRO_INFLAMMATION_FEVER, TISSUE_MACROPHAGES] },
  neutrophil: { category: 'immuneCells', sources: [MICRO_CELLULAR_DEFENSES, MICRO_PHAGOCYTOSIS] },
  bCell: { category: 'immuneCells', sources: [MICRO_B_CELLS, MICRO_ADAPTIVE_OVERVIEW, BIO_ANTIBODIES] },
  dendriticCell: { category: 'immuneCells', sources: [MICRO_CELLULAR_DEFENSES, MICRO_ANTIGEN_PRESENTING, BIO_ADAPTIVE] },
  macrophageDifferentiation: { category: 'immuneCells', sources: [MACROPHAGE_POLARIZATION, MICRO_INFLAMMATION_FEVER] },
  neutrophilDifferentiation: { category: 'immuneCells', sources: [MICRO_CELLULAR_DEFENSES, NEUTROPHIL_TRAPS] },
  bCellDifferentiation: { category: 'immuneCells', sources: [MICRO_B_CELLS, BIO_ADAPTIVE] },
  dendriticCellDifferentiation: {
    category: 'immuneCells',
    sources: [PLASMACYTOID_DENDRITIC_CELLS, MICRO_ANTIGEN_PRESENTING, MICRO_CHEMICAL_DEFENSES],
  },
  streptococcus: {
    category: 'pathogens',
    sources: [microbiology('4.4 Gram-Positive Bacteria', '4-4-gram-positive-bacteria'), MICRO_VIRULENCE, CDC_GROUP_A_STREP],
  },
  influenza: { category: 'pathogens', sources: [MICRO_RESPIRATORY_VIRUSES, MICRO_VIRUSES, CDC_INFLUENZA, WHO_ZOONOTIC_INFLUENZA] },
  candida: { category: 'pathogens', sources: [MICRO_FUNGI, MICRO_UROGENITAL_FUNGI, CDC_CANDIDIASIS, CANDIDA_MYCOLOGY] },
  schistosoma: {
    category: 'pathogens',
    sources: [
      MICRO_LYMPHATIC_PARASITES,
      MICRO_HELMINTHS,
      WHO_SCHISTOSOMIASIS,
      SCHISTOSOME_DISGUISE,
      SCHISTOSOME_STEM_CELLS,
      WHO_FOODBORNE_FLUKES,
    ],
  },
  resistanceMutation: {
    category: 'mechanics',
    sources: [MICRO_DRUG_RESISTANCE, MICRO_MUTATIONS, MICRO_VIRULENCE, CDC_ANTIMICROBIAL_RESISTANCE],
  },
  fever: { category: 'mechanics', sources: [MICRO_INFLAMMATION_FEVER] },
  inflammation: { category: 'mechanics', sources: [MICRO_INFLAMMATION_FEVER] },
  vaccination: { category: 'mechanics', sources: [MICRO_VACCINES, BIO_ADAPTIVE, WHO_VACCINES, WHO_RABIES] },
  immunologicalMemory: { category: 'mechanics', sources: [MICRO_ADAPTIVE_OVERVIEW, MICRO_B_CELLS, BIO_ADAPTIVE, MICRO_VACCINES] },
  apoptosis: { category: 'mechanics', sources: [MICRO_T_CELLS, MICRO_CELLULAR_DEFENSES, BIO_ADAPTIVE, BIO_INNATE, THYMIC_SELECTION] },
};

export type FactId =
  | 'swollenLymphNodes'
  | 'phagocytosisInStarfish'
  | 'tissueMacrophageNames'
  | 'pusIsNeutrophils'
  | 'vaccineNamedAfterCows'
  | 'bacteriaDoubling'
  | 'feverThermostat'
  | 'bacteriaInTheBody'
  | 'smallpoxEradicated'
  | 'neutrophilNets'
  | 'variolationInChina'
  | 'secondaryResponse'
  | 'fluVaccineEveryYear'
  | 'candidaLivesInUs'
  | 'interferonWarning'
  | 'penicillinResistance'
  | 'schistosomaEggs'
  | 'helminthDisguise'
  | 'strepStrains'
  | 'antibioticsAndGutBacteria';

/** Order in which Run Ends show Facts: one per Run End, cycling once all were shown. Easiest first. */
export const factIds: readonly FactId[] = [
  'swollenLymphNodes',
  'phagocytosisInStarfish',
  'tissueMacrophageNames',
  'pusIsNeutrophils',
  'vaccineNamedAfterCows',
  'bacteriaDoubling',
  'feverThermostat',
  'bacteriaInTheBody',
  'smallpoxEradicated',
  'neutrophilNets',
  'variolationInChina',
  'secondaryResponse',
  'fluVaccineEveryYear',
  'candidaLivesInUs',
  'interferonWarning',
  'penicillinResistance',
  'schistosomaEggs',
  'helminthDisguise',
  'strepStrains',
  'antibioticsAndGutBacteria',
];

export interface FactData {
  readonly sources: readonly Source[];
}

export const facts: Readonly<Record<FactId, FactData>> = {
  swollenLymphNodes: { sources: [MEDLINEPLUS_LYMPH_NODES, MICRO_LYMPHATIC_ANATOMY] },
  phagocytosisInStarfish: { sources: [NOBEL_METCHNIKOFF, MICRO_PHAGOCYTOSIS] },
  tissueMacrophageNames: { sources: [MICRO_CELLULAR_DEFENSES] },
  pusIsNeutrophils: { sources: [MICRO_INFLAMMATION_FEVER, MICRO_CELLULAR_DEFENSES] },
  vaccineNamedAfterCows: { sources: [MICRO_VACCINES] },
  bacteriaDoubling: { sources: [MICRO_GROWTH] },
  feverThermostat: { sources: [MICRO_INFLAMMATION_FEVER] },
  bacteriaInTheBody: {
    sources: [
      microbiology('4.1 Prokaryote Habitats, Relationships, and Microbiomes', '4-1-prokaryote-habitats-relationships-and-microbiomes'),
    ],
  },
  smallpoxEradicated: { sources: [WHO_SMALLPOX, MICRO_RESPIRATORY_VIRUSES] },
  neutrophilNets: { sources: [MICRO_CELLULAR_DEFENSES, NEUTROPHIL_TRAPS] },
  variolationInChina: { sources: [VARIOLATION_IN_CHINA] },
  secondaryResponse: { sources: [MICRO_B_CELLS, BIO_ADAPTIVE] },
  fluVaccineEveryYear: { sources: [CDC_FLU_VACCINE, MICRO_VIRULENCE] },
  candidaLivesInUs: { sources: [CANDIDA_CARRIAGE, CDC_CANDIDIASIS, MICRO_UROGENITAL_FUNGI] },
  interferonWarning: { sources: [MICRO_CHEMICAL_DEFENSES] },
  penicillinResistance: { sources: [PENICILLIN_RESISTANT_STAPHYLOCOCCUS, MICRO_DRUG_RESISTANCE] },
  schistosomaEggs: { sources: [WHO_SCHISTOSOMIASIS] },
  helminthDisguise: { sources: [MICRO_EUKARYOTIC_VIRULENCE] },
  strepStrains: { sources: [LANCEFIELD_GROUPS, GROUP_A_STREP_TYPES, CDC_EMM_TYPING] },
  antibioticsAndGutBacteria: {
    sources: [biology('22.5 Beneficial Prokaryotes', '22-5-beneficial-prokaryotes'), CLOSTRIDIOIDES_NAME],
  },
};
