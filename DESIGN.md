# Antigen – design dokument

Živý dokument se všemi dohodnutými rozhodnutími. Termíny odpovídají [GLOSSARY.md](./GLOSSARY.md) a architektonická rozhodnutí jsou v [docs/adr/](./docs/adr/). Podrobná rozhodnutí jednotlivých systémů jsou v [docs/design/](docs/design/), tady je jen přehled a shrnutí toho, co dnes platí.

## Rozcestník

| Systém | Podrobnosti |
|---|---|
| Neutrophil, B Cell, Opsonization, Levely, Adaptations, Apoptosis, slabá B Cell | [immune-cells.md](docs/design/immune-cells.md) |
| Influenza, Candida, tematické Waves, legenda Pathogenů | [pathogens.md](docs/design/pathogens.md) |
| Resistance a Mutation, přehled poškození, plovoucí okna | [resistance-mutation.md](docs/design/resistance-mutation.md) |
| Differentiation (Macrophage, Neutrophil, B Cell), synergie | [differentiation.md](docs/design/differentiation.md) |
| Dendritic Cell a Antigen Presentation | [dendritic-cell.md](docs/design/dendritic-cell.md) |
| Boss Wave a Schistosoma | [boss-wave.md](docs/design/boss-wave.md) |
| Slot Sites | [slot-sites.md](docs/design/slot-sites.md) |
| Zvuk (tenký řez): signály, limiter, ovládání | [audio.md](docs/design/audio.md) |
| Offline Gain, export a import uložené hry | [offline-gain.md](docs/design/offline-gain.md) |
| Abilities: Fever, Inflammation, Vaccination, lišta Abilities | [abilities.md](docs/design/abilities.md) |
| Immunopedia, Entries, Facts, zdroje | [immunopedia.md](docs/design/immunopedia.md) |
| Postupné odhalování UI, Reveal Wave, Nudges | [progressive-reveal.md](docs/design/progressive-reveal.md) |
| Pozdní hra: sonda, strop kolem Wave 33, připravené páky balancu | [late-game.md](docs/design/late-game.md) |
| Přístupnost a nastavení: písmo 12 px, zápis čísel, klávesnice, nápovědy bez myši | [accessibility.md](docs/design/accessibility.md) |
| Spuštění a obnova bojiště: opakovaný start, ztráta WebGL, jeden soubor buildu | [battlefield-start.md](docs/design/battlefield-start.md) |

## Vize

Incremental tower defense v prohlížeči. Hráč brání Lymph Node před Pathogeny pomocí Immune Cells a postupně posiluje imunitní systém napříč Runy. Hra má plnou hloubku žánru a k tomu vzdělávací vrstvu: kdo chce, naučí se, jak skutečně funguje imunita.

- **Cíl projektu:** hotová malá hra, zhruba 1–3 měsíce práce po večerech. Bez monetizace, zveřejněná jako open source na GitHubu (rozhodnutí 2026-12-22). Licence MIT pro celé repo včetně textů Imunopedie. Historie commitů se zveřejní, jak je. README otevřeně uvádí, že projekt je celý vibe coded (veškerý kód napsala AI).
- **Publikum:** hráči 12+ (teenageři i dospělí). Texty srozumitelné i pro mladší hráče s rodičem.
- **Platforma:** primárně desktop. Layout držet tak, aby šel později přizpůsobit na výšku (bojiště nahoře, panel dole).
- **Jazyk:** angličtina jako výchozí, čeština kompletní od začátku.
- **Pracovní název:** Antigen (stejný v EN i CS). Název ověřen 2026-12-22: na itch.io jsou dvě malé hry „Antigen“/„AntiGen“ (jedna také o infekci), na Steamu žádná. Pro bezplatnou open-source hru to nevadí, název zůstává.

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

### Slot Sites

