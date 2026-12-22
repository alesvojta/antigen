# Antigen – design dokument

Živý dokument se všemi dohodnutými rozhodnutími. Termíny odpovídají [GLOSSARY.md](./GLOSSARY.md) a architektonická rozhodnutí jsou v [docs/adr/](./docs/adr/).

## Vize

Incremental tower defense v prohlížeči. Hráč brání Lymph Node před Pathogeny pomocí Immune Cells a postupně posiluje imunitní systém napříč Runy. Hra má plnou hloubku žánru a k tomu vzdělávací vrstvu: kdo chce, naučí se, jak skutečně funguje imunita.

- **Cíl projektu:** hotová malá hra vydaná na itch.io, zhruba 1–3 měsíce práce po večerech. Bez monetizace.
- **Publikum:** hráči 12+ (teenageři i dospělí). Texty srozumitelné i pro mladší hráče s rodičem.
- **Platforma:** primárně desktop. Layout držet tak, aby šel později přizpůsobit na výšku (bojiště nahoře, panel dole).
- **Jazyk:** angličtina jako výchozí, čeština kompletní od začátku.
- **Pracovní název:** Antigen (stejný v EN i CS). Dostupnost názvu ověřit před vydáním.

## Téma a vizuál

- Lymph Node uprostřed a Pathogeny přicházející z okrajů bojiště.
- **Stylizovaná mikroskopie:** průsvitné organické tvary, jemná paleta, pozadí jako podložní sklíčko. Vše kreslené procedurálně.
- **Reálná morfologie:** tvary podle skutečného vzhledu pod mikroskopem (koky v řetízcích, chřipka jako kulička s výběžky, Candida jako pučící ovály, Macrophage s panožkami). Typ je poznat na první pohled.
- Žádné antropomorfní buňky.

## Bojiště

- Lymph Node uprostřed má vlastní slabý útok s Neutral poškozením, takže první Run se dá hrát i bez Immune Cells.
- Kolem Lymph Node je pevný kruh až 8 Slotů. Každá Immune Cell má vlastní dosah.
- Slots mají Slot Site s pasivním bonusem a anatomickým názvem (Blood Vessel: +dosah, Lymph Duct: …). Umístění je jediné prostorové rozhodnutí.
- Pathogeny se pohybují radiálně k Lymph Node.

## Run

- Pathogeny se spawnují plynule, bez pauz. Počítadlo Wave řídí obtížnost, složení spawnu a výplatu.
- Každá desátá Wave je Boss Wave.
- Run končí Collapse (padne Lymph Node) nebo Retreat (dobrovolně). Obojí vede k Run End se stejnou Memory Payout.
- **Délka:** první Run 1–2 minuty, rané Runy 3–5 minut, později 15–25 minut.
- Pauza kdykoli. Rychlost 2× je Adaptation, 3× později.

### Ekonomika v Runu

- Jediná měna **ATP** se získává ničením Pathogenů a na konci Runu propadá.
- Utrácí se za **Run Upgrades** (statistiky Lymph Node: poškození, rychlost útoku, dosah, HP, regenerace, zisk ATP) a za **Levely** Immune Cells.
- Ceny rostou exponenciálně: `základ × růst^úroveň`, růst ~1,07–1,15.
- Hlavní napětí: vylepšit Lymph Node, nebo Immune Cell?
- **Milníky Levelů:** každý Level přidává Immune Cell poškození lineárně, pravidelné milníkové Levely ho navíc násobí. Lineární růst proti exponenciálním cenám by jinak vedl k tvrdému stropu; milník dává skokové posílení, ke kterému má hráč viditelný cíl („ještě 3 do ×2“), a odměňuje soustředit ATP do jedné Immune Cell místo rozdrobení. UI ukazuje postup k dalšímu milníku a náhled dalšího Levelu milník zvýrazní.
- **Umístění na bojišti:** klik na prázdný Slot otevře hned vedle něj malou nabídku Immune Cell Types s cenou, klik na obsazený Slot nabídne rychlé zvýšení Levelu. Panel zůstává pro podrobnosti a jako alternativní cesta.

### Differentiation

Na Levelu 5 si hráč u každé Immune Cell jednou zvolí jeden ze dvou Differentiated Types. Konkrétní typy a čísla jsou v „Rozhodnutí M2c-2“.

- Differentiation je volitelná a neblokuje. Možnost se otevře na Levelu 5 a zůstane otevřená napořád, Levely jde kupovat dál i bez volby. Volba je zdarma a hra se kvůli ní nepauzuje.
- Obě varianty jsou dostupné hned, bez Adaptation.
- Differentiated Types mají skutečná biologická jména. Kde se hra od biologie odchyluje, Entry to přizná.

## Boj

### Damage Types

| Damage Type | Charakter | Efekt |
|---|---|---|
| **Phagocytosis** | Krátký dosah, vysoké poškození jednomu cíli | Engulf pod určitým % HP |
| **Chemical** | Plošné poškození (oxidační výbuch, NETs) | Poškození v čase, zpomalení |
| **Targeted** | Dlouhý dosah | Opsonization: Opsonized Pathogen dostává víc poškození ze všech zdrojů |
| **Neutral** | Útok Lymph Node | Nepodléhá Resistance |

### Resistance a Mutation

- Resistance je jedna hodnota na Damage Type a platí pro všechny Pathogeny v Runu ([ADR 0003](./docs/adr/0003-resistance-globalni-na-damage-type.md)).
- Na začátku každé Wave proběhne Mutation: Resistance vzroste podle podílu poškození, které hráč udělil jednotlivými Damage Types.
- Je mírná a dobře viditelná (ukazatel u každého Damage Type a hláška „Patogeny zmutovaly: +8 % odolnost vůči chemickému poškození“).
- Mutation zpomaluje Antigen Presentation a Resistance snižuje Ability Vaccination.

### Abilities

Odemykají se v Memory Tree a mají cooldown. Auto-cast je pozdější Adaptation.

- **Fever:** globálně zpomalí Pathogeny.
- **Inflammation:** dočasně zvýší poškození.
- **Vaccination:** okamžitě sníží Resistance jednoho Damage Type.

## Immune Cell Types

| Immune Cell Type | Damage Type | Role | MVP |
|---|---|---|---|
| **Macrophage** | Phagocytosis | Tank a DPS na krátký dosah, Engulf | ✅ |
| **Neutrophil** | Chemical | Plošné poškození, sítě zpomalují | ✅ |
| **B Cell** | Targeted | Dlouhý dosah, Opsonization | ✅ |
| **Dendritic Cell** | – | Antigen Presentation pro sousední Slots, zpomaluje Mutation | ✅ |
| T Killer Cell | Targeted | Vysoké poškození jednomu Opsonized cíli | později |
| NK Cell | Phagocytosis | Bonus proti „skrytým“ Pathogenům | později |
| Eosinophil | Chemical | Specialista na parazity a bosse | později |

## Pathogen Types

