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

## Dojmy z hraní (M2b)

- **Dojmy z hraní (po M2b):** Influenza vytváří příjemný tlak na rychlé dočištění. Značky Opsonized a Slow jsou čitelné, dokud se Pathogeny nenahrnou kolem Lymph Node. V hustém roji je obraz zmatený. Řeší se až v polishi (M5), protože se Pathogeny ještě budou měnit.
