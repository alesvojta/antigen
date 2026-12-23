# Pathogens – podrobná rozhodnutí

Podrobnosti o Influenze, Candidě, tematických Waves a legendě Pathogenů; přehled je v [DESIGN.md](../../DESIGN.md) a boss v [boss-wave.md](boss-wave.md).

Čísla se řídí [zásadami balancu](../../DESIGN.md#zásady-balancu).

## Influenza (M2b)

- **Influenza** se spawnuje ve skupinách po 5 na jednom místě okraje s malým rozptylem. Má 3 HP, rychlost 65, poloměr 6, kontaktní poškození 0,5/s a dává 1 ATP.

## Candida (M2b)

- **Candida** má 40 HP, rychlost 22, poloměr 16, kontaktní poškození 3/s a dává 5 ATP. Po zničení se rozpadne na 3 Candida Spores, které mají 6 HP, rychlost 50, poloměr 5, kontaktní poškození 0,5/s a dávají 1 ATP.

## Tematické Waves (M2b)

- **Tematické Waves:**
  - Waves 1–5 jsou jen Streptococcus.
  - Od Wave 6 se opakuje cyklus Influenza → Streptococcus → Candida. Hlavní typ tvoří 70 % spawnu, zbytek je Streptococcus.
  - Pathogen Types se zavádějí podle čísla Wave, ne podle toho, co má hráč odemčeno.
  - Váha ve spawnu: skupina Influenzy se počítá jako 2 Streptococcy a Candida jako 4.

## Vizuál (M2b)

- **Vizuál:**
  - Influenza je kulička s výběžky. Candida je pučící ovál a spora malý ovál.

## Legenda Pathogenů (M2c-1)

- **Legenda Pathogenů** (po přehledu poškození, před M2c-2):
  - Je to malé okno v levém horním rohu bojiště a ukazuje Pathogen Types, které se objevují v aktuální Wave.
  - U každého typu je ikona (stejná kresba jako na bojišti) a jméno, pod nimi menším písmem krátký popis, např. „Roj: rychlá, slabá, chodí v pětici“.
  - Okno je poloprůhledné a sbalitelné, protože z okrajů bojiště přicházejí Pathogeny.
  - Typ, který se v Runu objeví poprvé, se na 8 s zvýrazní štítkem „Novinka“. Výjimkou je Wave 1, protože Streptococcus otevírá každý Run.
  - Spolu s Candidou se ukáže i Candida Spore.
  - Pathogen Types tím dostanou jména v i18n, která později využije Immunopedia.
  - (M5-2) Každý popis končí krátkou radou, jak na typ (např. Candida: „Opsonizace ji pomůže udolat.“).

## Dojmy z hraní (M2b)

- **Dojmy z hraní (po M2b):** Influenza vytváří příjemný tlak na rychlé dočištění. Značky Opsonized a Slow jsou čitelné, dokud se Pathogeny nenahrnou kolem Lymph Node. V hustém roji je obraz zmatený. Řeší se až v polishi (M5), protože se Pathogeny ještě budou měnit.

## Čitelné značky v roji (M5-1)

- **Problém:** značky Slow, Opsonization a Degranulation se kreslily uvnitř zobrazení každého Pathogenu. V hustém roji kolem Lymph Node je zakrývala těla sousedů a jemné síťky Slow (u Candidy velké přes celé tělo) splývaly v nečitelnou změť.
- **Řešení:**
  - Značky mají vlastní vrstvu nad všemi těly Pathogenů (pod projektily). Žádné tělo je nezakryje.
  - Každá značka leží na tmavém obrysu, takže vynikne i na pestrých tělech.
  - Slow už není síťka přes tělo, ale prstýnek z vlákna sítě těsně kolem obvodu se 6 uzlíky. Barva zůstala (bledě modrá).
  - Opsonized má 3 výraznější protilátková Y (místo 5 drobných) na obvodu, ramena k povrchu, nožky ven. Barva zůstala (zlatá).
  - Degranulation má 3 kapky mezi Y, stejně jako dřív. Od M5-5 mají širší a tmavší lem než ostatní značky, aby růžová vynikla i na poškozeném, narůžovělém Pathogenu.
  - Stavy se rozliší tvarem (prstýnek s uzlíky, Y, kapky), nejen barvou.
  - Značky se kreslí ve skutečné velikosti podle poloměru Pathogen Type (ne škálováním), takže mají stejně silnou čáru u Influenzy i Candidy. Drobné Pathogeny dostanou značky aspoň pro poloměr 7,5.
  - Boss má značky stejně. Jeho ukazatel HP s „Y“ zůstal beze změny.
- **Výkon:** každá kombinace značky a poloměru (jen pár Pathogen Types) je sdílený tvar předpečený do textury, ve dvou vrstvách (tmavý lem a barva nad ním, aby doznívající značka prolínala jako dřív kreslené tvary přes sebe). Značky jsou sprity přímo ve vrstvě značek, součást poolu zobrazení Pathogenu; Pathogen bez stavu je má skryté a nehýbe s nimi, takže se neprochází.
- **Logika** (průhlednost při doznívání, obvod značek) je v `src/render/statusMarks.ts` s testy.

## Prasknutí při zničení (M5-5)

- **Vzhled (schválil uživatel):** zničený Pathogen se roztrhne na 3–4 kapky v barvě svého typu, které se rozletí kousek od středu, zmenší se a za 0,3 s herního času vyblednou. Na začátku krátce probleskne slabý kroužek membrány. Boss má 7 kapek a 0,5 s. Při pauze efekt zamrzne.
- **Detekce v renderu:** simulace odstraňuje Pathogeny jen při zničení, takže render bere zmizení Pathogenu v rámci stejného Runu jako zničení. Nový Run efekt nespouští. Simulace se nemění.
- **Hustý roj:** efekt řídne jako zvuk. Prvních 8 zničení za posledních 0,5 s praskne vždy, z dalších jen podíl 8/počet (vybraný deterministicky podle id), souběžně nejvýš 40 efektů. Boss praskne vždy.
- **Výkon:** kapky sdílejí jeden `GraphicsContext` s tintem, každý snímek se mění jen pozice, měřítko a průhlednost, efekty jsou v poolu (`src/render/pathogenBursts.ts`).
- **Dojem z hraní:** efekt sedí a doplňuje zvuk zničení Pathogenu, který dřív bez obrazu působil „mimo mísu“.

## Vykreslování roje (výkon)

- Tělo Pathogenu je sprite s texturou sdíleného tvaru jeho Pathogen Type (Streptococcus podle délky řetízku), předpečenou jednou přes `ShapeBaker` (`src/render/shapeBaker.ts`, výpočet rámu a rozlišení v `src/render/shapeTexture.ts`): aspoň 2× DPR a 2 texely na fyzický pixel, při změně zoomu se textury přepečou. Roj se tak kreslí v několika dávkách místo jednoho draw callu na Pathogen; tint poškození a natáčení zůstávají.
- HP lišta je dvojice bílých spritů (stopa a zbytek HP) s tintem a měřítkem, zásah nic nepřetesselovává. Boss (Schistosoma) se dál kreslí jako Graphics každý snímek.
- Části Pathogenu leží přímo ve vrstvě Pathogenů v pořadí kreslení (tělo, lišta), bez vlastního kontejneru. Vrstvy Pathogenů, prasknutí, značek a projektilů jsou samostatné render groups, takže každosnímkové překreslování Lymph Node, Immune Cells a efektů Abilities nepřestavuje jejich seznam instrukcí. Neaktivní efekty (Tissue Repair, Inflammation, NETy) se nemažou každý snímek.

## Prolnutí roje nad Slotem (dojmy z hraní po M5-5, 2026-12-23)

- **Dojem:** hustý roj kolem Lymph Node zakrývá Immune Cells a jejich výběr je nepřehledný. Uživatel navrhl radiální přechod průhlednosti při najetí na buňku.
- **Řešení:** kolem Slotu pod kurzorem a Slotu s otevřenou nabídkou (na dotyku není najetí) roj zprůhlední: do 20 jednotek od Slotu na 15 %, pak plynule do plné viditelnosti v 55 jednotkách. Měří se od okraje Pathogenu. Přechod trvá 0,15 s.
- Prolíná se tělo, HP lišta, značky i prasknutí. Boss jen z 60 %, aby hlavní hrozba nezmizela, jeho ukazatel HP zůstává.
- Je to průhlednost po jednotlivých Pathogenech, ne maska, takže roj se dál kreslí v dávkách. Logika je v `src/render/swarmFade.ts` s testy.