| Pathogen Type | Archetyp | Chování | MVP |
|---|---|---|---|
| **Streptococcus** | Průměrný | Střední rychlost a HP | ✅ |
| **Influenza** | Roj | Malé, rychlé, slabé HP. Trestá Immune Cells útočící na jeden cíl | ✅ |
| **Candida** | Tank | Pomalá, hodně HP, po zničení se rozpadne na spory (vlastní Pathogen Type). Trestá pomalé Immune Cells | ✅ |
| **Boss: parazit** (tasemnice nebo Plasmodium) | Boss | Velký, regeneruje se, objevuje se v Boss Wave | ✅ |
| Nádorová buňka | – | Vzniká uvnitř kruhu Slotů | později |
| Prion | – | Imunní vůči Phagocytosis | později |
| Biofilm | – | Štít pro okolní Pathogeny | později |

### Rozhodnutí M2b (Neutrophil, B Cell, Influenza, Candida)

Všechna čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 % a každou změnu je potřeba nahlásit.

- **Neutrophil** (Chemical) stojí 30 ATP. Má 10 poškození, 1,0 útoku/s a dosah 80. Oxidační výbuch zasáhne nejbližší Pathogen a všechny Pathogeny v okruhu 35 kolem něj. Zasažené Pathogeny zpomalí o 40 % na 1,5 s. Zpomalení se nesčítá: platí nejsilnější a opakovaný zásah jen obnoví trvání. Poškození v čase a NETs přijdou až s Differentiation (M2c).
- **B Cell** (Targeted) stojí 35 ATP. Má 5 poškození, 1,25 útoku/s a dosah 170. Protilátky letí jako projektily. Míří na nejbližší Pathogen v dosahu, který ještě není Opsonized. Když žádný takový není, obnoví Opsonization tomu nejbližšímu.
- **Opsonization:** Opsonized Pathogen dostává víc poškození ze všech zdrojů včetně Lymph Node a Oxidative Burst. Bonus je +75 %. Původních +30 % se při balancování zvedlo na +75 %, protože při +30 % B Cell neobhájí svůj Slot. Trvá 4 s. Zásah, který Opsonization způsobí, ještě zesílený není. Opakovaný zásah ji nesčítá, jen obnoví trvání. Synergie s Engulf přijde až s Differentiation.
- **Protilátky** letí rychlostí 400. B Cell nemíří na Pathogen, ke kterému už letí protilátka, aby zásahy rozložila na víc cílů.
- **Levely:** Neutrophil a B Cell používají stejný vzorec Levelů a Milestones jako Macrophage. Splash, zpomalení a Opsonization s Levelem nerostou.
- **Influenza** se spawnuje ve skupinách po 5 na jednom místě okraje s malým rozptylem. Má 3 HP, rychlost 65, poloměr 6, kontaktní poškození 0,5/s a dává 1 ATP.
- **Candida** má 40 HP, rychlost 22, poloměr 16, kontaktní poškození 3/s a dává 5 ATP. Po zničení se rozpadne na 3 Candida Spores, které mají 6 HP, rychlost 50, poloměr 5, kontaktní poškození 0,5/s a dávají 1 ATP.
- **Tematické Waves:**
  - Waves 1–5 jsou jen Streptococcus.
  - Od Wave 6 se opakuje cyklus Influenza → Streptococcus → Candida. Hlavní typ tvoří 70 % spawnu, zbytek je Streptococcus.
  - Pathogen Types se zavádějí podle čísla Wave, ne podle toho, co má hráč odemčeno.
  - Váha ve spawnu: skupina Influenzy se počítá jako 2 Streptococcy a Candida jako 4.
- **Adaptations:** Neutrophil v Innate stojí 60 Memory a B Cell v Adaptive 90 Memory (původně 120, kvůli tempu sníženo). Obě vyžadují Macrophage. Odemčení Immune Cell Type nepřidává Slot.
- **Vizuál:**
  - Neutrophil má trojlaločné jádro a zrníčka. Jeho výbuch je rozpínající se kruh.
  - B Cell má velké jádro a střílí protilátky ve tvaru Y.
  - Influenza je kulička s výběžky. Candida je pučící ovál a spora malý ovál.
  - Opsonized Pathogen má na obvodu malá Y a zpomalený jemnou síťku. Oba stavy jsou poznat podle tvaru, ne jen podle barvy.
- **Otevřená otázka (M2c/M2d): slabá B Cell.** Ve sestavě se 4 Sloty a Adaptations po Runu 10 dojde Macrophage, Neutrophil, Neutrophil, B Cell průměrně do Wave 15,95. Se stejnými Adaptations dojde Macrophage, Neutrophil, Neutrophil, Macrophage do Wave 17,1, i když má Opsonization +75 %. Proti rojům vyhrává plošné poškození. Hodnota Opsonization se má ukázat proti odolným jednotlivým cílům, tedy proti bossovi (M2d) a s Differentiation (Plasma Cell, M2c). Pokud se ani tam neprosadí, zvážit změnu mechaniky, například aby Opsonized Pathogeny zpomalovala nebo aby protilátky zasahovaly víc cílů. Před úpravou počkat na dojmy z hraní.
- **Cíl balancu:** zachovat tempo podle headless testů (Run 10 dojde do Wave 16–20). Nový obsah má měnit, jak hráč hraje, ne jak daleko dojde.
- **Dojmy z hraní (po M2b):** Influenza vytváří příjemný tlak na rychlé dočištění. Značky Opsonized a Slow jsou čitelné, dokud se Pathogeny nenahrnou kolem Lymph Node. V hustém roji je obraz zmatený. Řeší se až v polishi (M5), protože se Pathogeny ještě budou měnit.

### Plán M2c

M2c se dělí na tři kroky. Po každém se hraje a commituje:

1. **M2c-1:** Resistance a Mutation.
2. **M2c-2:** Differentiation pro Macrophage, Neutrophil a B Cell.
3. **M2c-3:** Dendritic Cell s Antigen Presentation a vlastní Differentiation.

### Rozhodnutí M2c-1 (Resistance a Mutation)

Čísla jsou výchozí. Při balancování se čísla Mutation smějí posunout nejvýš o ±30 %.

- **Výpočet:** skutečné poškození = `poškození × (1 − Resistance[Damage Type])`.
  - Počítá se v hooku `damageTaken`. Resistance se uplatní před Opsonization a oba efekty se násobí.
  - Neutral Resistance nepodléhá, takže s rostoucí Resistance roste hodnota Run Upgrades Lymph Node.
  - Strop Resistance je 60 %.
- **Resistance snižuje jen poškození.** Engulf, Slow a Opsonization fungují beze změny. Engulf tím získá hodnotu proti Pathogenům s vysokou Resistance vůči Phagocytosis a Opsonization funguje bez ohledu na Resistance.
- **Mutation** proběhne na začátku každé Wave podle podílu poškození v předchozí Wave:
  - Počítá se jen skutečně ubrané HP, bez overkillu, a Engulf se počítá celým zbývajícím HP. Podíl se bere jen z poškození ne-Neutral Damage Types. Původně byl ve jmenovateli i Neutral, ale Lymph Node pak „rozředil“ podíly natolik, že Mutation téměř nenastávala (Resistance na konci Runu 10 byla 0–8 %).
  - Wave bez ne-Neutral poškození Resistance nemění (žádný nárůst ani pokles).
  - Resistance každého Damage Type vzroste o 6 procentních bodů × jeho podíl.
  - Damage Type s podílem pod třetinou naopak ztratí 2 p. b. (nejníž na 0). Střídání sestavy se tak vyplatí a Resistance neroste jen ke stropu.
