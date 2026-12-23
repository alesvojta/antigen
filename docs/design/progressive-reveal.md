# Postupné odhalování UI a Nudges (M4-3)

Navazuje na DESIGN.md, sekce UX „Onboarding“ (žádný tutoriál, panel se objeví, až je poprvé relevantní, jednořádkové rady) a Memory Tree „Pořadí odhalování“.

## Inventura (před M4-3)

Už se odhalovalo: rychlosti až s Acceleration, lišta Abilities až s první Ability, motivy Slot Sites až s prvním Slotem, okno Poškození a panel Imunitní buňky až s prvním Immune Cell Type, Rezistence až s Mutation.

Zbytečně brzy se ukazovalo:
- **Memory Tree po prvním Runu:** 11 Adaptations najednou, přičemž hráč má asi 27 Memory a koupí dvě.
- **Contraction v prvním Runu:** hráč ještě neví, co je Memory, a předčasný Contraction mu první zkušenost jen zkrátí.
- **Okno Poškození s jediným Immune Cell Type:** porovnává jen Lymph Node a Macrophage. Rozhodovací hodnotu má až s Resistance.

Co v prvním Runu zůstává: legenda Pathogenů (hned relevantní), tlačítko Imunopedie, HUD a Run Upgrades v panelu (jediné, co v prvním Runu jde dělat).

## Rozhodnutí

- **Adaptations se odhalují podle Best Wave.** Každá Adaptation má v datech `revealWave`. V Memory Tree se objeví, až Best Wave dosáhne této hodnoty a je splněný `requires`. Dokud není odhalená, nejde ani koupit (platí i pro headless bota). Prahy vycházejí z tempa bota (Run 1 Wave 7, Run 2 Wave 10, Run 4–6 Wave 13):
  - 1 (po prvním Run End): Macrophage, Stronger Lymph Node, Resilience; Lymph Vessel po Macrophage,
  - 6: Healing, ATP Reserve,
  - 9: Efficient Metabolism, Immunological Memory, Neutrophil,
  - 12: Cheaper Synthesis, Acceleration, Fever, Inflammation, B Cell,
  - 14: Dendritic Cell, Vaccination (obě navíc po Neutrophil).
  - Pod větvemi je jednořádková zmínka „Dosáhni Wave N a odhalíš další Adaptations.“ (N je nejbližší vyšší práh). Motivuje to a hráč ví, že strom není celý.
  - Koupená Adaptation je vždy vidět, i kdyby práh nesplňovala (staré uložené hry).
- **Contraction** se ukáže až po prvním Run End (`runsCompleted ≥ 1`).
- **Okno Poškození** se ukáže, až v Runu běží Mutation (stejná podmínka jako sekce Rezistence).
- **Nudge** (jednořádková rada, GLOSSARY: Nudge): krátká věta dole na bojišti nad lištou Abilities, ne v panelu. Najednou nejvýš jedna. Zmizí, jakmile hráč udělá, k čemu vybízí, nebo ji zavře křížkem. Každá se ukáže jen jednou za hru, splněné Nudges drží uložená hra.
  1. **Umístění:** je odemčený Immune Cell Type a prázdný Slot a hráč ještě nikdy neumístil Immune Cell → „Klikni na prázdný Slot kolem Lymph Node a umísti do něj Immune Cell.“ Splněno prvním umístěním.
  2. **Run Upgrades:** ATP stačí na nejlevnější Run Upgrade a hráč žádný nekoupil → „Utrať ATP za Run Upgrades v panelu vpravo.“ Splněno prvním nákupem Run Upgrade.
  3. **Level:** na Level některé Immune Cell je dost ATP a hráč ještě nekoupil žádný Level → „Klikni na Immune Cell a kup jí Level.“ Splněno prvním Levelem.
  4. **Ability:** Ability je připravená a hráč ještě žádnou neseslal → „Stiskni 1 nebo klikni na tlačítko Fever, když se Pathogeny blíží.“ (klávesa a název podle první připravené Ability). Splněno prvním sesláním.
  - Kde je víc podmínek naráz, platí pořadí výše. Umístění má přednost před Run Upgrades: bez buňky na bojišti hráč novou mechaniku vůbec nevidí.
  - Migrace uložené hry: hráč, který už dokončil Run, dostane všechny Nudges jako splněné (veterána by obtěžovaly).
