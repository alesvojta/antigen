# Immunopedia a Facts – podrobná rozhodnutí

Podrobnosti o Immunopedii (Entries, odemykání, obrazovka, zdroje) a Facts na Run End. Přehled je v [DESIGN.md](../../DESIGN.md) (sekce Vzdělávací vrstva).

## Rozhodnutí M4-2

- **19 Entries ve čtyřech sekcích** (`src/data/immunopedia.ts`):
  - **Tělo:** Lymph Node.
  - **Imunitní buňky:** Macrophage, Neutrophil, B Cell, Dendritic Cell a ke každé jedna Entry o její Differentiation. Ta popíše obě varianty dvojice (M1/M2, NETotic/Degranulating, Plasma/Memory B Cell, Conventional/Plasmacytoid) a přizná, kde se hra odchyluje.
  - **Patogeny:** Streptococcus, Influenza, Candida (se sporami), Schistosoma.
  - **Mechaniky:** Resistance a Mutation, Fever, Inflammation, Vaccination, imunologická Memory, Apoptosis.
  - Herní efekty bez vlastní Entry patří do Entry své Immune Cell: Engulf k Macrophage, oxidační výbuch k Neutrophil, Opsonization k B Cell, Antigen Presentation k Dendritic Cell, NETs a Degranulation k Differentiation Neutrophilu.
  - Proč ne Entry na každý pojem: 19 Entries se dá dopsat i ověřit odborníkem a každý herní pojem v nich má místo. Rozšiřování přijde s novým obsahem.
- **Obsah Entry:** název, „jak to funguje“ (2–4 krátké věty), „ve hře“, „ve skutečnosti“ (přizná odchylky hry), zajímavost a aspoň jeden zdroj. Texty jsou pro hráče 12+, v samostatných souborech na jazyk (`src/i18n/immunopedia/en.ts`, `cs.ts`). Zdroje jsou v datech a nepřekládají se.
- **Zdroje:** primárně OpenStax Microbiology a OpenStax Biology 2e (volně dostupné, odkaz na konkrétní kapitolu), doplňkově přehledy CDC/WHO u patogenů. Před vydáním obsah zkontroluje odborník (M5).
- **Odemykání při prvním setkání** (trvalé, v uložené hře):
  - Lymph Node: hned na začátku prvního Runu.
  - Immune Cell Type: při prvním umístění. Differentiation: při první Differentiation dané Immune Cell Type.
  - Pathogen Type: při prvním zničení na bojišti, ne už při objevení (Candida Spores patří ke Candidě). Rozhodl uživatel: heslo je odměna za první úspěch proti novému Pathogenu.
  - Resistance a Mutation: při první Mutation, která něco změnila. Fever, Inflammation, Vaccination: při prvním použití. Immunological Memory: při prvním Run End. Apoptosis: při prvním použití.
  - Objevování čte stav Runu a nemění simulaci. Simulace nanejvýš zveřejní, co se v Runu stalo.
- **Upozornění na novou Entry:** malá hláška „Nové heslo v Imunopedii: Makrofág“ vedle tlačítka Imunopedie na bojišti. Hra se kvůli ní nepauzuje. Kliknutím se Entry otevře. Nepřečtené Entries mají na tlačítku odznak s počtem.
- **Přístup:** tlačítko s ikonou knihy v horním rohu bojiště (ne v pravém panelu) a na obrazovce Memory Tree. Otevřená Imunopedie během Runu hru pozastaví a po zavření vrátí předchozí stav pauzy.
- **Obrazovka:** překryv jako Memory Tree. Vlevo seznam po sekcích s počtem „objeveno 7 / 19“, neobjevené Entries jako „???“ bez názvu. Vpravo vybraná Entry. Ilustrací jsou zatím herní tvary (ikona Pathogenu, Immune Cell, Damage Type nebo Ability). Skutečné ilustrace jsou rozhodnutí pro M5.
- **Facts:** jeden Fact na každém Run End, v pevném pořadí podle počtu odehraných Runů, dokola. Do vyčerpání se neopakují. Každý Fact má zdroj. Zhruba 20 Facts, krátké (1–2 věty). Run End ukáže Fact pod souhrnem.
- **Uložená hra verze 5:** objevené a nepřečtené Entries. Migrace z verze 4 odvodí objevené Entries z dosavadního postupu (odemčené Immune Cell Types, Pathogen Types podle Rekordní Wave, Schistosoma jen po poraženém bossovi, Memory po prvním Run End) a označí je jako přečtené, aby hráče nezahltily odznaky.

## Mimo rozsah M4-2

- Skutečné ilustrace (M5) a kontrola odborníkem (M5).
- Kvízy (po MVP).

## Obsah a zdroje (M4-2)

19 Entries a 20 Facts v EN i CS, každá položka má aspoň jeden zdroj: 28 sekcí OpenStax Microbiology a Biology 2e, přehledy CDC a WHO, dva přehledové články v PMC (M1/M2 makrofágy, plazmacytoidní dendritické buňky) a mykologický atlas University of Adelaide (Candida). Všechny URL byly ověřené proti textu zdroje. `inGame` neuvádí čísla balancu, `inReality` přiznává odchylky hry.

### K ověření odborníkem (M5)