- **Zapnutí:** Mutation běží až od chvíle, kdy má hráč odemčené aspoň dva Immune Cell Types s ne-Neutral Damage Type, tedy po odemčení Neutrophilu. Dřív by trestala hráče, který nemá jak reagovat. Do té doby jsou ukazatele skryté.
- **UI:**
  - V horní liště jsou tři ukazatele Resistance (kromě Neutral). Každý ukazuje ikonu Damage Type (barva i tvar), procento a šipku ▲/▼ se změnou z poslední Mutation.
  - Při nárůstu se nad bojištěm asi na 3 s zobrazí dvouřádková hláška: „Patogeny zmutovaly“ a pod ní „Rezistence: chemické poškození +4 %, fagocytóza +2 %“. Pokles ukazuje jen šipka.
  - Hláška používá obecnou komponentu pro oznámení, kterou později využije i Boss Wave a odemčení.
- **Balanc:** strategie headless bota se nemění. Tabulka `META_TABLE` navíc ukáže průměrnou Resistance na konci Runu pro každý Damage Type. Cíl zůstává Run 10 na Wave 16–20.
  - **Výsledek balancu:** výchozí čísla vyhověla. Rekordní Wave v Runech 1–10 jsou 7, 9, 10, 12, 12, 13, 14, 15, 14, 16, Run 10 je tedy na spodní hranici cíle. Na konci Runů 7–10 má Chemical Resistance kolem 30 % a Phagocytosis 0–25 %. Targeted zůstává 0, protože bot kupuje B Cell až v Runu 10.
- **Počítadlo Runů:** meta progrese počítá dokončené Runy (`runsCompleted`). Počet se ukazuje jen na obrazovce Memory Tree („Odehrané runy“), ne během Runu ani v souhrnu Run End. Save přechází na verzi 2 a migrace nastaví 0.
- **Apoptosis (změna sestavy během Runu):** při hraní se ukázalo, že na Mutation nejde reagovat. Umístěná Immune Cell zůstane ve Slotu až do konce Runu, takže hráč nemá jak se Resistance vyhnout.
  - Hráč proto může u obsazeného Slotu vyvolat Apoptosis. Immune Cell zanikne, Slot se hned uvolní a hráč dostane zpět 50 % všech ATP, které do ní vložil (umístění i Levely).
  - Nemá cooldown. Ztráta poloviny investice stačí, aby změna sestavy byla rozhodnutí, a ne rutina.
  - Kvůli nechtěným klikům vyžaduje potvrzení druhým klikem („Potvrdit: +15 ATP“). Je v nabídce Slotu na bojišti a na rozbalené kartě Immune Cell v panelu.
  - Headless bot Apoptosis nepoužívá.
  - Další způsoby reakce přijdou později: Vaccination (snižuje Resistance) a Differentiation (mění Damage Type nebo efekt).
- **Přehled poškození** (podnět z hraní, po M2c-1):
  - _Původní umístění, nahrazené plovoucími okny (viz níže):_ Ukazatele Resistance dostanou vlastní sbalitelnou sekci panelu „Rezistence a poškození“, stejnou jako ostatní sekce (`CollapsibleSection`, stav se ukládá do `collapsedPanelSections`).
    - Ve sbaleném stavu ukazuje jen ukazatele Resistance.
    - V rozbaleném stavu je pod nimi přehled poškození. V jeho hlavičce je celkové poškození a počet zničených Pathogenů.
    - Výchozí stav je sbalený. Dokud Mutation neběží, ukazatele chybí. Sekce je i tak vidět a po rozbalení ukáže přehled poškození, takže slouží i Runům bez Mutation.
  - Řádky jsou po Immune Cell Types s počtem kusů („Neutrophil ×2“) plus jeden řádek pro Lymph Node. Řádek má ikonu a barvu Damage Type, pruh podílu, hodnotu a procento. Řadí se sestupně.
  - Přepínač „Run / Minulá vlna“. „Minulá vlna“ ukazuje stejná data, ze kterých počítá Mutation, a značkou ▲ označí Damage Types s podílem nad prahem růstu Resistance. Hráč tak vidí, proč Resistance roste.
  - Počítá se skutečně ubrané HP (bez overkillu, Engulf zbývajícím HP), stejně jako u Mutation. Poškození Immune Cells zaniklých přes Apoptosis v součtu za Run zůstává.
- **Plovoucí okna** (rozhodnutí po hraní přehledu poškození):
  - Přehled poškození a legenda Pathogenů jsou plovoucí okna nad bojištěm. Hráč je může přetáhnout za titulek a sbalit na titulek.
  - Výchozí poloha: legenda vlevo nahoře, přehled poškození vlevo dole.
  - Poloha a sbalení se ukládají do savu jako UI preference. Okno se drží uvnitř bojiště, i když se změní velikost okna prohlížeče.
  - Sekce v panelu se mění na nesbalitelnou „Rezistence“, která ukazuje jen ukazatele Resistance s nápovědou. Dokud Mutation neběží, je skrytá.
  - Přepínač „Run / Minulá vlna“ je nenápadný, např. malé textové záložky místo velkých tlačítek.
  - Pořadí commitů: (1) obecná plovoucí okna, přesun přehledu poškození a nesbalitelná sekce Rezistence, (2) legenda Pathogenů v plovoucím okně.
- **Legenda Pathogenů** (po přehledu poškození, před M2c-2):
  - Je to malé okno v levém horním rohu bojiště a ukazuje Pathogen Types, které se objevují v aktuální Wave.
  - U každého typu je ikona (stejná kresba jako na bojišti) a jméno, pod nimi menším písmem krátký popis, např. „Roj: rychlá, slabá, chodí v pětici“.
  - Okno je poloprůhledné a sbalitelné, protože z okrajů bojiště přicházejí Pathogeny.
  - Typ, který se v Runu objeví poprvé, se na 8 s zvýrazní štítkem „Novinka“. Výjimkou je Wave 1, protože Streptococcus otevírá každý Run.
  - Spolu s Candidou se ukáže i Candida Spore.
  - Pathogen Types tím dostanou jména v i18n, která později využije Immunopedia.
- **Slabá B Cell** zůstává otevřená až do M2c-2 (Plasma Cell) a M2d (boss). Resistance proti Phagocytosis a Chemical ji nepřímo posílí.

### Rozhodnutí M2c-2 (Differentiation)

Čísla jsou výchozí. Při balancování se čísla Differentiated Types smějí posunout nejvýš o ±30 %.

- **Princip:** každá dvojice nabízí volbu mezi „víc poškození“ a „jiný užitek“. Varianta s jiným užitkem dává méně poškození svého Damage Type, takže je vedle Apoptosis druhým nástrojem proti Mutation. Damage Type žádná varianta nemění: biologicky by to sedělo jen u M1 Macrophage (oxidační zabíjení) a rozmazalo by to identitu Engulf.
- **Mechanika:**
  - Volba se nabídne, jakmile Immune Cell dosáhne Levelu 5 (`differentiationLevel` v datech). _Původně_ byl do volby zablokovaný nákup Levelu 6, viz „Volitelná Differentiation“ níže.
  - Differentiated Type má vlastní statistiky pro Level 1 a Levely i Milestones dál rostou stejným vzorcem. Při Differentiation se statistiky přepočítají na nový typ při stávajícím Levelu.
  - Investované ATP, Level a cena dalšího Levelu se nemění, Apoptosis vrací stejně jako dřív.
  - Poškození se v přehledu i pro Mutation zapisuje pod aktuální druh buňky: před Differentiation pod Immune Cell Type, potom pod Differentiated Type. Damage Type je u obou stejný.
