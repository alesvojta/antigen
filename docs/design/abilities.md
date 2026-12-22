# Abilities – podrobná rozhodnutí

Podrobnosti o Abilities (Fever, Inflammation, Vaccination), jejich odemčení, ovládání, headless botu a balancu. Přehled je v [DESIGN.md](../../DESIGN.md).

## Rozhodnutí M4-1

Čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 %.

- **Tři Abilities**, každou spouští hráč během Runu. Po použití se nabíjí (Cooldown, cz: Nabíjení). Auto-cast je pozdější Adaptation.
  - **Fever** (Horečka): na 8 s zpomalí všechny Pathogeny o 40 %. Nabíjení 60 s. Na bosse působí stejně oslabeně jako Slow (`slowFactor`). Se Slow a NET se násobí: rychlost × (1 − Slow) × (1 − Fever). Ve skutečnosti horečka zpomaluje množení mikrobů a zrychluje imunitní buňky. Hra to zjednodušuje na zpomalení.
  - **Inflammation** (Zánět): na 12 s zvýší o 50 % poškození ze všech zdrojů (Lymph Node, Immune Cells, Degranulation). Nabíjení 75 s. Násobí se po Resistance a Opsonization, takže Engulf počítá se stejnou hodnotou jako zásah. Ve skutečnosti zánět přivádí do místa infekce víc krve a imunitních buněk.
  - **Vaccination** (Očkování): okamžitě sníží o 15 procentních bodů Resistance toho Damage Type, který ji má nejvyšší (při shodě první v pořadí Phagocytosis, Chemical, Targeted). Nabíjení 100 s (4 Waves). Nedá se použít, dokud je veškerá Resistance nulová, aby hráč nevyplýtval nabíjení.
- **Proč Vaccination cílí sama:** volba Damage Type by v naprosté většině případů skončila u nejvyšší Resistance a stála by další klik a nabídku. Tlačítko předem ukáže, který Damage Type a o kolik sníží.
- **Nabíjení počítá simulace v herním čase** (ADR 0001). Při rychlosti 2× běží dvakrát rychleji. Na začátku Runu jsou všechny odemčené Abilities nabité. Ability jde spustit i v pauze, účinek a nabíjení pak běží od dalšího kroku.
- **Odemčení v Memory Tree** (jednorázové Adaptations, `maxLevel` 1):
  - Fever 40 Memory a Inflammation 60 Memory ve větvi Body.
  - Vaccination 100 Memory ve větvi Adaptive, vyžaduje Neutrophil. Mutation běží až se dvěma ne-Neutral Immune Cell Types, takže bez Neutrophilu by Vaccination neměla co snižovat.
  - Uložená hra se nemění: chybějící Adaptation se načte jako úroveň 0.
- **Ovládání:** lišta Abilities (Ability Bar) dole uprostřed bojiště, ne v pravém panelu. Klávesy 1, 2, 3 v pořadí Fever, Inflammation, Vaccination. Lišta se objeví až s první odemčenou Ability (postupné odhalování). Tlačítko ukazuje nabíjení a dobu trvání účinku.
- **Upozornění:** Vaccination ohlásí, o kolik snížila Resistance kterého Damage Type, stejně jako hláška Mutation.
- **Headless bot:** spustí každou Ability, jakmile je nabitá a má smysl. Fever a Inflammation, když je na bojišti aspoň jeden Pathogen. Vaccination, když je některá Resistance kladná. Memory utrácí dál chamtivě (nejlevnější první), takže si Abilities koupí, až budou nejlevnější.
- **Balanc:**
  - Run 10 výchozího bota dál dojde do Wave 16–20.
  - Abilities mají pomáhat, ale nerozhodovat. Bot, který Abilities spouští, dojde v Runu 10 v průměru přes seedy 10–15 o 0,5–2 Waves dál než stejný bot se stejnými Adaptations, který je nespouští.
