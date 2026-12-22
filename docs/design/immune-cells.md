# Immune Cells – podrobná rozhodnutí

Podrobnosti o Neutrophilu, B Cell, Opsonization, Levelech, Adaptations, Apoptosis a otevřené otázce slabé B Cell; přehled je v [DESIGN.md](../../DESIGN.md), Differentiation v [differentiation.md](differentiation.md) a Dendritic Cell v [dendritic-cell.md](dendritic-cell.md).

Čísla se řídí [zásadami balancu](../../DESIGN.md#zásady-balancu).

## Neutrophil (M2b)

- **Neutrophil** (Chemical) stojí 30 ATP. Má 10 poškození, 1,0 útoku/s a dosah 80. Oxidační výbuch zasáhne nejbližší Pathogen a všechny Pathogeny v okruhu 35 kolem něj. Zasažené Pathogeny zpomalí o 40 % na 1,5 s. Zpomalení se nesčítá: platí nejsilnější a opakovaný zásah jen obnoví trvání. Poškození v čase a NETs přijdou až s Differentiation (M2c).

## B Cell (M2b)

- **B Cell** (Targeted) stojí 35 ATP. Má 5 poškození, 1,25 útoku/s a dosah 170. Protilátky letí jako projektily. Míří na nejbližší Pathogen v dosahu, který ještě není Opsonized. Když žádný takový není, obnoví Opsonization tomu nejbližšímu.
- **Protilátky** letí rychlostí 400. B Cell nemíří na Pathogen, ke kterému už letí protilátka, aby zásahy rozložila na víc cílů.

## Opsonization (M2b)

- **Opsonization:** Opsonized Pathogen dostává víc poškození ze všech zdrojů včetně Lymph Node a Oxidative Burst. Bonus je +75 %. Původních +30 % se při balancování zvedlo na +75 %, protože při +30 % B Cell neobhájí svůj Slot. Trvá 4 s. Zásah, který Opsonization způsobí, ještě zesílený není. Opakovaný zásah ji nesčítá, jen obnoví trvání. Synergie s Engulf přijde až s Differentiation.

## Levely (M2b)

- **Levely:** Neutrophil a B Cell používají stejný vzorec Levelů a Milestones jako Macrophage. Splash, zpomalení a Opsonization s Levelem nerostou.

## Adaptations (M2b)

- **Adaptations:** Neutrophil v Innate stojí 60 Memory a B Cell v Adaptive 90 Memory (původně 120, kvůli tempu sníženo). Obě vyžadují Macrophage. Odemčení Immune Cell Type nepřidává Slot.

## Vizuál (M2b)

- **Vizuál:**
  - Neutrophil má trojlaločné jádro a zrníčka. Jeho výbuch je rozpínající se kruh.
  - B Cell má velké jádro a střílí protilátky ve tvaru Y.
  - Opsonized Pathogen má na obvodu malá Y a zpomalený jemnou síťku. Oba stavy jsou poznat podle tvaru, ne jen podle barvy.

## Apoptosis (M2c-1)

- **Apoptosis (změna sestavy během Runu):** při hraní se ukázalo, že na Mutation nejde reagovat. Umístěná Immune Cell zůstane ve Slotu až do konce Runu, takže hráč nemá jak se Resistance vyhnout.
  - Hráč proto může u obsazeného Slotu vyvolat Apoptosis. Immune Cell zanikne, Slot se hned uvolní a hráč dostane zpět 50 % všech ATP, které do ní vložil (umístění i Levely).
  - Nemá cooldown. Ztráta poloviny investice stačí, aby změna sestavy byla rozhodnutí, a ne rutina.
  - Kvůli nechtěným klikům vyžaduje potvrzení druhým klikem („Potvrdit: +15 ATP“). Je v nabídce Slotu na bojišti a na rozbalené kartě Immune Cell v panelu.
  - Headless bot Apoptosis nepoužívá.
  - Další způsoby reakce přijdou později: Vaccination (snižuje Resistance) a Differentiation (mění Damage Type nebo efekt).

## Slabá B Cell (M2b, M2c-1, uzavřeno v M2d-1)

- **Otevřená otázka (M2c/M2d): slabá B Cell.** Ve sestavě se 4 Sloty a Adaptations po Runu 10 dojde Macrophage, Neutrophil, Neutrophil, B Cell průměrně do Wave 15,95. Se stejnými Adaptations dojde Macrophage, Neutrophil, Neutrophil, Macrophage do Wave 17,1, i když má Opsonization +75 %. Proti rojům vyhrává plošné poškození. Hodnota Opsonization se má ukázat proti odolným jednotlivým cílům, tedy proti bossovi (M2d) a s Differentiation (Plasma Cell, M2c). Pokud se ani tam neprosadí, zvážit změnu mechaniky, například aby Opsonized Pathogeny zpomalovala nebo aby protilátky zasahovaly víc cílů. Před úpravou počkat na dojmy z hraní.
- (M2c-1) **Slabá B Cell** zůstává otevřená až do M2c-2 (Plasma Cell) a M2d (boss). Resistance proti Phagocytosis a Chemical ji nepřímo posílí.
- (M2d-1) Uzavřeno s bossem, viz „Otevřená otázka slabé B Cell je s bossem uzavřená“ v [boss-wave.md](boss-wave.md#rozhodnutí-m2d-1).