- **Macrophage** (Phagocytosis):
  - **M1 Macrophage** (zabíječ): poškození 19 místo 25 (viz „Volitelná Differentiation“), rychlost útoku jako Macrophage, Engulf pod 60 % HP místo 50 % a Digestion 0,5 s místo 1 s. Opsonized Pathogen pohltí už pod 80 % HP. Tím přichází odložená synergie Opsonization s Engulf a důvod mít B Cell vedle Macrophage.
  - **M2 Macrophage** (opravuje tkáň): poloviční poškození, bez Engulf. Tissue Repair přidává Lymph Node regeneraci 0,5 HP/s na Levelu 1. Regenerace roste s Levelem stejně jako poškození (včetně Milestones) a sčítá se s Run Upgrade regenerace. Pro hráče, který potřebuje přežít tlak u Lymph Node, nebo chce ubrat podíl Phagocytosis.
  - Starší pracovní názvy „Žrout“ a „Prezentér“ se nepoužijí. Prezentace antigenu patří Dendritic Cell (M2c-3).
- **Neutrophil** (Chemical):
  - **NETotic Neutrophil** (ovládání davu): rychlost útoku 0,7 místo 1,0, jinak Oxidative Burst jako Neutrophil. Každý útok navíc rozprostře v místě zásahu NET o poloměru 40 na 4 s. Pathogeny uvnitř NET jsou zpomalené o 70 % (platí pravidlo nejsilnějšího Slow), NET sám nepoškozuje. Jeden NETotic Neutrophil má nejvýš 2 NETs, nový nahradí nejstarší. Silný proti rojům Influenzy, méně Chemical poškození.
  - **Degranulating Neutrophil** (poškození v čase): bez Slow. Každý zásah včetně splashe způsobí Degranulation: 60 % poškození zásahu za sekundu po 3 s jako Chemical. Degranulation se nesčítá: platí nejsilnější a opakovaný zásah obnoví trvání. Silný proti Candidě a později bossovi.
- **B Cell** (Targeted):
  - **Plasma Cell** (továrna na protilátky): každý útok vystřelí 3 protilátky na 3 různé Pathogeny podle stávajícího pravidla výběru cíle (nejbližší bez Opsonization a bez protilátky na cestě, potom nejbližší). Poškození jedné protilátky je 2 místo 5. Opsonization zůstává +75 % na 4 s. Řeší slabou B Cell v rojích: pokrytí Opsonization je trojnásobné a Targeted poškození skoro neroste.
  - **Memory B Cell** (vysoká afinita): poškození 12, rychlost útoku 0,6, dosah 200. Míří na Pathogen s nejvíc aktuálními HP v dosahu. Opsonization je silnější a delší, +100 % na 8 s, a díky pravidlu nejsilnějšího přebije Opsonization od Plasma Cell. Specialista na odolné cíle (Candida, boss).
- **Pravidlo Mutation zůstává beze změny.** Pozorování z M2c-1 (B Cell, která skoro nic nedělá, nasbírá Targeted Resistance) nevadí tolik, jak vypadá. Opsonization Resistance neovlivňuje, takže Resistance podpůrné B Cell ubírá jen její malé poškození. Plasma Cell navíc nechá podpůrnou roli bez růstu Targeted poškození. Pokud se to při hraní ukáže jako matoucí, zvážit pravidlo, že Damage Type pod 10 % veškerého poškození (včetně Neutral) Resistance nezvyšuje.
- **Headless bot** volí Differentiation hned na Levelu 5, i když už je volitelná. Výchozí volba je M1 Macrophage, Degranulating Neutrophil a Plasma Cell. Tabulka `META_TABLE` navíc porovná Run 10 s druhou variantou každé dvojice.
- **Balanc:** Run 10 zůstává na Wave 16–20. Žádná varianta nemá být jasně slabší. Rozdíl dosažené Wave mezi variantami jedné dvojice v Runu 10 má být nejvýš 1,5 Wave.
  - **Výsledek:** výchozí čísla vyhověla bez úprav. Rekordní Wave v Runech 1–10 jsou 7, 9, 10, 12, 12, 13, 15, 15, 15, 16. Po přechodu na volitelnou Differentiation a M1 s poškozením 19 vychází totéž.
  - V Runu 10 dojde M1 do Wave 16 a M2 do 15. Degranulating dojde do 16 a NETotic do 15.
  - Varianty B Cell headless test zatím neporovná, protože bot kupuje B Cell až po Runu 10. Porovnat je s bossem (M2d).
- **Dojmy z hraní (po M2c-2):**
  - Varianty jsou na první pohled rozeznatelné. M2 Macrophage hodně pomáhá přežít. Hráč došel do Wave 22. Bot je slabší a cíl 16–20 platí pro něj, takže to je v pořádku. M2 sledovat, zatím beze změny.
  - Waves jsou příliš krátké na to, aby hráč střídal sestavu podle aktuálního Pathogen Type. Hráč drží jednu sestavu a vylepšuje buď Immune Cells, nebo Lymph Node.
    - Rozhodnutí: to je v pořádku. Apoptosis a Differentiation jsou nástroje proti pomalé Mutation napříč mnoha Waves, ne proti jednotlivým Waves.
    - Tematické Waves odměňují pestrou sestavu, ne přestavbu. Délku Waves neměnit.
  - Volba Differentiation má moc textu a není vidět, co varianta přidává a co ubírá. Viz „Volba s ikonami“.
  - Efekt přes vlastní Immune Cell (NET) brání kliknutí na ni. To je chyba: efekty na bojišti nesmí zachytávat kliknutí.
- **Volba s ikonami:**
  - Tlačítko varianty ukazuje jméno, jednu krátkou řádku role a pod ní řadu změn. Řada ukazuje všechny rozdíly, ne jen dva.
  - Každá změna je malá ikona statistiky, nová hodnota a šipka podobná ukazatelům Resistance: zelená ▲ pro zlepšení a červená ▼ pro zhoršení. Šipka se liší tvarem, nejen barvou.
  - Nová schopnost (NET, Degranulation, Tissue Repair, víc protilátek) má zelené „+“. Ztracená schopnost (Engulf, Slow) má přeškrtnutou ikonu.
  - Podrobný popis je v nápovědě při najetí.
  - **Implementováno:**
    - Ikony: poškození = meč, rychlost útoku = », dosah = tečka se šipkou, Engulf = zářez Phagocytosis, Digestion = přesýpací hodiny, Slow = budík, Opsonization = Y, protilátky = 3 malá Y, cíl = zaměřovač, NET = síť v kruhu, Degranulation = kapky, Tissue Repair = srdce.
    - Silnější Opsonization u Memory B Cell je ▲, ne „+“, protože jde o zlepšení existující schopnosti.
    - Partneři synergie se ukazují ikonou Damage Type, Lymph Node neutrálním kosočtvercem. Partneři Opsonization jsou Macrophage a Neutrophil všech variant. Lymph Node je jen v textu, jinak by synergie byla aktivní vždy.
    - Kliknutí: všechny čistě vizuální vrstvy bojiště mají `eventMode='none'`, takže kliknutí dostanou jen Sloty.
