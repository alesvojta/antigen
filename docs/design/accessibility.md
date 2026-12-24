# Přístupnost a nastavení – podrobná rozhodnutí

Minimální velikost písma, zápis čísel, klávesnice v nabídce Slotu a nápovědy bez najetí myší (M5-2). Přehled je v [DESIGN.md](../../DESIGN.md). Paleta ověřená na deuteranopii je zvlášť.

## Minimální velikost písma 12 px

- Žádné písmo v HTML UI nemá spočítanou velikost pod 12 px. Kořen má 16 px, nejmenší velikost ve `styles.css` je proto `0.75rem`. Velikosti v `em` se počítají z rodiče, který je dost velký (hláška, karta Welcome back).
- Kde se text po zvětšení nevešel, upravila se šířka nebo odsazení, ne písmo. Tlačítka lišty Abilities jsou širší (5,4rem místo 4,4rem), aby se celý vešel „Inflammation“.
- Pixi text na bojišti (jen číslo Levelu ve vybrané buňce a v buňce pod kurzorem) má stejné minimum od M5-5: když by po zmenšení bojiště vyšel pod 12 px, zvětší se.
- Ověřuje se Playwrightem: v několika stavech (Memory Tree, Run, nabídka Slotu, Immunopedie, otevřená nápověda; CS i EN, 1440×900 i 420×860) se projde celý DOM a hlídá se spočítaná velikost písma.

## Zápis čísel

- Přepínač v okně Nastavení pod jazykem: dvě tlačítka s ukázkou téhož čísla, „1,2K“ a „1,2e3“ (s desetinným oddělovačem jazyka). Ukázka říká víc než slovo „suffixy“. Plný název nese `aria-label` a `title`.
- Volba platí všude, kde se čísla píšou přes `formatNumber`/`formatStat`. Formátovač si ji čte sám (`getNumberNotation()`, stejně jako jazyk), volající se nemění. Explicitní zápis v parametru má přednost.
- Ukládá se v uložené hře jako `numberNotation`, stejně jako zvuk ([audio.md](audio.md), Ovládání): chybějící nebo nečitelná hodnota znamená výchozí suffixy, verze uložené hry se nemění.

## Klávesnice do nedostupného typu ve Slotu

- Typ imunitní buňky, na který nestačí ATP, má v nabídce Slotu `aria-disabled="true"` místo `disabled`. Dá se na něj dostat tabulátorem, klik ani Enter nic neudělají. Vypadá stejně jako vypnuté tlačítko.
- Důvod čte čtečka jako popis (`aria-describedby`): „Nedostatek ATP: chybí 13“. Cenu má tlačítko už v názvu.
- Fokus na nedostupném typu ukáže náhled jeho dosahu, stejně jako najetí myší.

## Nápovědy bez najetí myší

- `title` nefunguje na dotyk ani z klávesnice. Kde nese informaci, která jinde vidět není, nahradila ho sdílená komponenta `Hint`: zaměřitelný cíl a malý popisek pod ním (nebo nad ním, když se dolů nevejde), vždy uvnitř okna.
- Otevře se najetím myší, fokusem z klávesnice a ťuknutím či kliknutím. Ťuknutí přepíná, klik na nápovědu otevřenou najetím ji připíchne. Zavře ji Escape (nabídka Slotu kolem zůstane otevřená), ťuknutí jinam nebo odchod fokusu. Text dostane čtečka jako popis cíle.
- Cíl nápovědy nesmí ležet uvnitř jiného tlačítka. Kde je kolem tlačítko, nápověda stojí vedle něj.
- Nápovědou se staly:
  - nadpis Rezistence (vysvětlení Mutation),
  - ukazatele Resistance (který Damage Type ikona znamená a o kolik se změnila),
  - štítek prezentace antigenu v nabídce Slotu,
  - ▲ růstu Resistance v okně Poškození,
  - nové „?“ v rohu každé volby Differentiation: popis typu a vše, co dřív bylo v `title` ikon statistik a synergií. Ťuknutí na samotnou volbu ji rovnou vybere, proto podrobnosti potřebují vlastní cíl.
- Beze změny zůstaly `title`, které jen opakují viditelný text nebo `aria-label` (tlačítka ovládání, zavření, Abilities, okna), a tyto případy:
  - Řádek v přehledu imunitních buněk: ťuknutí otevře nabídku Slotu, která ukazuje Lokalitu s bonusem i volbu Differentiation. Čtečka má obojí v názvu řádku.
  - Položky hlášky Mutation: hláška zmizí sama a čtečka má popisky.
  - Tlačítko Apoptosis: potvrzovací krok ukazuje vrácené ATP.
  - Neobjevená hesla Immunopedie: „???“ mluví samo za sebe.

## Paleta a barvoslepost (M5-2)

- Ověřeno simulací (Machado 2009, deuteranopie, protanopie, tritanopie) a CIEDE2000 na 70 dvojicích barev, které nesou význam. Damage Types používají barvy Okabe-Ito a každý má vlastní tvar ikony.
- Jediná dvojice rozlišená jen barvou byla Fever (okraj bojiště) a Inflammation (záře kolem Lymph Node), při deuteranopii ΔE 5. **Rozhodnutí:** Fever je jantarová (`palette.fever` `#f9b04e`, tlačítko `--fever` `#f5a04e`), ΔE při deuteranopii 11.
- Ikona Neutral je světlejší (`#c3ced9`), aby se při deuteranopii víc lišila od Chemical.
- Ostatní blízké dvojice (Macrophage a M1, rodina B Cell, Macrophage a Dendritic Cell) odliší tvar. Barvy zůstávají.

## Úpravy UI z hraní (po M5-3)