- **Zatím ne:** odhalování jednotlivých Run Upgrades (všech 6 je dostupných do 20 s, nemá smysl).

## Rozhodnutí M5-1: HUD na bojišti a místo pro okna

- **HUD na bojišti:** hráči hrají přes nabídku Slotu a pravý panel přehlížejí, proto je Wave nahoře uprostřed bojiště (malá poloprůhledná lišta jako plovoucí okna, písmo 13,6 px). V Boss Wave je u čísla Wave červený štítek „Vlna s bossem“. Po dojmech z hraní (po M5-5) je Wave jen tady, z panelu zmizela jako dvojí informace.
- **ATP a Memory (z hraní, 2026-12-23):** ATP (zaokrouhlené dolů) je v nadpisu Run Upgrades v panelu, když je seznam rozbalený; sbalený ukazuje počet dostupných nákupů. V HUD na bojišti už není. Zůstatek Memory je jen v Memory Tree, během Runu se s ním nedá nic dělat.
- HUD je jen během hry, stejně jako plovoucí okna: ne na Run End (překryv shrnutí) ani v Memory Tree. Logika v `battlefieldHudView.ts`.
- **Pauza** se ukazuje jako štítek „Pozastaveno“ přímo v HUD, ne jako samostatný odznak pod ním: na úzkém bojišti by odznak ležel přes legendu Pathogenů a okna by při každé pauze poskakovala. **Hlášky** (Mutation, Boss Wave…) jsou hned pod HUD ve stejném sloupci, takže je HUD nepřekryje ani zalomený.
- HUD má po stranách místo pro tlačítko Immunopedie (vpravo nahoře). Na velmi úzkém bojišti (Boss Wave, pauza, 360 px) se zalomí na dva řádky.
- **Místo pro okna:** HUD, lišta Abilities a řádek Nudge jsou zóny, do kterých se plovoucí okna nedostanou (ani tažením). Okno, které by do zóny zasahovalo, se posune svisle: nad zónu v dolní polovině bojiště, pod zónu v horní. Mezi oknem a zónou zůstane 6 px. Proto se na úzkém displeji okno Poškození drží nad lištou Abilities (a nad Nudge), legenda Pathogenů pod HUD. Na širokém bojišti zóny okna nepotkají a nic se nemění. Když se okno mezi zóny nevejde, vyhraje viditelný titulek okna. Výpočet je v `floatingWindowLayout.ts`, zóny měří `FloatingWindow` podle značky `keepFloatingWindowsOut`.
- **Zóny jen při vykreslení (M5-2):** přetažené okno si uloží místo, kam ho hráč pustil, ne místo posunuté mimo zóny. Posun se počítá až při vykreslení, takže okno puštěné na Nudge se po jejím zmizení vrátí dolů. Zónou je i hláška o novém hesle Immunopedie, dokud je vidět (na úzkém bojišti jinak leží přes legendu Pathogenů). Tažení okna za titulek nezavře nabídku Slotu.
- **Hlášky a pauza (M5-2):** čas hlášek běhu i hlášky o novém hesle Immunopedie stojí, když je hra pozastavená (i pod otevřenou Immunopedií) a když je nad hláškou myš. Logika v `noticeTimer.ts`.

## Dojmy z hraní (po M4-3)

- (2026-12-22) Postupné odhalování působí v pořádku, Nudges neruší. Tón, chudý Memory Tree po prvním Runu a Nudge k Fever se doladí podle dalších hráčů při playtestu (M5-3).