- **Synergie** se ukazují už teď v UI, ne až v Immunopedii:
  - Seznam synergií je v datech, aby ho později využila Immunopedia.
    - M1 Macrophage ↔ Opsonization (pohltí Opsonized Pathogen pod 80 %).
    - Opsonization (B Cell, Plasma Cell, Memory B Cell) zesiluje poškození všech zdrojů včetně Lymph Node.
    - Slow a NET drží Pathogeny déle v dosahu ostatních Immune Cells, hlavně krátkého dosahu Macrophage.
    - Tissue Repair se sčítá s Run Upgrade regenerace.
  - Na tlačítku volby i na kartě Immune Cell je řádek „Synergie“ s ikonou partnera a krátkým textem.
  - Na kartě je synergie zvýrazněná, když je partner právě na bojišti, jinak je ztlumená.
- **Volitelná Differentiation** (podnět po hraní, mění původní pravidlo Q7):
  - Differentiation neblokuje nákup dalších Levelů. Možnost se otevře na Levelu 5 a zůstane otevřená napořád.
  - Čekání nic nestojí, protože se statistiky přepočítají podle aktuálního Levelu. Hráč tak rozhoduje nejen co, ale i kdy.
  - Základní Immune Cell zůstává smysluplný generalista. Například Neutrophil leží mezi oběma variantami.
  - Odpadne nucené přerušení při rychlém klikání Levelů.
  - **M1 Macrophage dostává protiváhu.** Při povinné volbě nevadilo, že je čistě lepší než základní Macrophage. Při volitelné by volba nebyla rozhodnutím.
    - Poškození klesá z 25 na 19. Návrh byl 20, ale bot s M1 při poškození 20–23 skočí v Runu 10 na Wave 18, zatímco M2 dojde do 15. Rozdíl 3 Waves je přes limit. Při 14–19 i 25 je výsledek 16 proti 15. Jde o skokový práh zabití, ne o plynulý trend, ostatní čísla M1 ho neposunou.
    - Na hranici Engulf (60 % místo 50 %) je potřeba ubrat 40 % HP místo 50 %, takže proti odolným cílům vychází M1 zhruba stejně a navíc rychleji tráví.
    - Proti Pathogenům, které základní Macrophage zabije jedním zásahem, je M1 slabší.
  - **Značka volby:**
    - Na bojišti je u Immune Cell s otevřenou volbou malá tichá ikona (kosočtverec), dokud hráč nezvolí. Je vidět, ale neruší.
    - Pulzující kroužek proběhne jen krátce ve chvíli, kdy volba vznikne, a pak zmizí.
  - **Hlavní místo volby je nabídka Slotu na bojišti.** Hráč panel vpravo skoro nepoužívá, takže informace jen v panelu snadno přehlédne. Volba v nabídce Slotu je pod tlačítkem Level up a nenahrazuje ho.
  - **Ochrana proti nechtěné volbě** (podnět z hraní):
    - Když se volba objeví, nabídka Slotu se zvětší a poskočí. Kurzor pak při rychlém klikání na Level up skončí na první variantě.
    - Nabídka se proto při změně velikosti nesmí posunout: tlačítko Level up zůstane na stejném místě obrazovky a nabídka roste jen dolů. Když se dolů nevejde, posune se až při příštím otevření.
    - Tlačítka variant navíc přijímají kliknutí až 0,6 s poté, co se objeví. Do té doby jsou ztlumená. Zpoždění platí jen ve chvíli, kdy se volba otevře v už otevřené nabídce (Level up ze 4 na 5). Při dalším otevření nabídky nebo karty je volba aktivní hned.
    - Druhé potvrzovací kliknutí nezavádíme, protože volba je zdarma a přidávalo by zbytečný krok.
  - **Náhled dosahu:** při najetí myší na variantu, která mění dosah (Memory B Cell 170 → 200), se na bojišti ukáže nový dosah jako tenký, poloprůhledný přerušovaný kruh vedle současného. Má změnu jen naznačit.
  - Ikony jsou po prvním setkání srozumitelné. Dosah a NET hráče zprvu zarazily, ale pochopil je. Zatím beze změny.
  - Hráč, který nediferencuje, novou mechaniku nepozná. Varianty jsou ale vidět při každém otevření nabídky Slotu, takže to přijímáme.
- **Implementace:** NETs zaniklé Immune Cell (Apoptosis) doběhnou do konce svého trvání. Pathogen uvnitř NET dostává Slow 70 % s trváním 0,1 s, obnovované každý krok.

### Rozhodnutí M2c-3 (Dendritic Cell a Antigen Presentation)

Čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 %.

- **Role:** Dendritic Cell je čistě podpůrná. Neútočí a nemá Damage Type, takže v přehledu poškození ani v Mutation nefiguruje a nezapíná Mutation (ta dál vyžaduje dva ne-Neutral Immune Cell Types). Stojí 40 ATP.
- **Antigen Presentation** má dvě složky:
  - **Posílení sousedů:** Immune Cells ve Slotech, jejichž střed je nejvýš 130 od Slotu Dendritic Cell, mají vyšší poškození. Na Levelu 1 je to +30 % (po balancu, viz Výsledek).
    - Dosah 130 pokryje Sloty o 45° i 90° vedle. Pořadí odemykání Slotů začíná světovými stranami (S, J, V, Z), které jsou od sebe 90°. Při dosahu jen na sousední Slot o 45° by Dendritic Cell v prvních čtyřech Slotech neměla žádného souseda. S 8 Sloty posiluje až 4 Immune Cells.
    - Bonus násobí veškeré poškození posílené Immune Cell (včetně Degranulation, která se z poškození odvozuje) a také Tissue Repair. Prahy Engulf, Slow ani Opsonization nemění. S Opsonization a Resistance se násobí.
    - Víc Dendritic Cells se nesčítá: platí nejsilnější Antigen Presentation, stejně jako u Slow. Vyplatí se jen kvůli pokrytí jiných Slotů.
    - Poškození z bonusu se zapisuje pod posílenou Immune Cell (přehled poškození i Mutation).
  - **Zpomalení Mutation:** dokud je na bojišti Dendritic Cell, každý nárůst Resistance při Mutation se zmenší o 30 %. Pokles Resistance se nemění. Víc Dendritic Cells se nesčítá (platí nejsilnější).
    - Biologické zdůvodnění pro Entry: díky prezentaci antigenu imunitní systém rychleji pozná nové varianty Pathogenu, takže mutace mu tolik neuniknou. Jde o zjednodušení a Entry to přizná.
- **Levely:** Dendritic Cell kupuje Levely stejným vzorcem cen. Poškození nemá, roste jí síla posílení sousedů: `bonus(L) = základ × (1 + 0,12 × (L − 1) + 0,6 × ⌊L / 10⌋)`. Na Levelu 10 má Dendritic Cell +80 %, na Levelu 20 +134 %. Milestones tak i u ní skokově posílí. Zpomalení Mutation a dosah s Levelem nerostou.
  - Proč ne vzorec poškození (×2 za Milestone): bonus působí na 2–4 Immune Cells, které samy rostou. Při násobení by Level Dendritic Cell rychle přerostl hodnotu Levelu bojující Immune Cell.