- **Nastavení za ikonou:** v hlavičce pravého panelu je jen řádek s názvem hry a na jeho konci ikonové tlačítko ozubeného kola (`aria-expanded`). Pod názvem otevře blok se zvukem, jazykem a zápisem čísel, každý s popiskem. Ve výchozím stavu je blok sbalený a stav se neukládá: nastavení se mění zřídka a řada ovládání vedle názvu působila neuklizeně. (Nahrazeno oknem, viz níže.)
- **Okno Nastavení (2026-12-23):** ozubené kolo otevře kartu uprostřed ztmaveného bojiště, stejnou jako „Vítej zpět“, nad Runem i Memory Tree. Obsahuje zvuk, jazyk, zápis čísel a zaškrtávátka „Přehled patogenů“ a „Přehled poškození“, která okna nad bojištěm úplně skryjí nebo ukážou.
  - Zaškrtávátko se objeví, až když je okno k dispozici: legenda Pathogenů od prvního Runu, přehled poškození až s Mutation (`settingsView.ts`). Volba se ukládá u okna (`floatingWindows.*.visible`); starší uložená hra okna ukazuje, verze se nemění.
  - „Pozice oken: Obnovit“ vrátí přesunutá okna na výchozí místo; sbalení a skrytí se nemění. Když jsou okna na místě, je tlačítko vypnuté.
  - Otevřené Nastavení pozastaví Run a po zavření vrátí předchozí stav pauzy, stejně jako Immunopedie. Otevřené je vždy jen jedno z nich. Zavře se tlačítkem, ozubeným kolem, Escape nebo klikem vedle karty.
- **Memory Tree v záložkách:** větve Innate / Adaptive / Body jsou záložky ve stejném stylu jako v okně Poškození (sdílená třída `.text-tabs`), aby se nemuselo scrollovat. Ukazují se jen odhalené větve. Když je odhalená jen jedna, záložky nejsou vidět. Výchozí je první záložka, ve které jde něco koupit. Po koupi se záložka nepřepne. Záložka s koupitelnými Adaptations má značku s jejich počtem, jinak by je hráč ve skryté záložce přehlédl. Ovládání odpovídá ARIA tabs (šipky, Home/End). Výšku karty podle nejdelší větve nesrovnáváme, protože Body je tak dlouhá, že by tlačítko New Run odsunula pod okraj. Overlay je proto zarovnaný nahoru a hlavička se při přepnutí záložky neposune. Logika je v `adaptationView.ts` (`memoryTreeTabs`, `defaultMemoryTreeTab`).
- **Retreat → Contraction (cz: Útlum):** „Ústup“ k buňkám nesedí, protože buňky neustupují. Contraction je fáze imunitní odpovědi po boji, kdy zaniknou efektorové buňky a zůstanou paměťové. Ve hře po ní zůstane Memory. Tlačítko má nápovědu, že Run skončí se stejnou Memory Payout jako při Collapse. Důvod konce Runu se neukládá, takže uložená hra se nemění.

## Tablet a pravé tlačítko (dojmy z hraní po M5-5, 2026-12-23)

- **Dvojité ťuknutí nepřibližuje:** `touch-action: manipulation` na všech prvcích. Safari na iPadu Mini přesto přibližovalo (ohlášeno 2026-12-23), proto `src/ui/doubleTapZoom.ts` u druhého rychlého ťuknutí zruší výchozí akci prohlížeče a klik pošle samo, takže rychlé ťukání na tlačítka platí celé. Pole formulářů mají výchozí chování. Ověřeno na iPadu Mini (2026-12-23). Posouvání a přiblížení dvěma prsty zůstává kvůli přístupnosti.
- **Obrazovka nezhasne během Runu:** Screen Wake Lock API (`src/game/screenWakeLock.ts`). Zámek platí jen v běžícím Runu. Při pauze, po Run End a v Memory Tree smí zařízení usnout. Prohlížeč zámek při skrytí stránky zruší, proto se o něj žádá znovu po návratu a při ťuknutí. Funguje jen přes HTTPS (nebo na localhost), kde API chybí, zůstává chování zařízení. Ověřeno na iPadu Mini (2026-12-23).
- **Pravé tlačítko myši ve hře nic nedělá** (`src/ui/rightButton.ts`): žádná nabídka prohlížeče a žádný výběr Slotu (Pixi bral pravý klik jako ťuknutí). Výjimkou je nabídka v textových polích Zálohy, aby šla uložená hra vložit.
- **Instalace na plochu (2026-12-24):** `public/manifest.webmanifest` umožní hru v Chromu na tabletu nainstalovat a spouštět přes celou obrazovku (`display: fullscreen`).
  - Orientace je `landscape` (z hraní 2026-12-24, původně `any`), aby se hra hrála vždy stejně. Platí jen pro nainstalovanou hru v prohlížeči, který pole `orientation` podporuje; v záložce se stránka dál otáčí a rozvržení na výšku proto zůstává.
  - Pole `id` chybí schválně: vztahuje se ke kořeni domény a hra by se mohla plést s jinou aplikací na stejné adrese.
  - Service worker není schválně: pro instalaci v Chromu není nutný a mohl by držet starou verzi.
  - `icon-maskable-512.png` má motiv zmenšený do středového kruhu o průměru 80 % a pozadí až do krajů, aby ho Android mohl oříznout.
- **Tažení dolů hru neobnoví (2026-12-24):** `overscroll-behavior: none` na stránce vypíná obnovení tažením v Chromu, jinak by se omylem ztratil rozehraný Run.
- **Nabídka Slotu na úzkém bojišti (2026-12-24):** když se vedle Slotu nevejde ani nejužší nabídka, posune se zpět přes Slot, aby ji okraj neuřízl (`slotMenuLayout.ts`).