1. Differentiation Neutrophilu: „tentýž neutrofil může pohlcovat, degranulovat nebo vymrštit síť“. OpenStax uvádí všechny tři mechanismy, ale ne, že je umí každý neutrofil.
2. Differentiation Dendritic Cell: pDC „opouštějí kostní dřeň hotové“ (Reizis 2019 zmiňuje i přeměnu in vitro). Vazba interferon → pomalejší Mutation je herní zjednodušení a tak je i popsaná.
3. Schistosoma: maskování molekulami podobnými hostiteli doložené pro helminty obecně (OpenStax 15.4), ne konkrétně pro schistosomu.
4. Candida: termín „blastospora“ (= blastokonidie) je ze zdroje Adelaide, OpenStax popisuje jen pučení.
5. Fact `bacteriaDoubling`: „za sedm hodin přes dva miliony“ je výpočet (2^21) z doloženého zdvojení za 20 minut.
6. Fact `bacteriaInTheBody`: poměr bakterií a lidských buněk zhruba 1 : 1, starší odhad 10 : 1.
7. Immunological Memory: „některé nemoci prodělá člověk obvykle jen jednou“ nemá přímou citaci.
8. Fact `antibioticsAndGutBacteria`: zdroj používá název Clostridium difficile, dnes Clostridioides difficile.
9. Dendritic Cell, zajímavost: „antigen pro T-lymfocyty prezentují jen tři druhy buněk“ (profesionální APC), možná upřesnit.
10. Fact `strepStrains`: třídění podle povrchových bílkovin (Lancefieldová, 1933) je zjednodušené.
11. Pravopis „T-lymfocyty“ a „B-lymfocyt“ se spojovníkem.

Podklad pro odborníka s celým českým obsahem a těmito body je v [expert-review.md](../expert-review.md). Po úpravě textů ho přegenerovat (výpis z `src/i18n/immunopedia/cs.ts` a `src/data/immunopedia.ts`).

## Implementace M4-2

- **Co se v Runu stalo:** simulace zveřejňuje `Run.encounters` (zničené Pathogen Types, umístěné Immune Cell Types, Differentiation podle Immune Cell Type, použité Abilities, Apoptosis, Mutation, která změnila Resistance). Zapisuje se v okamžiku události, takže nic krátkého neunikne (spora zničená v kroku, kdy vznikla; buňka odstraněná Apoptosis). Pravidla odemykání jsou mimo simulaci v `src/game/immunopedia.ts`.
- **Uložení:** objevené a nepřečtené Entries jsou v uložené hře vedle MetaProgress (pole `immunopedia`), ne v něm: hru nemění. Chybějící nebo nečitelné pole (i po migraci 4 → 5) se odvodí z postupu a označí jako přečtené, nic se nezahazuje. Neznámé Entries se zahodí.
- **Hláška o nové Entry:** pod tlačítkem Imunopedie vpravo nahoře na bojišti, 4 s (najetí myší čas zastaví). Entries objevené, dokud hláška svítí, se k ní přidají („3 nová hesla v Imunopedii: Uzlina, Streptokok, Horečka“). Jen nad Runem: na Memory Tree by zakryla zůstatek Memory. Nový Run ji zahodí.
- **Otevřená Imunopedie** pozastaví Run a zablokuje ovládání Runu (pauza, mezerník, klávesy 1–3, panel). Zavření vrátí předchozí stav pauzy, kromě případu, kdy mezitím přišla karta Vítej zpět. Klávesa I funguje na Runu i Memory Tree, ne při kartě Vítej zpět.
- **Ilustrace:** Immune Cells a Uzlina kreslené stejným kódem jako na bojišti (`drawImmuneCellPortrait` v `src/render/immuneCells.ts`, `drawLymphNodeBody` v `src/render/lymphNode.ts`) v malém vlastním Pixi canvasu, jemně animované a bez herního stavu (úder, Digestion, dosah). Měřítko podle nejdelšího dosahu buňky během animace (bez slabé záře), aby se nic neořízlo. Entry o Differentiation ukáže obě Differentiated Types dvojice vedle sebe se společným měřítkem (velikosti se porovnají jako na bojišti) a s názvy. Ruční zjednodušené buňky dopadly výrazně hůř než bojiště, proto pryč. Pathogeny jejich herní tvar (stejná data tvarů jako bojiště), Abilities ikona z lišty, Resistance a Mutation ikony Damage Types, Memory vlastní jednoduchou ikonu. Apoptosis je od M5-5 animovaný rozpad Macrophage, stejný jako na bojišti (viz [immune-cells.md](immune-cells.md#rozpad-buňky-m5-5)).

## Dojmy z hraní (po M4-2)

- Texty jsou čtivé. Nový odznak láká heslo hned přečíst.
- Ruční SVG ilustrace buněk (hlavně dendritická buňka jako žlutá hvězda) vypadaly mnohem hůř než na bojišti. **Rozhodnutí:** ilustrace Immune Cells, Differentiated Types a Lymph Node kreslí stejný kód jako bojiště, v malém Pixi canvasu, včetně animace.
- Bug: bublina Slotu se ukazovala přes Strom paměti, protože Pixi sleduje pohyb myši na celém dokumentu. Opraveno: na najetí reaguje Slot, jen když je kurzor přímo nad canvasem bojiště.