- **Differentiation** (Level 5, volitelná jako u ostatních). Princip „víc síly“ proti „jinému užitku“ platí i tady, základní Dendritic Cell leží mezi oběma variantami:
  - **Conventional Dendritic Cell** (cDC, prezentuje): posílení sousedů +46 % místo +30 %, ale bez zpomalení Mutation (přeškrtnutá ikona).
  - **Plasmacytoid Dendritic Cell** (pDC, Interferon): posílení sousedů jen +13 %, ale zpomalení Mutation 70 % místo 30 %. Zdůvodnění pro Entry: interferon brzdí množení patogenů, a tím i vznik mutací.
- **Synergie:** Antigen Presentation posiluje sousední Immune Cells. Ukazuje se na všech třech druzích Dendritic Cell. Partnerem jsou všechny druhy Macrophage, Neutrophil a B Cell. Aktivní je, když je partner na bojišti (stejné pravidlo jako ostatní synergie).
- **Memory Tree:** Adaptation Dendritic Cell je v Innate, vyžaduje Neutrophil a stojí 120 Memory. Nepřidává Slot.
  - Headless bot si ji koupí zhruba v Runu 11–12, tedy až po cíli balancu v Runu 10. Proto `META_TABLE` porovná Run 10 i se sestavou, ve které Dendritic Cell nahradí B Cell ve 4. Slotu (Z, posiluje Macrophage na S a Neutrophil na J), a to pro všechny tři druhy Dendritic Cell.
- **Headless bot:** od 4. Slotu střídá B Cell, Dendritic Cell, Macrophage, Neutrophil. Dendritic Cell se diferencuje na Conventional Dendritic Cell.
- **Balanc:** běžná progrese zůstává (Run 10 dojde do Wave 16–20). V porovnání Runu 10 má sestava s Dendritic Cell místo B Cell dojít nejvýš o 1 Wave méně než výchozí sestava. Rozdíl mezi cDC a pDC je nejvýš 1,5 Wave.
  - **Výsledek balancu:** posílení sousedů zvýšeno. Dendritic Cell +30 % (z 25), Conventional +46 % (ze 40), Plasmacytoid +13 % (z 10) a zpomalení Mutation u Plasmacytoid 70 % (z 60). Ostatní čísla beze změny: zpomalení 30 % u základní Dendritic Cell, dosah 130, růst 0,12 za Level a 0,6 za Milestone, cena 40 ATP.
    - Rekordní Wave v Runech 1–10 se nezměnily: 7, 9, 10, 12, 12, 13, 15, 15, 15, 16. Bot si Dendritic Cell v Runech 1–10 nekoupí.
    - Výchozí Run 10 má ve 4. Slotu Macrophage, ne B Cell, protože bot kupuje B Cell až po Runu 10 (viz M2c-2). Porovnání proto nahrazuje Macrophage.
    - Jeden seed kolísá o 2–3 Waves. Porovnání se proto počítá jako průměr Runu 10 přes seedy 10–15 se stejnými Adaptations. Hlídá to test.
      - Macrophage (výchozí): 16,7
      - Dendritic Cell: 16,5
      - Conventional: 17,0
      - Plasmacytoid: 15,7
      - Pro srovnání B Cell (Plasma Cell): 17,5
    - S původními čísly vycházela Dendritic Cell průměrně o 1 Wave pod Macrophage, tedy horší než prostě další bojující Immune Cell.
    - Plasmacytoid je v Runu 10 nejslabší, protože Resistance tam dosahuje jen kolem 30 % a zpomalení Mutation se projeví až v delších Runech. Sledovat při hraní a s bossem (M2d).
    - Testy mechaniky a zobrazení používají připnutá výchozí čísla (`src/test/pinnedAntigenPresentation.ts`), takže je balanc nerozbije.
- **Dojmy z hraní (po M2c-3):** spojnice jsou dobře rozeznatelné a nepřekvapují (ani to, že vedou jen od nejsilnější Dendritic Cell). Všechny tři druhy Dendritic Cell jdou od sebe i od Macrophage rozeznat. Hráč došel do Wave 22, celkový dojem je dobrý. Beze změny.
- **UI (sim část):** hláška Mutation při aktivním zpomalení doplní, že Mutation zpomalila Antigen Presentation. Statistiky Dendritic Cell v nabídce Slotu a na kartě ukazují bonus poškození a zpomalení Mutation, ne poškození a rychlost útoku.
- **Vizuál** (schválil uživatel, ověří se hraním):
  - Dendritic Cell má malé tělo a 5–7 dlouhých, tenkých, větvených výběžků, které se pomalu vlní. Barva je teplá jantarová, odlišná od barev Damage Types.
  - Conventional Dendritic Cell má delší a víc rozvětvené výběžky. Plasmacytoid Dendritic Cell je kulatější, má kratší výběžky a kolem ní jsou jemné tečky (interferon).
- **Zobrazení sousedství:**
  - Od Dendritic Cell vedou k posíleným Immune Cells tenké poloprůhledné spojnice, podobné nataženým výběžkům. Jsou vidět stále, ale nenápadně.
  - Když hráč Dendritic Cell vybere nebo na ni najede, ukáže se navíc kruh dosahu Antigen Presentation.
  - Při najetí na Dendritic Cell v nabídce prázdného Slotu se zvýrazní Sloty, které by posílila. Funguje to stejně jako náhled dosahu u Differentiation.
  - Vizuální vrstvy mají `eventMode='none'`.
  - **Implementováno:**
    - Spojnice vede jen od Dendritic Cell, jejíž bonus se u cíle skutečně uplatní (nejsilnější). Při shodě vede od všech stejně silných. K jiným Dendritic Cells spojnice nevede.
    - Kruh dosahu je tečkovaný, jantarový a pomalu se otáčí, takže se liší od kruhu útočného dosahu i od náhledu Differentiation. Kruh útočného dosahu Dendritic Cell nemá.
    - Náhled při umisťování zvýrazní všechny bojové Immune Cells v dosahu, i ty, které už silněji posiluje jiná Dendritic Cell.
    - Posílená Immune Cell ukazuje poškození včetně bonusu a štítek „+30 % prezentace“. Na kartě je štítek pod poškozením, v nabídce Slotu v řádku Levelu.

### Plán M2d

1. **M2d-1:** Boss Wave a boss Schistosoma.
2. **M2d-2:** Slot Sites.

Po každém kroku se hraje a commituje.

### Rozhodnutí M2d-1 (Boss Wave)

Čísla jsou výchozí. Boss je nový, jeho čísla se při balancování smějí posunout volně, ostatní čísla ne.

- **Boss je Schistosoma** (krevní motolice), ne tasemnice ani Plasmodium:
  - Tasemnice žije ve střevě a do mízní uzliny se nedostane.
  - Plasmodium je jednobuněčné a menší než Macrophage, takže nemůže být „velký“ boss.
  - Larvy Schistosomy (schistosomuly) putují krví a lymfou a jsou mnohonásobně větší než imunitní buňky. Neustále obnovují svůj povrch (tegument) a pokrývají se molekulami hostitele, aby je imunita nepoznala. To je biologická opora pro regeneraci i pro to, že ji Opsonization zastaví. Entry to vysvětlí a přizná zjednodušení.
  - V configu je to Pathogen Type `schistosoma` s příznakem bosse (GLOSSARY Pathogen Type). Další bossové (např. jiní paraziti) se dají přidat jako další Pathogen Types s příznakem.