- Tři Slot Sites s obecným pasivním bonusem pro bojující Immune Cell: Blood Vessel (dosah), Lymph Duct (rychlost útoku), Lymphoid Follicle (poškození, u Dendritic Cell síla Antigen Presentation).
- Rozložení je náhodné pro každý Run a už první Sloty nabízejí každou Slot Site, takže umístění zůstává rozhodnutím.
- Bonus pomáhá lokálně, ale není povinný: nový obsah má měnit, jak hráč hraje, ne jak daleko dojde.

Podrobnosti: [docs/design/slot-sites.md](docs/design/slot-sites.md).

## Run

- Pathogeny se spawnují plynule, bez pauz. Počítadlo Wave řídí obtížnost, složení spawnu a výplatu.
- Každá desátá Wave je Boss Wave.
- Run končí Collapse (padne Lymph Node) nebo Contraction (dobrovolně). Obojí vede k Run End se stejnou Memory Payout.
- **Délka:** první Run 1–2 minuty, rané Runy 3–5 minut, později 15–25 minut.
- Pauza kdykoli. Rychlost 2× je Adaptation, 3× později.

### Boss Wave

- Bossem je Schistosoma. Objeví se na začátku každé Boss Wave, běžný spawn mezitím zpomalí a boss koncem Wave nezmizí.
- Regeneruje se a Opsonization regeneraci zastaví. Nedá se pohltit a Slow na něj působí poloviční silou.
- Poražený boss přidá Memory. Run End i Memory Tree ukazují poražené bosse.
- Boss má vlastní červený pruh HP s ikonou stavu regenerace.
- Každý další boss má navíc 1,8× HP a v kontaktu bere 4 % max. HP uzliny za sekundu, takže je hrozbou i v pozdní hře.

Podrobnosti: [docs/design/boss-wave.md](docs/design/boss-wave.md).

### Ekonomika v Runu

- Jediná měna **ATP** se získává ničením Pathogenů a na konci Runu propadá.
- Utrácí se za **Run Upgrades** (statistiky Lymph Node: poškození, rychlost útoku, dosah, HP, regenerace, zisk ATP) a za **Levely** Immune Cells.
- Ceny rostou exponenciálně: `základ × růst^úroveň`, růst ~1,07–1,15.
- Hlavní napětí: vylepšit Lymph Node, nebo Immune Cell?
- **Milníky Levelů:** každý Level přidává Immune Cell poškození lineárně, pravidelné milníkové Levely ho navíc násobí. Lineární růst proti exponenciálním cenám by jinak vedl k tvrdému stropu; milník dává skokové posílení, ke kterému má hráč viditelný cíl („ještě 3 do ×2“), a odměňuje soustředit ATP do jedné Immune Cell místo rozdrobení. UI ukazuje postup k dalšímu milníku a náhled dalšího Levelu milník zvýrazní.
- **Umístění na bojišti:** klik na prázdný Slot otevře hned vedle něj malou nabídku Immune Cell Types s cenou, klik na obsazený Slot nabídne rychlé zvýšení Levelu. Od M5-1 je nabídka Slotu jediná cesta k nákupům, panel ukazuje jen přehled Immune Cells.

### Differentiation

Na Levelu 5 si hráč u každé Immune Cell jednou zvolí jeden ze dvou Differentiated Types. Konkrétní typy a čísla jsou v [docs/design/differentiation.md](docs/design/differentiation.md), Differentiation Dendritic Cell v [docs/design/dendritic-cell.md](docs/design/dendritic-cell.md).

- Differentiation je volitelná a neblokuje. Možnost se otevře na Levelu 5 a zůstane otevřená napořád, Levely jde kupovat dál i bez volby. Volba je zdarma a hra se kvůli ní nepauzuje.
- Obě varianty jsou dostupné hned, bez Adaptation.
- Differentiated Types mají skutečná biologická jména. Kde se hra od biologie odchyluje, Entry to přizná.
- **Dvojice:** M1 Macrophage / M2 Macrophage, NETotic Neutrophil / Degranulating Neutrophil, Plasma Cell / Memory B Cell, Conventional / Plasmacytoid Dendritic Cell. Každá dvojice staví „víc poškození“ proti „jinému užitku“ a Damage Type se nemění.
- Volba se ukazuje hlavně v nabídce Slotu, s ikonami změn a řádkem synergií.