- **Výsledek balancu:**
  - Inflammation trvá 12 s místo 10 s (+20 %) a Vaccination snižuje o 15 bodů místo 12 (+25 %). S výchozími čísly vyšel zisk přesně 0,5 Wave, tedy na hraně kritéria.
  - Run 10 bez spouštění: 19 Waves ve všech seedech 10–15. Se spouštěním: 19, 20, 20, 20, 20, 20. Zisk je 0,83 Wave (na seedech 10–21 taky 0,83). Rekordní Waves Runů 1–10 se nezměnily: 7, 10, 10, 13, 13, 13, 15, 16, 18, 19.
  - Jednotlivě pomáhá hlavně Vaccination (+0,33). Fever a Inflammation samy skoro nic (0 a −0,17), Runy u Wave 20 naráží na bosse a výsledky jsou chaotické.
  - Chamtivý bot si Abilities koupí pozdě (Fever po Runu 10, Inflammation po Runu 13, Vaccination do Runu 15 vůbec), protože levnější statistiky vyhrají. Porovnání proto přidává všechny tři Abilities k Adaptations Runu 10 (stejný vzor jako `fourthSlotComparison`). Hráč si je nejspíš koupí dřív. Přehodnotit podle dojmů.
  - Vaccination v textu ukazuje body Resistance jako procenta („o 15 %“), stejně jako se Resistance zobrazuje.

## Ability Bar – provedení

- Tlačítko ukazuje ikonu, krátký název a odznak klávesy. Nabíjení ztmavuje tlačítko odspodu podle zbývajícího podílu a ukazuje zbývající sekundy (zaokrouhlené nahoru). Běžící účinek tlačítko rozsvítí barvou Ability, ukazuje sekundy účinku a ubývající proužek dole. Vaccination při nulové Resistance je šedá a popisek říká proč.
- Popisek (title i `aria-label`) shrnuje účinek s čísly z configu, u Vaccination náhled, kterou Resistance a o kolik sníží.
- Klávesy 1–3 se berou podle fyzické klávesy (`Digit1`, `Numpad1`…), aby fungovaly i na české klávesnici, kde horní řada píše +ěš. S modifikátorem (i Shiftem) a při psaní do pole se ignorují.
- Na úzkém bojišti (do 900 px) by lišta uprostřed zakryla okno Poškození v levém dolním rohu, proto se přesune do pravého dolního rohu. Na úzkém portrétu se s oknem Poškození překrývá dál, okno jde sbalit nebo přesunout.
- Na bojišti: Fever je teplý oranžovo-červený tón od okrajů pod všemi objekty, Inflammation načervenalá pulzující záře kolem Lymph Node a obsazených Slotů. Oba náběh 0,4 s a dozvuk poslední sekundu účinku (herní čas).

## Mimo rozsah M4-1

- Úrovně Abilities (kratší nabíjení, silnější účinek) a auto-cast.
- Zvukové signály spuštění Abilities. Hotové v M5-4, viz [audio.md](audio.md), sekce „M5-4: signály Abilities“.
- Entries v Immunopedii pro Fever, Inflammation a Vaccination (přijdou s Immunopedií).

## Dojmy z hraní (po M4-1)

- Abilities jsou intuitivní a vizuální efekty tak akorát.
- Hráče posunuly výrazně dál: Rekordní Wave z 22 na 31.
- Používá je podle potřeby, pod náporem. V prvních Waves klidně hned po nabití, užitečné jsou hlavně později, když je bojiště plné Pathogenů.
- **Rozhodnutí:** čísla zůstávají. Bot je spouští hned po nabití, a proto získá jen 0,83 Wave. Hráč, který je načasuje na nápor, získá mnohem víc. Je to zamýšlená odměna za aktivní hraní, ne chyba balancu: Abilities mění, jak se hraje (časování), a cíl „Run 10 = Wave 16–20“ dál platí pro bota bez načasování.
- Riziko: další obsah laděný na bota bude pro aktivního hráče snazší. Přehodnotit, pokud se pozdní Runy začnou zdát příliš snadné. Pak buď chytřejší bot, který Abilities spouští pod náporem, nebo kratší účinek.