- **Boss Wave:** Waves 10, 20, 30… Na začátku Boss Wave se na náhodném místě okraje (seeded RNG) objeví jedna Schistosoma. Běžný spawn pokračuje podle témat Waves, ale jen na 60 % obvyklé rychlosti, aby boss nepřidal tlak navíc ke stejně silnému roji.
  - Boss nezmizí s koncem Wave. Pokud ho hráč neporazí, leze dál.
- **Vlastnosti Schistosomy:**
  - Poloměr 26, HP 80 (škáluje se s Wave jako ostatní: Wave 10 ≈ 600, Wave 20 ≈ 5 550), rychlost 14 (k Lymph Node dojde zhruba za 19 s), kontaktní poškození 10/s, odměna 40 ATP.
  - **Regenerace:** obnovuje 2 % max. HP za sekundu. Hráč ji musí přestřílet.
  - **Opsonization zastaví regeneraci.** Dokud je Opsonized, neregeneruje se (protilátky ji označí a nemůže se skrýt obnovou povrchu). Tím dostává B Cell proti bossovi jasnou roli (otevřená otázka M2b) a Memory B Cell s cílením na nejvíc HP a 8s Opsonization je proti bossovi přirozeně silná.
  - **Nelze ji pohltit:** Engulf na bosse nefunguje, Macrophage ho jen zraňuje. Biologicky je parazit pro fagocytózu příliš velký, což je dobrý Fact.
  - **Zpomalení na polovinu:** Slow i NET na ni působí poloviční silou. Jinak by NETotic Neutrophil bosse zastavil úplně.
  - Degranulation a Resistance působí normálně.
- **Memory Payout:** každý poražený boss přidá 30 % toho, co se platí za jeho Wave: `⌊(base × wave^exp + Σ 0,3 × base × bossWave^exp) × Immunological Memory⌋`. Boss Wave 10 tak přidá zhruba 14 Memory, Run 10 s výplatou kolem 96 Memory dostane o 15 % víc. RunEndSummary nese seznam Waves poražených bossů a Run End je ukáže („Poražení bossové: 1“).
- **Hlášky:** obě přes obecnou komponentu `Notice`.
  - Začátek Boss Wave: „Vlna s bossem: Schistosoma“ a pod tím jeden řádek vlastností (regeneruje se, Opsonization regeneraci zastaví, nelze pohltit). Boss Wave začíná i s Mutation, proto hláška bosse pod sebou ukáže i řádek Mutation, aby se jedna nepřepsala druhou.
  - Poražený boss: „Schistosoma poražena“ s bonusem Memory.
- **Legenda Pathogenů:** v Boss Wave je boss první a má štítek „Boss“. Zvýraznění „nové“ dostane jen poprvé v Runu (Wave 10).
- **Ukazatel HP bosse** (schválil uživatel): tenký červený pruh HP nad bossem, pohybuje se s ním. Ostatní Pathogeny si nechávají svůj běžný malý zeleno-červený pruh, který se ukáže, když jsou zraněné.
  - Když regenerace běží, z konce červené části se rozlévá světlejší pruh a vedle pruhu pulzuje malé „+“.
  - Když stojí (boss je Opsonized), místo „+“ je malé Y. Stav je poznat podle tvaru, ne jen podle barvy.
- **Vizuál Schistosomy** (schválil uživatel, ověří se hraním): protáhlé průsvitné tělo ve tvaru S, zhruba 2,5× větší než Candida, pomalu se vlní. Na přední části má dvě přísavky (ústní a břišní), na povrchu jemné příčné rýhování. Barva je tlumená růžovo-béžová, odlišná od barev Damage Types. Při regeneraci povrch slabě pulzuje. Značky Opsonized a Slow jako u ostatních Pathogenů.
- **Headless bot** na bosse nijak nereaguje. Statistiky Runů ukazují i poražené bosse.
- **Balanc:**
  - Run 10 bota dál dojde do Wave 16–20 (stávající test).
  - Run 10 přes seedy 10–15 porazí bosse Wave 10 aspoň ve 4 ze 6 seedů, ale ne hned: průměrně ho zabíjí aspoň 6 s, aby byl boss znát.
  - Porovnání 4. Slotu (`fourthSlotComparison`) se rozšíří o B Cell jako Memory B Cell a ke každé variantě se přidá průměrná doba zabití bosse Wave 10. Slouží k otevřeným otázkám (slabá B Cell, Plasma Cell proti Memory B Cell). Prahy se z toho zatím nedělají, jen se čísla zapíšou sem.
  - Výpis meta progrese poběží do Runu 15, aby bylo vidět i bosse Wave 20 a chování Plasmacytoid Dendritic Cell v delších Runech.
  - **Výsledek balancu:** výchozí čísla bosse zůstala beze změny, všechny cíle s nimi projdou.
    - Rekordní Waves Runů 1–15: 7, 9, 10, 13, 13, 13, 15, 15, 16, 19, 18, 19, 20, 21, 21 (dřív 7, 9, 10, 12, 12, 13, 15, 15, 15, 16, 16, 19, 18, 19, 20). Run 10 si polepšil ze 16 na 19 díky Memory za bosse.
    - Bosse Wave 10 porazí Runy 4–15. Doba zabití klesá z 26 s (Run 4) přes 14 s (Run 10) na 10 s (Run 15). Bosse Wave 20 zatím neporazil žádný Run.
    - Run 10 přes seedy 10–15: boss poražen 6× ze 6, průměrně za 11,3 s.
    - Bot si díky Memory za bosse koupí B Cell už po Runu 9. Porovnání 4. Slotu proto počítá s Adaptations Runu 10 bez B Cell, aby výchozí variantou zůstal Macrophage.
    - Porovnání 4. Slotu (Run 10, seedy 10–15, průměrná Wave / doba zabití bosse Wave 10): Macrophage 17,0 / 12,3 s, Dendritic Cell 16,7 / 13,0 s, Conventional 17,3 / 13,0 s, Plasmacytoid 16,2 / 13,0 s, B Cell (Plasma Cell) 18,2 / 11,3 s, B Cell (Memory B Cell) 17,7 / 11,3 s.
    - **Otevřená otázka slabé B Cell je s bossem uzavřená:** B Cell ve 4. Slotu je teď nejlepší volba (o 1,2 Wave nad Macrophage) a bosse zabíjí nejrychleji. Mechaniku neměnit. Plasma Cell a Memory B Cell zabíjejí bosse Wave 10 stejně rychle, protože v té době ještě nejsou diferencované. Rozdíl se ukáže až u bosse Wave 20.
    - Plasmacytoid Dendritic Cell zůstává nejslabší i do Runu 15. Sledovat při hraní.
