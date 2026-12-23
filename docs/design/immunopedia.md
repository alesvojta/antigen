# Immunopedia a Facts – podrobná rozhodnutí

Podrobnosti o Immunopedii (Entries, odemykání, obrazovka, zdroje) a Facts na Run End. Přehled je v [DESIGN.md](../../DESIGN.md) (sekce Vzdělávací vrstva).

## Rozhodnutí M4-2

- **19 Entries ve čtyřech sekcích** (`src/data/immunopedia.ts`):
  - **Tělo:** Lymph Node.
  - **Imunitní buňky:** Macrophage, Neutrophil, B Cell, Dendritic Cell a ke každé jedna Entry o její Differentiation. Ta popíše obě varianty dvojice (M1/M2, NETotic/Degranulating, Plasma/Memory B Cell, Conventional/Plasmacytoid) a přizná, kde se hra odchyluje.
  - **Patogeny:** Streptococcus, Influenza, Candida (se sporami), Schistosoma.
  - **Mechaniky:** Resistance a Mutation, Fever, Inflammation, Vaccination, imunologická Memory, Apoptosis.
  - Herní efekty bez vlastní Entry patří do Entry své Immune Cell: Engulf k Macrophage, oxidační vzplanutí k Neutrophil, Opsonization k B Cell, Antigen Presentation k Dendritic Cell, NETs a Degranulation k Differentiation Neutrophilu.
  - Proč ne Entry na každý pojem: 19 Entries se dá dopsat i ověřit a každý herní pojem v nich má místo. Rozšiřování přijde s novým obsahem.
- **Obsah Entry:** název, „jak to funguje“ (2–4 krátké věty), „ve hře“, „ve skutečnosti“ (přizná odchylky hry), zajímavost a aspoň jeden zdroj. Texty jsou pro hráče 12+, v samostatných souborech na jazyk (`src/i18n/immunopedia/en.ts`, `cs.ts`). Zdroje jsou v datech a nepřekládají se.
- **Zdroje:** primárně OpenStax Microbiology a OpenStax Biology 2e (volně dostupné, odkaz na konkrétní kapitolu), doplňkově přehledy CDC/WHO u patogenů. Kontrola obsahu viz [níže](#kontrola-obsahu-pomocí-ai-m5).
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

- Skutečné ilustrace (M5) a kontrola obsahu (M5).
- Kvízy (po MVP).

## Obsah a zdroje (M4-2)

19 Entries a 20 Facts v EN i CS, každá položka má aspoň jeden zdroj: 28 sekcí OpenStax Microbiology a Biology 2e, přehledy CDC a WHO, dva přehledové články v PMC (M1/M2 makrofágy, plazmacytoidní dendritické buňky) a mykologický atlas University of Adelaide (Candida). Všechny URL byly ověřené proti textu zdroje. `inGame` neuvádí čísla balancu, `inReality` přiznává odchylky hry.

## Kontrola obsahu pomocí AI (M5)

Odborník na kontrolu není. Texty proto 2026-12-22 nezávisle posoudily Claude, ChatGPT a Grok a 2026-12-23 se jejich připomínky zapracovaly do CS i EN. **Nikde (hra, README, web) neuvádíme, že texty zkontroloval odborník.** Shoda více AI není důkaz: o sporných tvrzeních rozhodoval text zdroje.

**Hlavní opravy:**

- Antigen Presentation aktivuje T-lymfocyty. B-lymfocyty poznávají celý antigen samy a pomáhají jim T-lymfocyty. Tři druhy buněk jsou jen *profesionální* antigen prezentující buňky.
- Lymfocyty se patogen neučí poznávat, vyberou a namnoží se ty, které ho poznat umějí.
- Mnoho tkáňových makrofágů pochází z embryonálního vývoje, ne z monocytů.
- Lancefieldová třídila streptokoky podle sacharidů buněčné stěny, M protein rozlišuje typy uvnitř skupiny A.
- Paměť může zabrat i na příbuzný patogen (kravské a pravé neštovice). Po infekci přežívá i část plazmatických buněk.
- Schistosoma se maskuje hostitelskými molekulami (doloženo přímo pro ni) a povrch obnovuje z kmenových buněk. Vymyšlené je jen to, že regeneraci zastaví protilátky.
- Zmírněná tvrzení: sítě NET, očkování (i mRNA a vzteklina), variolace v Číně, rezistence na penicilin, Candida, násobek protilátek při druhé odpovědi.
- Názvosloví: oxidační **vzplanutí** (dřív výbuch), blastokonidie, Clostridioides difficile.

**Kde jsme se od připomínek odchýlili:**

- Rezistence na penicilin bez konkrétního roku: recenze a zdroje uvádějí 1942, 1944 i 1945. „Většina“ místo „přes 90 %“, podíl se liší podle země a období.
- Horečka: zůstává 42 °C (OpenStax), jen už ne jako ostrá hranice. Návrh 41 °C byl bez zdroje.
- Brzlík: „asi 95 %“ podle Palmera (2003), ne 98 %.
- Delší život plazmatických buněk z opakované infekce uvádí OpenStax 18.4, přidalo se jen „obvykle“.
- pDC „opouštějí kostní dřeň už hotové“ a makrofágy „se později promění“ zůstávají, zdroje je podporují.
- Kurzíva latinských názvů se nezavádí, texty hry jsou bez formátování.

OpenStax byl u některých tvrzení sám nepřesný nebo zastaralý (původ makrofágů, Lancefieldová, 10. století v Číně, rok 1945), proto u nich přibyly přesnější zdroje. Stránku CDC k typům emm nešlo automaticky otevřít, počet přes 275 je z výsledku vyhledávání této stránky.

Podklad s celým českým obsahem je v [content-review.md](../content-review.md). Po úpravě textů ho přegenerovat (výpis z `src/i18n/immunopedia/cs.ts` a `src/data/immunopedia.ts`).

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
