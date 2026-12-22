# Slot Sites – podrobná rozhodnutí

Podrobnosti o Slot Sites (bonusy, náhodné rozložení, headless bot, balanc a značení); přehled je v [DESIGN.md](../../DESIGN.md).

## Rozhodnutí M2d-2

Čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 %.

- **Tři Slot Sites**, každá s jedním obecným pasivním bonusem pro bojující Immune Cell ve Slotu:
  - **Blood Vessel** (Krevní céva): +20 % dosah útoku. Buňky přicházejí krví a z cévy dosáhnou dál.
  - **Lymph Duct** (Mízní céva): +15 % rychlost útoku. Přívodní mízní cévou přitékají patogeny a antigeny, buňky u ní reagují rychleji.
  - **Lymphoid Follicle** (Lymfatický folikul): +15 % poškození. Hustý shluk imunitních buněk, které se navzájem podporují.
  - Bonus se násobí s Levelem, Milestones i Differentiation (platí na výsledné statistiky). Engulf, Slow, Opsonization ani splash nemění.
  - **Dendritic Cell:** Lymphoid Follicle zvýší bonus Antigen Presentation o 15 % (relativně, +30 % → +34,5 %). Blood Vessel a Lymph Duct na ni nepůsobí, dosah Antigen Presentation zůstává 130, aby se neměnila geometrie sousedství. Nabídka Slotu to u Dendritic Cell řekne („bez účinku“).
- **Rozložení je náhodné pro každý Run** (seeded RNG při `createRun`), aby se umístění nedalo jednou provždy vyřešit:
  - Každý Slot má právě jednu Slot Site, i zamčený.
  - Prvních 5 Slotů v pořadí odemykání (S, J, V, Z, SV) obsahuje každou Slot Site aspoň jednou, takže volba existuje už v raných Runech. Celkem je rozložení 3/3/2 (která Site má jen dva Sloty, je taky náhodné).
  - Proč ne pevné: pevné rozložení by mělo jedno nejlepší řešení a po pár Runech by se z rozhodnutí stal zvyk.
- **Jediné prostorové rozhodnutí:** hráč volí, kterou Immune Cell dá na který Slot. Kombinuje se s dosahem Dendritic Cell (sousedství).
- **Headless bot:** výchozí bot Slot Sites ignoruje (rozložení je pro něj náhodný bonus). Porovnání „bot podle Slot Sites“ přiřadí plánované Immune Cell Types k odemčeným Slotům tak, aby co nejvíc sedělo: Macrophage → Lymphoid Follicle, Neutrophil → Lymph Duct, B Cell → Blood Vessel, Dendritic Cell → Lymphoid Follicle.
- **Balanc:**
  - Run 10 výchozího bota dál dojde do Wave 16–20.
  - ~~Bot podle Slot Sites dojde v Runu 10 o 0,5–1,5 Wave dál než výchozí bot.~~ Kritérium se ukázalo jako nesplnitelné a změnilo se na 0–1,5 Wave (umístění pomáhá, ale není povinné). Viz Výsledek.
  - **Výsledek balancu:** bonusy zůstaly výchozí (+20 % dosah, +15 % rychlost útoku, +15 % poškození, +15 % Antigen Presentation).
    - Rekordní Waves Runů 1–15: 7, 10, 10, 13, 13, 13, 15, 16, 18, 19, 19, 20, 20, 21, 23. Run 10 zůstává na 19. Bosse Wave 20 poprvé porazil Run 15.
    - Bot podle Slot Sites je v Runu 10 lepší jen o 0,17 Wave (seedy 10–15), přes 30 seedů o −0,07 až +0,23 v celé mřížce ±30 %. Ani dvojnásobné bonusy nedají víc než +0,47.
    - Důvody: Run 10 má jen 4 Sloty a výchozí bot část preferencí trefí náhodou. Kolem Wave 19–20 je strmá zeď, takže pár procent statistik počet Waves skoro nezmění.
    - Rozhodnutí: dopad přijmout. Platí zásada z M2b ([Zásady balancu](../../DESIGN.md#zásady-balancu)), že nový obsah má měnit, jak hráč hraje, ne jak daleko dojde. Pro hráče je +15–20 % u konkrétní Immune Cell znát lokálně (dosah, rychlost), i když to bot v počtu Waves nevidí. Silnější bonusy by bez užitku zvedaly tempo. Přehodnotit podle dojmů z hraní, případně s víc Sloty v pozdějších Runech.
    - Rozložení Slot Sites má vlastní proud RNG (`seed ^ salt`), takže se spawny Pathogenů proti dřívějšku neposunuly.
    - Porovnání 4. Slotu (`fourthSlotComparison`) běží bez bonusů Slot Sites. Porovnává druhy Immune Cells a náhodná Site ve 4. Slotu by jen přidala šum (s ní vycházel rozdíl cDC a pDC 2,0, přes 30 seedů 1,13).
- **UI (sim část):** nabídka Slotu i karta ukazují Slot Site a její bonus, statistiky v nabídce už s bonusem. Informace nikdy jen v panelu.
- **Značení Slot Sites** (schválil uživatel, ověří se hraním):
  - Na bojišti je pod každým Slotem (i prázdným a zamčeným) jemný poloprůhledný motiv v pozadí. Blood Vessel je krátký zahnutý úsek načervenalé trubice procházející za Slotem. Lymph Duct je stejná trubice, ale světle nažloutlá, průsvitná, s drobnými chlopněmi. Lymphoid Follicle je kroužek drobných teček (shluk buněk). Motivy se liší tvarem, ne jen barvou.
  - Nabídka Slotu má nahoře jméno Site a bonus („Krevní céva · +20 % dosah“) a statistiky každé Immune Cell už s bonusem. Při najetí na Slot se totéž ukáže v krátké bublině.

## Dojmy z hraní (po M2d-2)

Motivy jdou od sebe rozeznat a nepletou se, symboly jsou jednoznačné. Hráč při umisťování přemýšlí, kterou Immune Cell dá na který Slot, takže Slot Sites mění hraní i přes malý dopad na dosaženou Wave. Bublina při najetí je srozumitelná. Beze změny.