- **Dojmy z hraní (po M2d-1):** boss se pohybuje i vypadá dobře a je rozeznatelný od všech ostatních Pathogenů. Hráč porazil dva bosse a netrvalo to dlouho, celkově „docela dost dobrý“. Regeneraci skoro neviděl, protože ji B Cell hned zastavila (Opsonization). Hláška nahoře nevadí, i když bosse na chvíli zakryje. Úpravy podle dojmů:
  - Pruh HP běžných Pathogenů zůstává přechodem ze zelené do červené (hráč to zvážil a detail se mu líbí). Boss má svůj červený pruh.
  - Obrazovka Memory Tree ukazuje celkový počet poražených bossů (nové pole v MetaProgress a v savu).
  - Hláška porážky: „Boss Schistosoma byl poražen“ (EN „Boss Schistosoma defeated“), aby čeština nezávisela na rodu jména bosse.
  - Sledovat: pokud B Cell zastaví regeneraci vždy hned, regenerace nic neznamená. Zatím se nemění, protože bez B Cell regenerace boss prodlužuje. Ověřit, až budou hráči hrát i bez B Cell.

## Meta progrese

### Memory a Memory Tree

- **Memory Payout** při Run End se odvozuje z nejvyšší dosažené Wave v Runu a z poražených bossů.
- Memory se utrácí za **Adaptations** v Memory Tree, který má tři větve podle skutečného rozdělení imunity:
  - **Innate:** Macrophage, Neutrophil, Dendritic Cell a jejich vylepšení.
  - **Adaptive:** B Cell, později T Cells, Vaccination, zpomalení Mutation.
  - **Body:** HP a regenerace Lymph Node, zisk ATP, Slots, Fever a Inflammation.
- **Procentní Adaptations:** statistiky Lymph Node (poškození, max. HP) posilují Adaptations procentem, které se s každou úrovní násobí, a ne pevnou hodnotou. Procento se uplatní až na součet základu a Run Upgrades, takže Adaptations neztrácejí váhu ani v pozdní části Runu, kdy většinu síly tvoří Run Upgrades. Pevný bonus by se vedle rostoucích Run Upgrades brzy ztratil.
- **Tempo odemykání:** první Run je jen Lymph Node. Hned po něm jde levně odemknout Macrophage a první Slot. Další Slots (maximálně 8) mají exponenciálně rostoucí cenu.
- **Pořadí odhalování:** statistiky a Immune Cell Types → Slots → Habits.

### Offline Gain

- Hráč dostává Memory i za dobu, kdy hra neběžela. Výše je procento Memory za minutu jeho nejlepšího Runu a započítává se nejvýš 8 hodin.
- Vazba na nejlepší výkon motivuje k aktivnímu hraní a nedá se zneužít.
- Plná automatizace (auto-restart Runů, auto-buy) je pozdější Adaptation.

### Habits (po MVP)

Pasivní modifikátory podle skutečných faktorů ovlivňujících imunitu (Spánek, Strava, Pohyb, Otužování, Hygiena…). Před Runem si hráč vybírá omezený počet. Přináší build crafting a praktické učení.

### Evolution (po MVP)

Druhá prestižní vrstva: vynuluje Memory a Adaptations výměnou za DNA a permanentní bonusy nebo nové mechaniky. Datový model s ní počítá od začátku.

## Vzdělávací vrstva

- **Immunopedia:** Entry se odemkne při prvním setkání s Immune Cell Type, Pathogen Type nebo mechanikou. Obsahuje ilustraci, 2–4 věty „jak to funguje“, porovnání „ve hře / ve skutečnosti“, zajímavost a zdroj. Sbírání Entries je samo o sobě motivace.
- **Fact** na obrazovce Run End.
- Kvízy zatím ne. Volitelný kvíz za bonus Memory lze zvážit po MVP.
- Mechaniky se odvozují z reality, kde to jde (Differentiation, Opsonization, Antigen Presentation, Mutation, Fever, Inflammation, Vaccination, imunologická Memory). Kde se hra od reality odchyluje, Entry to otevřeně přizná.
- **Odborná správnost:** každá Entry má v datech zdroj (OpenStax Biology/Microbiology, učebnice). Před vydáním obsah zkontroluje odborník (učitel biologie, lékař, student medicíny).

## UX

- **Onboarding:** žádný tutoriál. UI se odhaluje postupně (panel se objeví, až je poprvé relevantní), doplněné jednořádkovými tipy.
- **Přístupnost:** Damage Types se rozlišují barvou i tvarem a ikonou. Paleta je ověřená na deuteranopii, UI má minimální velikost písma.
- **Čísla:** suffixy K/M/B/T, potom vědecký zápis, s přepínačem v nastavení. Lokalizuje se jen desetinný oddělovač.
- **Zvuk (konec MVP):** procedurální SFX (jsfxr apod.) a ambientní „mikroskopický“ loop. Globální limiter souběžných zvuků je nutnost.

## Technika

- **Stack:** TypeScript, Vite, PixiJS (bojiště, WebGL kvůli stovkám až tisícům entit), Preact (UI panely v HTML/CSS).
- **Architektura:** deterministická simulace s pevným krokem, oddělená od vykreslování ([ADR 0001](./docs/adr/0001-deterministicka-simulace-oddelena-od-vykreslovani.md)).
- **Čísla:** běžné JS `number` ([ADR 0002](./docs/adr/0002-bezne-js-number-misto-knihovny-pro-velka-cisla.md)).
- **Balancování:** všechna čísla v datových konfiguracích, žádná natvrdo v kódu. Headless simulace odehraje Run s jednoduchou strategií a vypíše, na které Wave skončil a kolik Memory vydělal.
- **i18n:** vlastní typovaný slovník. EN je zdroj pravdy a build selže, pokud CS nemá všechny klíče. Plurály přes `Intl.PluralRules`, čísla přes `Intl.NumberFormat`. Jazyk se bere z prohlížeče a jde přepnout v nastavení. Texty Immunopedie jsou v samostatných souborech na jazyk.
- **Save:** localStorage s číslem verze a řetězem migrací od první verze. Export a import jako base64 string.
- **Distribuce:** HTML5 zip na itch.io, průběžné buildy na GitHub Pages pro playtestery.

## Rozsah MVP

**V MVP:** Lymph Node, 4 Immune Cell Types s Differentiation, 3 Pathogen Types a boss, Resistance a Mutation, 3 Abilities (bez auto-castu), Memory Tree s odemykáním Immune Cell Types a Slots, Offline Gain, save, export a migrace, postupné odhalování UI, Immunopedia a Facts, EN + CS.

**Po MVP:** Habits (první na řadě), Evolution a DNA, auto-cast a automatizace, další Immune Cell Types a Pathogen Types, zvuk (pokud se nevejde do MVP), kvízy.

## Milníky

1. **M1 – Prototyp smyčky:** Lymph Node střílí, Streptococcus leze, Run Upgrades za ATP, Collapse a nový Run. Ověřit, že je to „na dotek“ zábavné. i18n a datové konfigurace už od začátku.
2. **M2 – Immune Cells a Resistance:** Slots, 4 Immune Cell Types, Differentiation, 3 Pathogen Types a boss, Resistance a Mutation.
3. **M3 – Meta:** Memory Tree, odemykání, Offline Gain, save a migrace, headless simulace pro balancování.
4. **M4 – Obsah a učení:** Immunopedia, Facts, kompletní čeština, postupné odhalování UI, Abilities.
5. **M5 – Polish a vydání:** vizuální efekty, zvuk, přístupnost, playtest, kontrola faktů odborníkem, vydání na itch.io.