## Boj

### Damage Types

| Damage Type | Charakter | Efekt |
|---|---|---|
| **Phagocytosis** | Krátký dosah, vysoké poškození jednomu cíli | Engulf pod určitým % HP |
| **Chemical** | Plošné poškození (oxidační vzplanutí, NETs) | Poškození v čase, zpomalení |
| **Targeted** | Dlouhý dosah | Opsonization: Opsonized Pathogen dostává víc poškození ze všech zdrojů |
| **Neutral** | Útok Lymph Node | Nepodléhá Resistance |

### Resistance a Mutation

- Resistance je jedna hodnota na Damage Type a platí pro všechny Pathogeny v Runu ([ADR 0003](./docs/adr/0003-resistance-globalni-na-damage-type.md)).
- Na začátku každé Wave proběhne Mutation: Resistance vzroste podle podílu poškození, které hráč udělil jednotlivými Damage Types.
- Je mírná a dobře viditelná (ukazatel u každého Damage Type a hláška „Patogeny zmutovaly: +8 % odolnost vůči chemickému poškození“).
- Mutation zpomaluje Antigen Presentation a Resistance snižuje Ability Vaccination.
- Mutation se zapne až po odemčení dvou Immune Cell Types s ne-Neutral Damage Type. Počítá se ze skutečně ubraného HP, Damage Type s malým podílem Resistance ztrácí a Resistance má strop.
- Resistance snižuje jen poškození. Engulf, Slow a Opsonization fungují beze změny.
- Hráč na Mutation reaguje Apoptosis, Differentiation a Dendritic Cell. Přehled poškození v plovoucím okně ukazuje, proč Resistance roste.

Podrobnosti: [docs/design/resistance-mutation.md](docs/design/resistance-mutation.md).

### Abilities

Odemykají se v Memory Tree a mají cooldown. Auto-cast je pozdější Adaptation.

- **Fever:** globálně zpomalí Pathogeny.
- **Inflammation:** dočasně zvýší poškození.
- **Vaccination:** okamžitě sníží Resistance jednoho Damage Type.
- (M4-1) Fever: −40 % rychlost Pathogenů na 8 s, nabíjení 60 s. Inflammation: +50 % poškození na 12 s, nabíjení 75 s. Vaccination: −15 procentních bodů nejvyšší Resistance, nabíjení 100 s. Odemčení 40 / 60 / 100 Memory, Vaccination vyžaduje Neutrophil. Ovládá se lištou dole na bojišti a klávesami 1–3, nabíjení běží v herním čase. Viz [abilities.md](docs/design/abilities.md).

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

### Co dnes platí

- **Neutrophil:** oxidační vzplanutí zasáhne cíl i okolí a zpomalí. **B Cell:** protilátky na dlouhý dosah, Opsonization zesiluje poškození ze všech zdrojů a B Cell rozkládá zásahy na víc cílů.
- Bojující Immune Cells sdílejí vzorec Levelů a Milestones. Splash, Slow a Opsonization s Levelem nerostou.
- **Apoptosis:** obsazený Slot jde uvolnit za vrácení poloviny vložených ATP, s potvrzením druhým klikem.
- **Dendritic Cell** neútočí: posiluje poškození Immune Cells v okolních Slotech a zpomaluje Mutation. Víc Dendritic Cells se nesčítá a bonus roste s Levelem.
- Otevřená otázka slabé B Cell je s bossem uzavřená.

Podrobnosti: [docs/design/immune-cells.md](docs/design/immune-cells.md), [docs/design/dendritic-cell.md](docs/design/dendritic-cell.md).

## Pathogen Types

