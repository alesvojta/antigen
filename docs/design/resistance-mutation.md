# Resistance a Mutation – podrobná rozhodnutí

Podrobnosti o výpočtu Resistance, Mutation, jejích ukazatelích, přehledu poškození a plovoucích oknech; přehled je v [DESIGN.md](../../DESIGN.md). Apoptosis je v [immune-cells.md](immune-cells.md#apoptosis-m2c-1) a legenda Pathogenů v [pathogens.md](pathogens.md#legenda-pathogenů-m2c-1).

## Rozhodnutí M2c-1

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

## Přehled poškození (M2c-1)

- **Přehled poškození** (podnět z hraní, po M2c-1):
  - _Původní umístění, nahrazené plovoucími okny (viz níže):_ Ukazatele Resistance dostanou vlastní sbalitelnou sekci panelu „Rezistence a poškození“, stejnou jako ostatní sekce (`CollapsibleSection`, stav se ukládá do `collapsedPanelSections`).
    - Ve sbaleném stavu ukazuje jen ukazatele Resistance.
    - V rozbaleném stavu je pod nimi přehled poškození. V jeho hlavičce je celkové poškození a počet zničených Pathogenů.
    - Výchozí stav je sbalený. Dokud Mutation neběží, ukazatele chybí. Sekce je i tak vidět a po rozbalení ukáže přehled poškození, takže slouží i Runům bez Mutation.
  - Řádky jsou po Immune Cell Types s počtem kusů („Neutrophil ×2“) plus jeden řádek pro Lymph Node. Řádek má ikonu a barvu Damage Type, pruh podílu, hodnotu a procento. Řadí se sestupně.
  - Přepínač „Run / Minulá vlna“. „Minulá vlna“ ukazuje stejná data, ze kterých počítá Mutation, a značkou ▲ označí Damage Types s podílem nad prahem růstu Resistance (ne ty, jejichž Resistance už je na stropu `maxResistance`). Hráč tak vidí, proč Resistance roste.
  - Počítá se skutečně ubrané HP (bez overkillu, Engulf zbývajícím HP), stejně jako u Mutation. Poškození Immune Cells zaniklých přes Apoptosis v součtu za Run zůstává.

## Plovoucí okna (M2c-1)

- **Plovoucí okna** (rozhodnutí po hraní přehledu poškození):
  - Přehled poškození a legenda Pathogenů jsou plovoucí okna nad bojištěm. Hráč je může přetáhnout za titulek a sbalit na titulek.
  - Výchozí poloha: legenda vlevo nahoře, přehled poškození vlevo dole.
  - Poloha a sbalení jsou součástí uložené hry jako UI preference. Okno se drží uvnitř bojiště, i když se změní velikost okna prohlížeče.
  - Každé okno jde úplně skrýt v Nastavení ([accessibility.md](accessibility.md#úpravy-ui-z-hraní-po-m5-3)).
  - Sekce v panelu se mění na nesbalitelnou „Rezistence“, která ukazuje jen ukazatele Resistance s nápovědou. Dokud Mutation neběží, je skrytá.
  - Přepínač „Run / Minulá vlna“ je nenápadný, např. malé textové záložky místo velkých tlačítek.
  - Pořadí commitů: (1) obecná plovoucí okna, přesun přehledu poškození a nesbalitelná sekce Rezistence, (2) legenda Pathogenů v plovoucím okně.
