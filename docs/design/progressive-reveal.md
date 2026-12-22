# Postupné odhalování UI a Nudges (M4-3)

Navazuje na DESIGN.md, sekce UX „Onboarding“ (žádný tutoriál, panel se objeví, až je poprvé relevantní, jednořádkové rady) a Memory Tree „Pořadí odhalování“.

## Inventura (před M4-3)

Už se odhalovalo: rychlosti až s Acceleration, Memory v HUD až po prvním Run End, lišta Abilities až s první Ability, motivy Slot Sites až s prvním Slotem, okno Poškození a panel Imunitní buňky až s prvním Immune Cell Type, Rezistence až s Mutation.

Zbytečně brzy se ukazovalo:
- **Memory Tree po prvním Runu:** 11 Adaptations najednou, přičemž hráč má asi 27 Memory a koupí dvě.
- **Retreat v prvním Runu:** hráč ještě neví, co je Memory, a předčasný Retreat mu první zkušenost jen zkrátí.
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
- **Retreat** se ukáže až po prvním Run End (`runsCompleted ≥ 1`).
- **Okno Poškození** se ukáže, až v Runu běží Mutation (stejná podmínka jako sekce Rezistence).
- **Nudge** (jednořádková rada, GLOSSARY: Nudge): krátká věta dole na bojišti nad lištou Abilities, ne v panelu. Najednou nejvýš jedna. Zmizí, jakmile hráč udělá, k čemu vybízí, nebo ji zavře křížkem. Každá se ukáže jen jednou za hru, splněné Nudges drží uložená hra.
  1. **Umístění:** je odemčený Immune Cell Type a prázdný Slot a hráč ještě nikdy neumístil Immune Cell → „Klikni na prázdný Slot kolem Lymph Node a umísti do něj Immune Cell.“ Splněno prvním umístěním.
  2. **Run Upgrades:** ATP stačí na nejlevnější Run Upgrade a hráč žádný nekoupil → „Utrať ATP za Run Upgrades v panelu vpravo.“ Splněno prvním nákupem Run Upgrade.
  3. **Level:** na Level některé Immune Cell je dost ATP a hráč ještě nekoupil žádný Level → „Klikni na Immune Cell a kup jí Level.“ Splněno prvním Levelem.
  4. **Ability:** Ability je připravená a hráč ještě žádnou neseslal → „Stiskni 1 nebo klikni na tlačítko Fever, když se Pathogeny blíží.“ (klávesa a název podle první připravené Ability). Splněno prvním sesláním.
  - Kde je víc podmínek naráz, platí pořadí výše. Umístění má přednost před Run Upgrades: bez buňky na bojišti hráč novou mechaniku vůbec nevidí.
  - Migrace uložené hry: hráč, který už dokončil Run, dostane všechny Nudges jako splněné (veterána by obtěžovaly).
- **Zatím ne:** odhalování jednotlivých Run Upgrades (všech 6 je dostupných do 20 s, nemá smysl), HUD Wave a ATP na bojišti (jiné téma, případně M5).