| Pathogen Type | Archetyp | Chování | MVP |
|---|---|---|---|
| **Streptococcus** | Průměrný | Střední rychlost a HP | ✅ |
| **Influenza** | Roj | Malé, rychlé, slabé HP. Trestá Immune Cells útočící na jeden cíl | ✅ |
| **Candida** | Tank | Pomalá, hodně HP, po zničení se rozpadne na spory (vlastní Pathogen Type). Trestá pomalé Immune Cells | ✅ |
| **Boss: Schistosoma** (parazit) | Boss | Velký, regeneruje se, objevuje se v Boss Wave | ✅ |
| Nádorová buňka | – | Vzniká uvnitř kruhu Slotů | později |
| Prion | – | Imunní vůči Phagocytosis | později |
| Biofilm | – | Štít pro okolní Pathogeny | později |

### Co dnes platí

- **Influenza** chodí ve skupinách, **Candida** se po zničení rozpadne na Candida Spores.
- **Tematické Waves:** první Waves jsou jen Streptococcus, potom se střídá cyklus Influenza → Streptococcus → Candida. Pathogen Types se zavádějí podle čísla Wave.
- Legenda Pathogenů v plovoucím okně ukazuje typy aktuální Wave a zvýrazní nové.
- Bossem je Schistosoma, viz Boss Wave výše.
- **Výkon roje:** těla a značky Pathogenů jsou sprity předpečených sdílených tvarů ve vlastních render groups, takže bojiště drží 60 fps i s 2000 Pathogeny (viz pathogens.md, Vykreslování roje).

Podrobnosti: [docs/design/pathogens.md](docs/design/pathogens.md), [docs/design/boss-wave.md](docs/design/boss-wave.md).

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
- (M4-3) **Okamžitý přepočet:** za Memory Tree čeká příští Run, čerstvý a pozastavený. Každá koupená Adaptation ho postaví znovu (se stejným seedem), takže panel i bojiště ukážou nové hodnoty (HP Lymph Node, Slots…) hned po koupi. Hráč to bez toho bral jako bug. New Run ho jen spustí.
- (M2c-1) **Počítadlo Runů:** meta progrese počítá dokončené Runy (`runsCompleted`). Počet se ukazuje jen na obrazovce Memory Tree („Odehrané runy“), ne během Runu ani v souhrnu Run End. Uložená hra přechází na verzi 2 a migrace nastaví 0.

### Offline Gain

- Hráč dostává Memory i za dobu, kdy hra neběžela. Výše je procento Memory za minutu jeho nejlepšího Runu a započítává se nejvýš 8 hodin.
- Vazba na nejlepší výkon motivuje k aktivnímu hraní a nedá se zneužít.
- Plná automatizace (auto-restart Runů, auto-buy) je pozdější Adaptation.
- (M3) Zisk je 5 % tempa nejlepšího Runu (Memory za minutu, každá dosažená Wave počítaná celá, aby se nevyplatil rychlý Contraction) za každou minutu pryč, nejvýš 8 h, pod 1 min nic. Čas drží uložená hra (`lastSeenAt`), simulace dostává dobu nepřítomnosti v parametru. Po návratu karta „Vítej zpět“. Uložená hra verze 4. Viz [offline-gain.md](docs/design/offline-gain.md).

### Habits (po MVP)

Pasivní modifikátory podle skutečných faktorů ovlivňujících imunitu (Spánek, Strava, Pohyb, Otužování, Hygiena…). Před Runem si hráč vybírá omezený počet. Přináší build crafting a praktické učení.

### Evolution (po MVP)

Druhá prestižní vrstva: vynuluje Memory a Adaptations výměnou za DNA a permanentní bonusy nebo nové mechaniky. Datový model s ní počítá od začátku.

## Vzdělávací vrstva

