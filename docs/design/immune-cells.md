# Immune Cells – podrobná rozhodnutí

Podrobnosti o Neutrophilu, B Cell, Opsonization, Levelech, Adaptations, Apoptosis a otevřené otázce slabé B Cell; přehled je v [DESIGN.md](../../DESIGN.md), Differentiation v [differentiation.md](differentiation.md) a Dendritic Cell v [dendritic-cell.md](dendritic-cell.md).

Čísla se řídí [zásadami balancu](../../DESIGN.md#zásady-balancu).

## Neutrophil (M2b)

- **Neutrophil** (Chemical) stojí 30 ATP. Má 10 poškození, 1,0 útoku/s a dosah 80. Oxidační vzplanutí zasáhne nejbližší Pathogen a všechny Pathogeny v okruhu 35 kolem něj. Zasažené Pathogeny zpomalí o 40 % na 1,5 s. Zpomalení se nesčítá: platí nejsilnější a opakovaný zásah jen obnoví trvání. Poškození v čase a NETs přijdou až s Differentiation (M2c).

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
  - Neutrophil má trojlaločné jádro a zrníčka. Jeho oxidační vzplanutí je rozpínající se kruh.
  - B Cell má velké jádro a střílí protilátky ve tvaru Y.
  - Opsonized Pathogen má na obvodu malá Y a zpomalený prstýnek s uzlíky (od M5-1, viz [pathogens.md](pathogens.md)). Oba stavy jsou poznat podle tvaru, ne jen podle barvy.

## Apoptosis (M2c-1)

- **Apoptosis (změna sestavy během Runu):** při hraní se ukázalo, že na Mutation nejde reagovat. Umístěná Immune Cell zůstane ve Slotu až do konce Runu, takže hráč nemá jak se Resistance vyhnout.
  - Hráč proto může u obsazeného Slotu vyvolat Apoptosis. Immune Cell zanikne, Slot se hned uvolní a hráč dostane zpět 50 % všech ATP, které do ní vložil (umístění i Levely).
  - Nemá cooldown. Ztráta poloviny investice stačí, aby změna sestavy byla rozhodnutí, a ne rutina.
  - Kvůli nechtěným klikům vyžaduje potvrzení druhým klikem („Potvrdit: +15 ATP“). Je v nabídce Slotu na bojišti (do M5-1 i na rozbalené kartě Immune Cell v panelu).
  - Headless bot Apoptosis nepoužívá.
  - Další způsoby reakce přijdou později: Vaccination (snižuje Resistance) a Differentiation (mění Damage Type nebo efekt).

### Rozpad buňky (M5-5)

- **Průběh:** buňka asi 1 s „vře“ (na membráně se nadouvají a zase mizí puchýřky) a smršťuje se. Pak se rozpadne na šest tělísek obalených membránou, některá s kouskem jádra. Ta se rozestoupí a vyblednou. Celé to trvá 2,3 s.
- **Jen vizuál.** V simulaci je Slot volný hned. Značka prázdného Slotu se ukáže, až se buňka rozpadne. Když hráč do Slotu mezitím dá novou buňku, stará se rozpadne rovnou, bez vření.
- **Reálný čas**, ne herní: Apoptosis jde vyvolat i při pauze a hráč musí vidět, že se něco stalo.
- Každý druh buňky se rozpadá ve svém tvaru a barvách. Stejný kód kreslí i ilustraci v Imunopedii (Macrophage, dokola). Časování je v `src/render/apoptosis.ts`, kreslení v `drawImmuneCellApoptosis` (`src/render/immuneCells.ts`).

### Drobnosti vzhledu (M5-5)

- Kroužek vybraného Slotu s buňkou je čárkovaný a nehybný, aby se nepletl s plným pulzujícím kroužkem Differentiation.
- Plasma Cell má větší jádro s výraznějším vzorem.

## Slabá B Cell (M2b, M2c-1, uzavřeno v M2d-1)

- **Otevřená otázka (M2c/M2d): slabá B Cell.** Ve sestavě se 4 Sloty a Adaptations po Runu 10 dojde Macrophage, Neutrophil, Neutrophil, B Cell průměrně do Wave 15,95. Se stejnými Adaptations dojde Macrophage, Neutrophil, Neutrophil, Macrophage do Wave 17,1, i když má Opsonization +75 %. Proti rojům vyhrává plošné poškození. Hodnota Opsonization se má ukázat proti odolným jednotlivým cílům, tedy proti bossovi (M2d) a s Differentiation (Plasma Cell, M2c). Pokud se ani tam neprosadí, zvážit změnu mechaniky, například aby Opsonized Pathogeny zpomalovala nebo aby protilátky zasahovaly víc cílů. Před úpravou počkat na dojmy z hraní.
- (M2c-1) **Slabá B Cell** zůstává otevřená až do M2c-2 (Plasma Cell) a M2d (boss). Resistance proti Phagocytosis a Chemical ji nepřímo posílí.
- (M2d-1) Uzavřeno s bossem, viz „Otevřená otázka slabé B Cell je s bossem uzavřená“ v [boss-wave.md](boss-wave.md#rozhodnutí-m2d-1).

## Přehled Immune Cells v panelu (M5-1)

- **Proč:** při hraní hráč sekci Imunitní buňky v pravém panelu skoro nepoužíval. Umisťoval, zvyšoval Levely a diferencoval přes nabídku Slotu na bojišti. Zároveň mu chyběl přehled Levelů (Level viděl jen po kliknutí na buňku). V pozdní hře (7+ obsazených Slotů, všechny s dostupnou Differentiation) obsah sekce přetékal do šířky a celý panel se posouval do strany.
- **Rozhodnutí:** sekce je jen přehled, bez nákupů. Umístění, Level up, Differentiation a Apoptosis jsou jen v nabídce Slotu.
  - Jeden kompaktní řádek na obsazený Slot v pořadí Slotů. První řádek: číslo Slotu, Immune Cell Type (po Differentiation Differentiated Type), zlatý ◆ při dostupné Differentiation a vpravo Level („Úr. 20“). Druhý řádek: krátké statistiky jako v nabídce Slotu (poškození s Antigen Presentation, rychlost útoku, dosah; Dendritic Cell bonus sousedům). Lokalita a její bonus jsou v nápovědě řádku.
  - Prázdné odemčené Sloty mají jeden souhrnný řádek („2 volné pozice“), zamčené Sloty se neukazují. Hlavička sekce dál ukazuje obsazenost.
  - Klik na řádek (i klávesnicí, řádky jsou tlačítka) otevře nabídku Slotu na bojišti, stejně jako klik na Slot.
  - Dlouhý název se ořízne trojtečkou, aby řádek zůstal na dvou řádcích. Panel se nikdy neposouvá do strany.
- **Nabídka Slotu:** štítek prezentace („+155 % prezentace“) je vždy na vlastním řádku pod postupem k Milestone, zarovnaný s jeho levým okrajem. Nabídka tak nemění výšku podle toho, jestli se štítek vejde za text.

## Úroveň ve vybrané Immune Cell (M5-1)

- Když hráč vybere Slot s Immune Cell, uprostřed buňky se rozsvítí číslo rovné jejímu Levelu. Prázdný Slot ani žádný výběr číslo nemají; se zrušením výběru zmizí.
- Barva: zelená (`palette.levelMark`), zlatá (`palette.differentiationAvailable`), když je pro buňku dostupná Differentiation – stejná podmínka jako zlatý ◆ (`canDifferentiate` a Run neskončil).
- Jemně pulzuje (průhlednost 0,65–1 a zvětšení o 5 % za 1,6 s reálného času). Střední řez písma a malá velikost s tenkým tmavým obrysem (`statusMarkHalo`), čitelné na každém Immune Cell Type. Je to jediné číslo v buňce, takže nemusí být velké; první tučná a větší verze působila moc kresleně (dojem z hraní); trojmístná čísla jsou menší, aby se vešla do buňky. Nebere události ukazatele.
- Logika v `src/render/selectedLevelMark.ts` (testovaná), kreslení v `src/render/immuneCells.ts`. Úrovně na bojišti bez výběru a najetí zatím nezobrazujeme (rušilo by to). Od 2026-12-23 (dojem z hraní) svítí číslo už při najetí myší, stejně jako u vybrané buňky. Když je jedna buňka vybraná a myš na jiné, svítí obě.