- **Immunopedia:** Entry se odemkne při prvním setkání s Immune Cell Type, Pathogen Type nebo mechanikou. Obsahuje ilustraci, 2–4 věty „jak to funguje“, porovnání „ve hře / ve skutečnosti“, zajímavost a zdroj. Sbírání Entries je samo o sobě motivace.
- **Fact** na obrazovce Run End.
- (M4-2) 19 Entries ve čtyřech sekcích (Tělo, Imunitní buňky, Patogeny, Mechaniky), odemykané při prvním setkání a uložené v uložené hře (verze 5). Tlačítko na bojišti a v Memory Tree, otevřená Imunopedie pozastaví hru. Na Run End jeden Fact v pevném pořadí. Viz [immunopedia.md](docs/design/immunopedia.md).
- Kvízy zatím ne. Volitelný kvíz za bonus Memory lze zvážit po MVP.
- Mechaniky se odvozují z reality, kde to jde (Differentiation, Opsonization, Antigen Presentation, Mutation, Fever, Inflammation, Vaccination, imunologická Memory). Kde se hra od reality odchyluje, Entry to otevřeně přizná.
- **Odborná správnost:** každá Entry má v datech zdroj (OpenStax Biology/Microbiology, učebnice). Lidský odborník není k dispozici: obsah v prosinci 2026 zkontrolovaly tři AI (Claude, ChatGPT, Grok) a sporná tvrzení se ověřila ve zdrojích. Nikde neuvádíme, že texty kontroloval odborník. Viz [immunopedia.md](docs/design/immunopedia.md#kontrola-obsahu-pomocí-ai-m5).

## UX

- **Onboarding:** žádný tutoriál. UI se odhaluje postupně (panel se objeví, až je poprvé relevantní), doplněné jednořádkovými tipy.
  - (M4-3) Adaptations se v Memory Tree odhalují podle Best Wave (Reveal Wave v datech), Contraction až po prvním Run End, okno Poškození až s Mutation. Čtyři Nudges dole na bojišti (Run Upgrades, umístění, Level, Ability), každá jen jednou. Viz [progressive-reveal.md](docs/design/progressive-reveal.md).
- **Přístupnost:** Damage Types se rozlišují barvou i tvarem a ikonou. Paleta je ověřená na deuteranopii, UI má minimální velikost písma.
- **Čísla:** suffixy K/M/B/T, potom vědecký zápis, s přepínačem v nastavení. Lokalizuje se jen desetinný oddělovač.
  - (M5-2) Písmo v UI nejméně 12 px, přepínač zápisu čísel „1,2K“ / „1,2e3“ v hlavičce panelu (uložený), nedostupný typ ve Slotu dosažitelný klávesnicí, nápovědy (komponenta `Hint`) i na dotyk a fokus. Viz [accessibility.md](docs/design/accessibility.md).
  - (po M5-3, z hraní) Nastavení (zvuk, jazyk, zápis čísel) je v hlavičce panelu schované za ikonou ozubeného kola na konci řádku s názvem. Od 2026-12-23 otevírá vlastní okno nad bojištěm, ve kterém jde i skrýt přehled patogenů a poškození. Větve Memory Tree jsou záložky se značkou počtu koupitelných Adaptations, aby se nemuselo scrollovat. Retreat je přejmenovaný na **Contraction (Útlum)**. Viz [accessibility.md](docs/design/accessibility.md).
- **Zvuk (konec MVP):** procedurální SFX a ambientní „mikroskopický“ loop. Globální limiter souběžných zvuků je nutnost.
  - **Tenký řez (před M5):** 10 signálů s největší zpětnou vazbou (zničení Pathogenu, umístění, Level a milník, Differentiation, Apoptosis, Mutation, Boss Wave, poražený boss, Collapse jako flatline) a srdeční tep Lymph Node, který s klesajícím HP zrychluje. Vlastní syntéza ve Web Audio (organické, mokré a čvachtavé zvuky, alien ve smyslu biologického hororu), zvuková vrstva čte diff stavu Runu jako render, limiter na reálném čase. Ztlumení a hlasitost v uložené hře. Viz [audio.md](docs/design/audio.md).

## Technika

- **Stack:** TypeScript, Vite, PixiJS (bojiště, WebGL kvůli stovkám až tisícům entit), Preact (UI panely v HTML/CSS).
- **Architektura:** deterministická simulace s pevným krokem, oddělená od vykreslování ([ADR 0001](./docs/adr/0001-deterministicka-simulace-oddelena-od-vykreslovani.md)).
- **Čísla:** běžné JS `number` ([ADR 0002](./docs/adr/0002-bezne-js-number-misto-knihovny-pro-velka-cisla.md)).
- **Balancování:** všechna čísla v datových konfiguracích, žádná natvrdo v kódu. Headless simulace odehraje Run s jednoduchou strategií a vypíše, na které Wave skončil a kolik Memory vydělal.
- **i18n:** vlastní typovaný slovník. EN je zdroj pravdy a build selže, pokud CS nemá všechny klíče. Plurály přes `Intl.PluralRules`, čísla přes `Intl.NumberFormat`. Jazyk se bere z prohlížeče a jde přepnout v nastavení. Texty Immunopedie jsou v samostatných souborech na jazyk.
- **Uložená hra (Save):** localStorage s číslem verze a řetězem migrací od první verze. Export a import jako base64 string v sekci „Záloha“ na obrazovce Memory Tree, import prochází stejnými migracemi a validací jako načtení ([offline-gain.md](docs/design/offline-gain.md)).
- **Distribuce:** veřejný repozitář na GitHubu, hra se hraje z GitHub Pages. Workflow `.github/workflows/pages.yml` při každém pushi do `main` spustí testy, build a nasazení. Tentýž odkaz dostanou playtesteři.

### Zásady balancu

Platí pro všechny systémy (stanoveno v M2b). Soubory v [docs/design/](docs/design/) uvádějí, kde se od nich odchylují (např. volná čísla bosse).

- Všechna čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 % a každou změnu je potřeba nahlásit.
- **Cíl balancu:** zachovat tempo podle headless testů (Run 10 dojde do Wave 16–20). Nový obsah má měnit, jak hráč hraje, ne jak daleko dojde.

## Rozsah MVP

**V MVP:** Lymph Node, 4 Immune Cell Types s Differentiation, 3 Pathogen Types a boss, Resistance a Mutation, 3 Abilities (bez auto-castu), Memory Tree s odemykáním Immune Cell Types a Slots, Offline Gain, uložená hra s exportem a migracemi, postupné odhalování UI, Immunopedia a Facts, EN + CS.

**Po MVP:** Habits (první na řadě), Evolution a DNA, auto-cast a automatizace, další Immune Cell Types a Pathogen Types, zvuk (pokud se nevejde do MVP), kvízy.

## Milníky

1. **M1 – Prototyp smyčky:** Lymph Node střílí, Streptococcus leze, Run Upgrades za ATP, Collapse a nový Run. Ověřit, že je to „na dotek“ zábavné. i18n a datové konfigurace už od začátku.
2. **M2 – Immune Cells a Resistance:** Slots, 4 Immune Cell Types, Differentiation, 3 Pathogen Types a boss, Resistance a Mutation.
3. **M3 – Meta:** Memory Tree, odemykání, Offline Gain, uložená hra a migrace, headless simulace pro balancování.
4. **M4 – Obsah a učení:** Immunopedia, Facts, kompletní čeština, postupné odhalování UI, Abilities.
5. **M5 – Polish a vydání:** vizuální efekty, zvuk, přístupnost, playtest, kontrola faktů (AI a zdroje), vydání jako open source na GitHubu.

### Stav M2

M2 se dělí na kroky. Po každém se hraje a commituje.

- **Hotovo:** M2b (Neutrophil, B Cell, Influenza, Candida), M2c-1 (Resistance a Mutation), M2c-2 (Differentiation pro Macrophage, Neutrophil a B Cell), M2c-3 (Dendritic Cell s Antigen Presentation a vlastní Differentiation), M2d-1 (Boss Wave a boss Schistosoma), M2d-2 (Slot Sites).

### Stav M3

Hotovo: Memory Tree, odemykání, uložená hra a migrace, headless simulace, Offline Gain, export a import uložené hry. Navíc tenký řez zvuku. Na řadě je M4.

### Stav M4

Hotovo: M4-1 Abilities (hráče posunuly z Rekordní Wave 22 na 31, čísla zůstávají, viz [abilities.md](docs/design/abilities.md#dojmy-z-hraní-po-m4-1)). Hotovo: M4-2 Immunopedia a Facts (19 Entries, 20 Facts, ilustrace kreslené kódem bojiště). Hotovo: M4-3 postupné odhalování UI a Nudges, viz [progressive-reveal.md](docs/design/progressive-reveal.md) (dojmy: odhalování sedí, Nudges neruší, doladí se při playtestu). Hotovo: kontrola češtiny (všechny texty přes `t()`, terminologie podle GLOSSARY, adaptace Lymph Vessel česky „Mízní řečiště“, aby se nepletla s lokalitou Mízní céva). Dojmy z hraní v CS (2026-12-22): hráč hrál celou dobu česky, texty jsou v pořádku. **M4 je hotové**, na řadě je M5.

### Stav M5

M5 se dělí na kroky (pořadí rozhodnuto 2026-12-22). Playtest s dalšími hráči začíná co nejdřív, protože na jejich dojmy se čeká.

- **Kontrola obsahu Imunopedie** (hotovo 2026-12-23)**:** tři nezávislé AI recenze a ověření sporných tvrzení ve zdrojích, viz [immunopedia.md](docs/design/immunopedia.md#kontrola-obsahu-pomocí-ai-m5). Podklad: [content-review.md](docs/content-review.md).
- **M5-1 Bojiště pro nové hráče** (hotovo, viz [progressive-reveal.md](docs/design/progressive-reveal.md) a [pathogens.md](docs/design/pathogens.md))**:** Wave a ATP přímo na bojišti (pravý panel hráči přehlížejí), lišta Abilities se na úzkém displeji nepřekrývá s oknem Poškození, čitelné značky Opsonized a Slow v hustém roji.
- **M5-2 Přístupnost a nastavení** (hotovo, viz [accessibility.md](docs/design/accessibility.md))**:** minimální velikost písma 12 px, paleta ověřená simulací deuteranopie, přepínač zápisu čísel (suffixy / vědecký zápis, formátovač ho už umí, v nastavení chybí), klávesnice do vypnutého tlačítka typu ve Slotu, nápovědy dostupné i bez najetí myší, drobnosti ze sekce UI v [known-issues.md](docs/known-issues.md).
- **M5-3 Playtest build** (repozitář a Pages venku 2026-12-22, ikona: Lymph Node se zeleným kroužkem HP kreslená kódem hry, `public/`)**:** ikona a favicon, ověření názvu, příprava repozitáře ke zveřejnění (licence, README, kontrola historie), nasazení na GitHub Pages, sonda pozdních Runů (riziko z M4-1: aktivní hráč s Abilities to má moc snadné). Pak hrají další hráči, dál se pracuje souběžně.
- **Sonda pozdní hry (M5-3):** Abilities hru nezlehčují, skok na Wave ~31 dělá milník Levelu 30, strop kolem Wave 33. Čísla se před playtestem nemění, páky jsou připravené. Viz [late-game.md](docs/design/late-game.md).
- **M5-4 Zvuk** (hotovo 2026-12-23)**:** signály Abilities, ambientní loop, doladění mixu ([audio.md](docs/design/audio.md)). Začíná se loopem: „tělo zevnitř“ (hluboké hučení, dýchání tkáně), jemně reaguje na Boss Wave a hustotu Pathogenů, hraje hluboko v pozadí. Nad ním řídká generativní melodie v H aiolské (v Boss Wave frygické), hučení je její prima a kvinta. Loop hotový (mix doladil uživatel). Abilities mají signály seslání (Fever, Inflammation, Vaccination), konec účinku zvuk nemá (je vidět). Mix: skupiny podle hierarchie (`AUDIO_MIX`), tep sílí z úrovně roje na úroveň velkých akcí, roj s hustotou řídne, kritické signály a seslání ztiší loop, limiter na masteru.
- **M5-5 Vizuál a efekty:** ilustrace Apoptosis jako rozpadající se buňka, výkon při 500–1000 Pathogenech, drobnosti ze sekce Vizuál v known-issues, efekty podle dojmů z playtestu. Ilustrace Imunopedie zůstávají kreslené kódem bojiště (rozhodnutí M4-2), samostatné „skutečné ilustrace“ se nedělají. Hotovo: prasknutí zničeného Pathogenu (kapky v barvě typu, v roji řídne), doplňuje zvuk zničení, viz [pathogens.md](docs/design/pathogens.md#prasknutí-při-zničení-m5-5). Hotovo: Apoptosis jako rozpad buňky na bojišti i v Imunopedii, čárkovaný výběr Slotu, větší jádro Plasma Cell, viz [immune-cells.md](docs/design/immune-cells.md#rozpad-buňky-m5-5).
- **M5-6 Vydání:** README jako stránka hry (EN, s odkazem na hru a screenshoty v `docs/images/`, výslovně uvádí, že texty odborník nekontroloval) připravené 2026-12-23. Zbývají opravy podle playtestu.


#### Dojmy z hraní (po M5-1, 2026-12-22)

- HUD na bojišti, Boss Wave, pauza v HUD, přetahování oken i značky v roji jsou v pořádku.
- Sekci Imunitní buňky v panelu hráč skoro nepoužíval a v pozdní hře přetékala do strany. **Rozhodnutí:** sekce je jen přehled (Level, statistiky, ◆ u dostupné Differentiation, klik vybere Slot), nákupy jen v nabídce Slotu. Viz [immune-cells.md](docs/design/immune-cells.md).
- Chyběl viditelný přehled Levelů. **Rozhodnutí:** přehled v panelu a po výběru Slotu svítí uprostřed buňky číslo Levelu (zelené, zlaté při dostupné Differentiation). Trvalé štítky na bojišti zatím ne, rušily by. Po M5-5 (2026-12-23) číslo svítí už při najetí myší.
- Štítek prezentace v nabídce Slotu je vždy na vlastním řádku bez odsazení.

#### Dojmy z hraní (po M5-5, 2026-12-23)

- Wave a ATP byly dvakrát. **Rozhodnutí:** jen v HUD na bojišti, z panelu pryč. Později téhož dne: ATP se přesunulo z HUD do nadpisu rozbalených Run Upgrades, zůstatek Memory je jen v Memory Tree ([progressive-reveal.md](docs/design/progressive-reveal.md)).
- Boss byl slabý. **Rozhodnutí:** víc HP, růst s každým bossem a kontakt podle max. HP uzliny ([boss-wave.md](docs/design/boss-wave.md#silnější-boss-dojmy-z-hraní-po-m5-5-2026-12-23)).
- Hustý roj zakrýval Immune Cells. **Rozhodnutí:** roj nad Slotem pod kurzorem nebo s otevřenou nabídkou zprůhlední ([pathogens.md](docs/design/pathogens.md#prolnutí-roje-nad-slotem-dojmy-z-hraní-po-m5-5-2026-12-23)).
- Tablet: dvojité ťuknutí nepřibližuje, obrazovka v běžícím Runu nezhasne. V Chromu jde hra nainstalovat na plochu a běží přes celou obrazovku. Pravé tlačítko myši je vypnuté ([accessibility.md](docs/design/accessibility.md#tablet-a-pravé-tlačítko-dojmy-z-hraní-po-m5-5-2026-12-23)).
- Druhé kolo: průhlednost roje sedí. Boss působí silněji, čísla zůstávají a dál se sleduje.
