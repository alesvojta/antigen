# Zvuk – podrobná rozhodnutí

Podrobnosti o ozvučení (rozsah, zdroj událostí, limiter, ovládání); přehled je v [DESIGN.md](../../DESIGN.md).

## Tenký řez ozvučení (před M5)

Cíl: testování má být záživnější. Je to malý řez, ne kompletní zvuk z M5. Ambientní „mikroskopický“ loop a jemné ladění patří do M5.

### Rozsah: zvukové signály (audio cues)

Jen události s největší zpětnou vazbou:

| Signál | Kdy | Charakter |
|---|---|---|
| `pathogenDestroyed` | Pathogen zničen (přírůstek `pathogensDestroyed`) | mokré, lehce duté plesknutí se spreškou mlaskavých zrn, bez dozvuku |
| `immuneCellPlaced` | v prázdném Slotu se objevila Immune Cell | krátké nasátí, pak měkké žbluňknutí s trochou mlasknutí |
| `levelPurchased` | Immune Cell získala Level, nebo Run Upgrade další úroveň | nízké polknutí (vstřebání), bez dozvuku |
| `milestoneReached` | Level dosáhl milníku | skokový růst: tkáň se nafoukne, krátké hrdelní natažení a dávka mlasknutí |
| `differentiation` | Immune Cell se diferencovala | metamorfóza: tkáň se v kokonu napíná a trhá, končí mokrým prasknutím |
| `apoptosis` | Immune Cell zmizela ze Slotu | splasknutí: klesající bublavé zabublání |
| `mutation` | nová Mutation | něco se pohnulo v mase: nízké bublání, hrdelní dunění a slabé cvakání |
| `bossWave` | začátek Boss Wave | řev přecházející z „á“ do „ú“, sub dunění, mokrý pohyb a syčení |
| `bossDefeated` | poražený boss | velké plesknutí, klesající smrtelné zachroptění a dlouhý výdech |
| `collapse` | Run skončil Collapse | zástava srdce: tep ustane a ozve se flatline monitoru (vysoký stálý tón), pak dozní |

- Zásah Lymph Node nemá vlastní signál, ohlašuje ho srdeční tep (níže).
- Útoky a jednotlivé zásahy zvuk nemají: roje Influenzy dávají desítky zásahů za sekundu a zničení Pathogenu nese stejnou zpětnou vazbu srozumitelněji.
- Contraction zvuk nemá (hráč ho spustil sám a vidí obrazovku konce Runu).
- Začne-li Boss Wave spolu s Mutation, zazní jen `bossWave` (stejně jako hláška, viz [boss-wave.md](boss-wave.md)).
- Ve snímku s Collapse zazní jen `collapse`.

### Srdeční tep

Lymph Node má souvislý srdeční tep („lub-dub“) místo signálu pro jednotlivý zásah:

- Ozve se, jakmile Lymph Node ztratí HP. Při plném HP utichne (např. po regeneraci).
- Čím méně HP, tím rychlejší a hlasitější: tempo lineárně od 64 tepů za minutu u téměř plného HP po 150 tepů těsně před Collapse. Hlasitost rovnoměrně v dB z úrovně roje na úroveň velkých akcí (viz M5-4: mix, dřív lineárně 30–100 %).
- Ztichne při pauze a po konci Runu. V Collapse na něj navazuje flatline.
- Tempo závisí na HP, ne na rychlosti hry.
- Údery se plánují kousek dopředu podle hodin Web Audio (`HeartbeatScheduler`), aby byl rytmus pravidelný i při nerovných snímcích. Po zaseknutí (tab na pozadí) se tepy nedohánějí.
- Proč: první zásah dá zpětnou vazbu hned a tempo nese míru nebezpečí bez pohledu na HP. Jednotlivé údery na zásah by se v rojích slily v šum.

### Technika

- **Web Audio API, procedurální syntéza ve vlastním kódu** (`src/audio/`): stavební kameny `squelch` (krátká mokrá zrna úzkopásmového šumu s klesající výškou), `growl` (hrdlo tvora: pilovitý tón s drsným chvěním a dechem přes pohyblivé formanty, tedy „samohlásky“) a `splat` (tupý mokrý úder). Žádné assety ani nová závislost (jsfxr dává spíš arkádová pípnutí, která nechceme).
- **Hranice:** zvuk je vrstva jako render (ADR 0001 platí beze změny, nové ADR není potřeba). Po každém snímku si vezme malý **snímek stavu** (`AudioSnapshot`: počet zničených Pathogenů, HP Lymph Node, poslední Mutation a Boss Wave, počet poražených bossů, konec Runu, Immune Cells ve Slotech, úrovně Run Upgrades) a čistou funkcí `audioCues(previous, next)` z rozdílu vybere signály. Simulace o zvuku neví, `src/sim/` zůstává čistý.
  - Proč diff a ne události ze simulace: simulace by kvůli zvuku musela vést frontu událostí, což je herní stav navíc. Diff pokryje i akce hráče (umístění, Level) bez háčků v controlleru. Akce hráče se projeví o jeden snímek později, to je neslyšitelné.
  - Nový Run (jiný objekt `Run`) snímek jen přenastaví, nic nezazní.
- **Limiter** (`AudioLimiter`, čistá logika s reálným časem v sekundách):
  - každý signál má minimální rozestup (např. `pathogenDestroyed` 70 ms),
  - globálně nejvýš 6 současně znějících hlasů; nad limit se nový zvuk nepřehraje (důležité signály jako `bossWave` a `collapse` a seslání Abilities mají přednost a limit obcházejí),
  - limiter běží na reálném čase, takže rychlost hry 2× neznamená dvojnásobek zvuků.
- **Dozvuk:** malý vlhký prostor (podíl 15 %, 1,1 s), přidává uvěřitelnost. Dostávají ho vzácnější zvuky (`wet` v receptu). Časté zvuky (`pathogenDestroyed`, `levelPurchased`) a srdeční tep s flatline jdou bez dozvuku, jinak se roj slije v „jeskyni“.
- **Autoplay policy:** `AudioContext` vznikne až při první interakci (`pointerup`, `touchend`, `click`, `keydown`; `src/audio/unlock.ts`). Do té doby se signály zahazují.
  - **iOS (ohlášeno 2026-12-24):** zvuky se na iPadu nespustily. Přiložení prstu (`pointerdown`) tam zvuk nepovoluje, až jeho zvednutí, proto se na `pointerdown` nečeká. Každá další interakce obnoví zastavený kontext, i ve stavu `interrupted`, který Safari hlásí po přerušení systémem. Ověřeno na iPadu (2026-12-24).
  - Tichý režim zařízení hra respektuje (`navigator.audioSession` nenastavujeme na `playback`).

### Ovládání

- Tlačítko ztlumení a posuvník hlasitosti v ovládání vedle pauzy.
- Je součástí uložené hry jako UI preference `audio: { muted, volume }`. Chybějící nebo nečitelná sekce dostane výchozí hodnotu, verze uložené hry zůstává 3 (stejně jako `floatingWindows`).
- Výchozí: zvuk zapnutý, hlasitost 50 %. Prohlížeč ho stejně pustí až po první interakci.

### Charakter (rozhodnutí uživatele)

Uživatel: spíš organické zvuky než arkádové, s lehkým nádechem vesmíru a aliens.

Po prvním poslechu: `immuneCellPlaced` a `bossDefeated` byly moc „alien“ (rezonantní filtr, klouzání tónů), proto jsou teď organické. Dozvuku bylo moc. `pathogenDestroyed` byl moc kreslený (stoupající bublinka), teď zní jako prasknutí. Místo úderu na zásah je srdeční tep a Collapse je flatline. 

Po druhém poslechu (2026-12-22): „vesmírné“ byl přešlap. Vysoké klouzavé tóny s dozvukem nechceme. Alien znamená biologický horor: organické, mokré, čvachtavé zvuky, jako tvor z Vetřelce (Ridley Scott) nebo Zergové ze StarCraftu. Srdeční tep a flatline sedí. Dozvuk místy ano, protože přidává uvěřitelnost, jen ne tolik jako v první verzi (28 %, 2,2 s, na všem).

Proto jsou všechny zvuky kromě tepu a flatline postavené z mokrých zrn, hrdelního vrčení a tupých úderů. Vysoké klouzavé tóny, třpytivé akordy a FM vlnění zmizely. Hrozby (Mutation, Boss Wave, poražený boss) jsou „tvor“: hrdlo, formanty, syčení.

Poslechová stránka `audition.html` (jen pro vývoj, `pnpm dev` → `/audition.html`) přehraje každý signál zvlášť, aby se dal ladit bez hraní.

### Rozhodnutí uživatele (2026-12-22)

- **Q1 charakter:** zvuky v této podobě stačí pro tenký řez. Tep a flatline sedí. `pathogenDestroyed` pořád není úplně ono, ale zatím zůstává. Vrátíme se k němu po V1 (viz [known-issues.md](../known-issues.md)).
- **Q5 srdeční tep:** zůstává, jak je. Bije od první ztráty HP a zrychluje s klesajícím HP.
- **Q2 hlasitost** (výchozí 50 %, nejtišší `pathogenDestroyed`) a **Q3 zvuk zapnutý ve výchozím stavu:** bez námitek, platí doporučení.

## M5-4: ambientní loop

### Rozhodnutí uživatele (2026-12-22)

- **Charakter – „tělo zevnitř“:** hluboké tlumené hučení (jako pod vodou nebo v břiše), pomalé „dýchání“ tkáně (filtr se otevírá a zavírá v cyklu ~8–12 s), občas vzdálené mokré bublání nebo cvaknutí. Není to „mikroskop“ (čistý šum) ani trvalý horor. Vrčení „něčeho“ je jen v reakci na hrozbu.
- **Jemná reakce na hru:** v Boss Wave loop ztmavne a přidá nízké tušivé dunění. Při velkém počtu Pathogenů na bojišti trochu zhoustne. Po vyčištění Wave se uklidní. Ne stupňování s každou Wave.
- **Hlasitost a místo:** hluboko v pozadí, zhruba na úrovni nejtiššího signálu, má být spíš cítit než slyšet. Při pauze se ztiší na polovinu. Na Memory Tree a Run End hraje klidná verze bez reakcí, po Collapse až po doznění flatline. Řídí ho společná hlasitost a ztlumení, vlastní posuvník zatím ne (kdyby vadil, přepínač v nastavení panelu).

### Technika (rozhodnutí)

- Stejná hranice jako u signálů: loop čte stav (`AudioSnapshot` rozšířený o intenzitu: Boss Wave probíhá, počet Pathogenů na bojišti, obrazovka, pauza) a čistá funkce z něj spočítá cílové parametry (hlasitost, jas filtru, příměs dunění). Engine k nim parametry plynule dotahuje (sekundy, ne skokem). Simulace o zvuku neví.
- Syntéza bez assetů: filtrovaný hnědý šum a nízké oscilátory s pomalým LFO, náhodné vzdálené bublání plánované na hodinách Web Audio (náhoda mimo simulaci je v pořádku, zvuk je prezentační vrstva).
- Loop nejde přes limiter signálů (je trvalý) a nemá dozvuk navíc.

### Technika (skutečné hodnoty)

- **Soubory:** `src/audio/ambience.ts` (čistá logika s testy: `ambienceTarget`, `RandomEventScheduler`), `src/audio/melody.ts` (čistá logika s testy: `melodyMood`, `MelodyScheduler`), `src/audio/ambienceSynth.ts` (Web Audio, úrovně vrstev `AMBIENCE_MIX`), `AudioEngine.setAmbience(cíl, mód melodie)` v `engine.ts`, napojení v `attachAudio` (`index.ts`), poslech v `audition.html` (sekce Ambient loop: přepínač melodie, posuvníky úrovní vrstev 0–3× s výpisem řádku `AMBIENCE_MIX` k přepsání do kódu). `AudioSnapshot` nese navíc `pathogensOnBattlefield` a `bossOnBattlefield`, `GameController.nextRunWaiting` říká, že je otevřený Memory Tree.
- **Cílové parametry** (`ambienceTarget`, vše 0–1): hlasitost, jas filtru, zhoustnutí, dunění.
  - Run: zhoustnutí `1 − e^(−Pathogeny/50)` (10 → 0,18, 50 → 0,63, 150 → 0,95). Boss na bojišti (ne číslo Wave, takže po porážce bosse se loop hned uklidní): jas 0,45 a dunění 1. Pauza: hlasitost 0,5.
  - Memory Tree a Run End: klidná verze (1 / 1 / 0 / 0), bez pauzy a reakcí.
  - Collapse: ticho po dobu flatline (`soundRecipes.collapse.duration`, 3,2 s), pak se hlasitost vrací kvadraticky (pomalý náběh) 8 s. Čas od Collapse počítá `attachAudio` z reálných sekund snímků, platí na každé obrazovce.
- **Plynulost:** `setTargetAtTime` s časovou konstantou hlasitost 1,2 s (ztišení na 0 při Collapse 0,25 s), jas 2,5 s, zhoustnutí 3 s, dunění 2,5 s. Automatizace se přidává jen při změně cíle nad 0,005.
- **Tónina:** H. Hučení leží na F#1 (kvinta) a H1 (prima), melodie hraje H aiolskou, v Boss Wave H frygickou (malá sekunda C).
- **Syntéza** (úrovně vrstev `AMBIENCE_MIX`: hučení 2, šum 0,7, bublání 10, melodie 0,2; mix doladil uživatel poslechem 2026-12-22):
  - Hučení: dvě sinusovky 46,25 a 46,6 Hz (F#1, zázněje 0,35 Hz) po 0,3 a trojúhelník 61,74 Hz (H1) 0,08, přes lowpass 140 Hz.
  - Šum (jen „hmota“ pod hučením): 6 s smyčka hnědého šumu (konce srovnané, smyčka necvaká) přes lowpass (Q 0,5) s mezní frekvencí `(60 + 70 × jas) × (1 + 0,2 × zhoustnutí)` Hz, tedy 130 Hz v klidu a ~92 Hz v Boss Wave, úroveň 0,3 (dřív 1 a 320 Hz).
  - Dýchání: dvě LFO s periodou 10 s a 23 s (náhodná fáze) na hlasitost hučení a šumu (±14 a ±7 %) a mezní frekvenci šumu (±25 a ±12 Hz). Jejich součet se nikdy přesně neopakuje.
  - Zhoustnutí: druhá tónová vrstva o oktávu výš, dvě sinusovky 92,5 a 92,9 Hz (F#2) po 0,14 přes lowpass 220 Hz, úroveň `× zhoustnutí`. Dýchání zrychlí až 1,8× a prohloubí až 1,5× (`1 + 0,8 × zhoustnutí`, `1 + 0,5 × zhoustnutí`). Častější bublání. Pásmový šum 320 Hz je pryč (zněl jako vítr).
  - Bublání: střední rozestup 4 s v klidu (2–6 s) až 1,5 s při plném zhoustnutí (rozptyl 0,5–1,5×). 80 % bublání (`squelch` 3–6 zrn, 160–600 Hz, Q 3,5), 20 % cvaknutí (`squelch` 1–2 krátká zrna 0,9–1,8 kHz). Vše přes lowpass 2 kHz. Úroveň 6 (dřív 0,3): úzká zrna nesou málo energie, při 0,3 byla bublání ~38 dB pod `pathogenDestroyed`, teď ~20 dB.
  - Melodie: tón je sinus + trojúhelník 0,12, vibrato 4,6 Hz ±4 centy, lowpass 1,4 kHz. Obálka: náběh 0,6 s lineárně, pak pozvolna klesá na 75 % (časová konstanta třetina délky tónu), release s časovou konstantou 0,9 s (doznívá ~4 s). Dozvuk: zpětnovazební delay 0,43 s, zpětná vazba 0,42 přes lowpass 1,1 kHz (každé opakování tmavší), vlhký podíl 0,55. Jde přes hlasitost loopu (pauza ji ztiší, Collapse umlčí), ne přes dozvuk signálů.
  - Dunění: sinus 34 Hz pulzující 0,6 Hz a každých ~6 s vzdálené vrčení (`growl` 38–46 Hz, náběh 1,4 s, doznění 3 s), vše přes lowpass 320 Hz.
- **Melodie** (`MelodyScheduler`, náhoda z injektovaného generátoru, ve hře `Math.random`): náhodná procházka po stupních, 55 % krok o 1, 25 % o 2, 20 % skok o 3–5, na okraji rozsahu se otočí. Fráze začíná na primě, tercii, kvintě nebo oktávě, tóny ve frázi navazují (další začíná, když předchozí končí, release přesahuje).
  - Run (`calm`): H aiolská A2–A4 (110–440 Hz), fráze 3–6 tónů, tóny 1,5–4 s, ticho mezi frázemi 6–12 s.
  - Boss na bojišti (`dread`): H frygická G2–H3 (98–247 Hz), začíná na H, C nebo F#, fráze 3–5 tónů, tóny 2–4 s, ticho 5–10 s.
  - Memory Tree a Run End (`still`): jako Run, ale fráze 3–4 tóny, tóny 2–4 s, ticho 11–18 s.
  - Pauza melodii nemění (ztiší ji hlasitost loopu). Při nulové hlasitosti loopu (po Collapse) nehraje, po návratu začne novou frázi. Po zapnutí nebo zaseknutí čeká půl ticha a začne novou frází, nic nedohání. Změna módu platí od dalšího tónu (nová fráze).
- **Úroveň:** plná hlasitost loopu 0,08 do skupiny `ambience` (od M5-4: mix, se zesílením 1 a duckingem; za ní hlasitost, ztlumení a limiter masteru, mimo limiter signálů a dozvuk). Změřeno offline (OfflineAudioContext, 50 s), RMS nad 150 Hz / bez filtru:
  - Celek: klid 0,008 / 0,027 (dřív 0,013 nad 150 Hz), plné zhoustnutí 0,010 / 0,030, Boss Wave 0,007 / 0,035. Nejhlasitější 0,5 s okno nad 150 Hz 0,013–0,015.
  - Vrstvy v klidu nad 150 Hz: hučení 0,003 (při plném zhoustnutí 0,006), šum 0,002, melodie 0,005 (nejhlasitější 0,5 s okno 0,012), bublání špička 0,023.
  - Pro srovnání `pathogenDestroyed`: RMS 0,023–0,029 během svých 0,2 s, špička 0,25–0,33. Melodie je tedy zhruba 6 dB pod nejtišším signálem, bublání ve špičce ~20 dB. Většina energie loopu (hučení) je pod 100 Hz, ta je spíš cítit.
- **Plánování:** bublání, vrčení i tóny melodie se plánují 0,2 s dopředu podle hodin Web Audio, z volání každý snímek (`RandomEventScheduler`, `MelodyScheduler`). Na tabu na pozadí snímky stojí, takže se nic nehromadí, a po zaseknutí se zmeškané události nedohánějí. Ztlumený nebo neběžící kontext nic neplánuje. Uzly loopu vzniknou s `AudioContext` při první interakci.

### Po prvním poslechu loopu (2026-12-22)

Uživatel: hluboké hučení se líbí. Hnědý šum připomíná vítr. Bublání ani cvaknutí skoro neslyší. Chce nenápadnou melodii.

- **Šum ustupuje:** základní vrstva šumu se hodně ztlumí a ztmavne, aby z ní zůstala jen „hmota“ pod hučením, ne vítr. Zhoustnutí při roji Pathogenů už nestojí na pásmovém šumu (také zněl jako vítr). Nese ho druhá tónová vrstva v hučení, rychlejší dýchání a častější bublání.
- **Bublání slyšitelné:** hlasitější a méně tlumené. Pořád vzdálené, ale rozeznatelné, aby dávalo pocit živé tkáně.
- **Melodie:** řídká, pomalá, generativní (náhodná procházka po tónech temné modální stupnice, kterou nastaví seedovaný generátor mimo simulaci). Měkký tón s pomalým náběhem a delším dozvukem, nízko až středně (zhruba 110–440 Hz). Mezi tóny jsou dlouhé pauzy a fráze s tichem mezi nimi. Je to podkres, ne písnička. V Boss Wave přejde do tísnivějšího modu, na Memory Tree a Run End hraje klidně.

## M5-4: signály Abilities

### Rozhodnutí

Abilities jsou nejsilnější akce hráče, takže dostávají výraznější signál než běžná zpětná vazba. Hrají v jazyce dosavadních zvuků: organické, mokré, tělesné, bez arkádových pípnutí a vysokých klouzavých tónů.

| Signál | Kdy | Charakter |
|---|---|---|
| `feverCast` | seslání Fever | tělo se rozpálí: hluboký vzdouvající se nádech a příval krve (šum a nízký tón stoupající ~1 s), na vrcholu tlumený horký výdech |
| `inflammationCast` | seslání Inflammation | otok: 2–3 tlakové pulzy, každý silnější, tkáň se napíná (mokré natažení), dozní tupým tepáním |
| `vaccinationCast` | seslání Vaccination | vpich: krátké ostré píchnutí (jediný „čistší“ zvuk, připomíná jehlu), pak mokré vstříknutí a pomalé vstřebání |

- **Konec účinku Fever a Inflammation zvuk nemá** (rozhodnutí uživatele po poslechu, 2026-12-22): konec je vidět na liště Abilities i na bojišti, signál by byl jen další zvuk navíc.
- Signály seslání obcházejí limiter (stejně jako `bossWave`): seslání je vzácná akce hráče a nesmí se ztratit v roji.
- Zdroj je stejný jako u ostatních signálů: diff snímku stavu (Ability začala působit, účinek skončil). Simulace o zvuku neví.
- Během Fever a Inflammation se loop nemění. Na bojišti je účinek vidět a další změna zvuku by se tloukla s reakcí na bosse a roj.

### Technika

- **Soubory:** `src/audio/cues.ts` (detekce, testy v `cues.test.ts`), `src/audio/limiter.ts` (`cueLimiterOptions`, nastavení limiteru hry přesunuté sem z `engine.ts`, test v `limiter.test.ts`), `src/audio/sounds.ts` (recepty). Poslechová stránka je ukáže sama (tlačítka podle `audioCueIds`).
- **Detekce:** `AudioSnapshot` nese navíc `abilities` (pro každou odemčenou Ability zbývající nabíjení, kopie). Seslání = nabíjení vzrostlo oproti minulému snímku. Platí pro všechny tři Abilities, i pro Vaccination, která účinek nemá. Nabíjení jinak jen klesá, takže jiný důvod růstu není. Nový Run (jiný objekt `Run`) nic nespustí a ve snímku s Collapse zazní jen `collapse`.
- **Limiter:** `feverCast`, `inflammationCast` a `vaccinationCast` jsou v `priority` (jako `bossWave`).
- **Recepty:**
  - `feverCast` (1,5 s, dozvuk): lowpass šum otevírající se 180 → 1300 Hz a trojúhelník 48 → 82 Hz, oba nabíhají ~0,9 s (nádech, příval krve), pod tím nízká mokrá zrna. Na vrcholu (0,92 s) dechový `growl` 58 → 46 Hz s formanty „á → ó“ a tmavnoucí šum: tlumený horký výdech.
  - `inflammationCast` (1,8 s, dozvuk): tři tlakové pulzy po 0,32 s (sinus 72 → 44 Hz a lowpass šum, sílící 0,24 / 0,32 / 0,42), pod nimi pomalý `growl` 44 → 60 Hz s otevírajícími se formanty a mokrá zrna (napínání tkáně). Dozní dvěma tupými údery (1,12 a 1,45 s).
  - `vaccinationCast` (1,2 s, dozvuk): píchnutí 20 ms (highpass šum nad 4,5 kHz a sinus 2,3 kHz na 35 ms), pak mokré vstříknutí (pásmový šum 450 → 1300 Hz a zrna) a pomalé vstřebání (sinus 130 → 75 Hz a tmavnoucí šum).
- **Úrovně** (OfflineAudioContext, průměr 8 renderů, bez dozvuku a masteru; nejhlasitější 100 ms okno nad 150 Hz / bez filtru):
  - `feverCast` 0,043 / 0,116, `inflammationCast` 0,034 / 0,107, `vaccinationCast` 0,046 / 0,055 (špička píchnutí 0,19).
  - Pro srovnání: `milestoneReached` 0,043 / 0,065, `differentiation` 0,023 / 0,026, `levelPurchased` 0,041 / 0,048, `pathogenDestroyed` 0,031 / 0,033, `bossWave` 0,033 / 0,182.
  - Seslání tedy nad 150 Hz leží mezi `differentiation` a `milestoneReached`. Fever a Inflammation mají navíc silný spodek pod 150 Hz (jako `bossWave`), takže na sluchátkách jsou cítit víc.

## M5-4: mix

### Rozhodnutí

- **Hierarchie hlasitosti** (od nejhlasitějšího):
  1. kritické: `collapse`, `bossWave`, `bossDefeated`,
  2. velké akce: seslání Abilities, `differentiation`, `milestoneReached`, `mutation`,
  3. běžné akce hráče: `immuneCellPlaced`, `levelPurchased`, `apoptosis`,
  4. roj: `pathogenDestroyed`,
  5. pozadí: ambientní loop.
  Srdeční tep stoupá s klesajícím HP z úrovně 4 až na úroveň 2. Těsně před Collapse má být slyšet přes všechno kromě kritických.
- **Skupiny (busy):** každá úroveň má vlastní zesílení na jednom místě (`AUDIO_MIX`), recepty si drží jen vnitřní tvar. Ladí se po skupinách, ne po jednotlivých zvucích.
- **Řidnutí roje:** když `pathogenDestroyed` zní hustě za sebou, každé další je tišší (podle počtu za poslední ~0,5 s) a po utišení se hlasitost vrátí. Roj Influenzy tak zní jako hustý déšť, ne jako kulomet. Limiter s rozestupem 70 ms zůstává.
- **Ztišení pozadí (ducking):** kritické signály a seslání Abilities ztiší loop asi o 6 dB po dobu svého trvání a pak ho plynule vrátí. Velký moment tak vynikne bez zvyšování celkové hlasitosti.
- **Ochrana proti přebuzení:** na masteru je kompresor nebo limiter, který zachytí špičky při souběhu (boss a roj a tep), aby zvuk nepraskal.
- **Ladění uchem:** na poslechové stránce jsou posuvníky skupin a scénáře (klid, roj, Boss Wave, nízké HP), které pustí reprezentativní směs. Uživatel vyladí hodnoty a pošle řádek `AUDIO_MIX`.

### Technika

- **Soubory:** `src/audio/mix.ts` (čistá logika s testy v `mix.test.ts`: `AUDIO_MIX`, `cueGroup`, `ducksAmbience`, `swarmThinningDb`, `SwarmThinning`, `AmbienceDucking`, parametry `AMBIENCE_DUCKING` a `MASTER_LIMITER`), `src/audio/mixer.ts` (`AudioMixer`: graf Web Audio se skupinami, dozvukem, duckingem, hlasitostí a limiterem, běží i na OfflineAudioContext pro měření), `src/audio/heartbeat.ts` (úroveň tepu), poslech v `audition.html` (sekce Mix). `AudioEngine` si graf staví přes `AudioMixer` a nově má `setMix`.
- **Skupiny a výchozí `AUDIO_MIX`:** `critical` 2,8, `major` 2, `action` 1, `swarm` 0,75 (původně 1), `heartbeat` 1,65, `ambience` 1. Přiřazení signálů podle hierarchie výše (`cueGroup`, test hlídá, že každý signál má skupinu). Každá skupina má suchou a vlhkou sběrnici se stejným zesílením (`wet` recepty jdou přes dozvuk jako dřív). Loop jde přes `ambience` a uzel duckingu do masteru, `AMBIENCE_MIX` uvnitř dál míchá vrstvy loopu a jeho úroveň je stejná jako před mixem.
- **Proč tyto hodnoty:** dno je dané loopem (`ambience` 1, vyladil uživatel) a rojem nad ním, ten zůstal na 1. Skupiny nad ním jsou zesílené, aby mezi sousedními úrovněmi bylo 3–5 dB. Celek je tedy u velkých momentů hlasitější než dřív (kritické o ~9 dB, velké akce o 6 dB), běžné akce a roj zůstaly.
- **Úpravy receptů** (jen signály zjevně mimo svou úroveň, tvar beze změny, všechny `peak` jednoho receptu stejným poměrem): `mutation` ×2 (+6 dB, byl ~9 dB pod svou skupinou a tišší než `pathogenDestroyed`), `differentiation` ×1,33 (+2,5 dB), `immuneCellPlaced` ×0,7 (−3 dB, byl hlasitější než všechny kritické signály), `collapse` 0,11 → 0,08 (−2,8 dB, stálý tón 960 Hz v nejcitlivějším pásmu sluchu byl ~6 dB nad ostatními kritickými).
- **Změřené úrovně** (OfflineAudioContext v Chromiu, přes `AudioMixer` s výchozím `AUDIO_MIX` včetně dozvuku, odběr před hlasitostí a limiterem; nejhlasitější okno 100 ms, průměr 8 renderů, tep 4, loop 2 × 40 s):

  | Úroveň | Signál | nad 150 Hz | bez filtru |
  |---|---|---|---|
  | kritické (~−18,6) | `collapse` | −15,9 dB | −16,0 dB |
  | | `bossWave` | −20,5 dB | −5,8 dB |
  | | `bossDefeated` | −19,5 dB | −18,7 dB |
  | velké akce (~−22,7) | `vaccinationCast` | −20,7 dB | −19,1 dB |
  | | `feverCast` | −21,0 dB | −12,8 dB |
  | | `milestoneReached` | −21,3 dB | −17,7 dB |
  | | `inflammationCast` | −23,4 dB | −13,3 dB |
  | | `differentiation` | −24,6 dB | −24,5 dB |
  | | `mutation` | −25,0 dB | −25,8 dB |
  | běžné akce (~−25,9) | `immuneCellPlaced` | −24,5 dB | −25,2 dB |
  | | `apoptosis` | −25,4 dB | −24,9 dB |
  | | `levelPurchased` | −27,8 dB | −26,4 dB |
  | roj | `pathogenDestroyed` | −30,6 dB | −29,7 dB |
  | | roj 15/s (přes limiter a řidnutí) | −31,0 dB | −29,8 dB |
  | tep | 95 % HP | −29,5 dB | −20,6 dB |
  | | 50 % HP | −26,1 dB | −17,1 dB |
  | | 5 % HP | −21,0 dB | −13,6 dB |
  | pozadí | loop v klidu (RMS) | −32,1 dB (−37,1) | −20,8 dB (−25,4) |
  | | loop v Boss Wave (RMS) | −33,5 dB (−38,2) | −20,1 dB (−24,8) |

  Kroky mezi úrovněmi nad 150 Hz: kritické → velké akce 4,1 dB, → běžné akce 3,2 dB, → roj 4,7 dB, → loop 6,5 dB (RMS loopu, je souvislý). Tep jde od úrovně roje (95 % HP) přes běžné akce (50 %) po velké akce (5 %). Bez filtru vyčnívají `bossWave`, seslání Fever a Inflammation, tep a hučení loopu silným spodkem pod 150 Hz, ten je spíš cítit (sluchátka) a na reproduktorech notebooku skoro zmizí.
- **Tep:** `heartbeat()` vrací úroveň rovnoměrně v dB, od −8,2 dB (téměř plné HP) po 0 dB (těsně před Collapse), skupina `heartbeat` 1,65 (+4,4 dB) ji posune na úrovně roje až velkých akcí. Tempo beze změny.
- **Řidnutí roje:** útlum `pathogenDestroyed` podle počtu přehraných (po limiteru) za posledních 0,5 s reálného času včetně tohoto: −3 dB na zdvojnásobení (1 → 0 dB, 2 → −3, 4 → −6, 8 a víc → −9 dB). Celkový výkon roje tak zůstává zhruba stejný jako u jednoho zvuku (měřeno: roj 15/s −31,0 dB proti jednomu −30,6 dB). Každé přehrání dostane vlastní GainNode.
- **Ducking:** `critical` a seslání Abilities ztiší skupinu `ambience` o 6 dB (`setTargetAtTime`: náběh s časovou konstantou 0,027 s, tedy ~80 ms, návrat 0,5 s, tedy ~1,5 s) a drží po dobu `duration` receptu. Překryvy se nesčítají, platí nejpozdější konec držení (`AmbienceDucking`). Změřeno offline na stálém tónu: −6 dB, po 50 ms −5,4 dB, po 100 ms −5,9 dB, drží 2,8 s (`bossWave`), za 1,5 s zpět na −0,2 dB.
- **Limiter na masteru** (`MASTER_LIMITER`, za hlasitostí): DynamicsCompressorNode s thresholdem −6 dBFS, kolenem 3 dB, ratio 20, attack 3 ms, release 0,25 s (dřív kompresor −14 dB, ratio 4, koleno 30 dB, který ubíral už od ~−29 dBFS). Prohlížeč k němu sám přidává makeup gain (+2,9 dB), za limiterem ho vrací zpět trim −2,9 dB. Pod thresholdem je tak průhledný (malý signál: dřív +0,6 dB, teď 0 dB, loop tedy zní stejně) a strop výstupu je kolem −6 dBFS. Ověřeno offline (`limiter.reduction` každých 10 ms, bez první sekundy, kdy kompresor po vzniku dobíhá z plného útlumu):
  - běžné hraní (loop se zhoustnutím, tep na 70 % HP, roj ~6/s, občas Level, umístění, milník a Mutation), 20 s: při hlasitosti 50 % i 100 % útlum nejvýš 0,8 dB, nad 1 dB 0 % času, výstup nejvýš −17,1 / −5,1 dBFS,
  - zátěž (loop v Boss Wave, `bossWave`, roj 15/s, tep na 15 % HP, všechna tři seslání, milník, Level, Differentiation, poražený boss a Mutation), 10 s: při 50 % bez zásahu (výstup −11,8 dBFS), při 100 % vstup do limiteru +0,4 dBFS, výstup nejvýš −3,7 dBFS, útlum nejvýš 4,2 dB (nad 1 dB 69 % času, nad 3 dB 7 %).
- **Poslech:** sekce Mix v `audition.html`: posuvníky skupin 0–3× výchozí hodnoty (živě přes `AudioEngine.setMix`, u každé změna v dB) s výpisem řádku `export const AUDIO_MIX: AudioMix = { … };` k vložení do `mix.ts`. Scénáře hrají dokola, dokud se nezastaví: klid (loop, občas Level a umístění), roj (`pathogenDestroyed` 8–15/s), Boss Wave (`bossWave` a po něm `bossDefeated` každých 9 s, roj, loop s bossem), nízké HP (tep na 15 % HP a roj), velký moment (seslání Fever každých 6 s v roji, tep na 50 %, občas milník).


### Po poslechu (2026-12-23)

Uživatel: mix je dobrý. Výchozí `AUDIO_MIX` zůstává beze změny. M5-4 je hotové.

Z dalšího hraní (2026-12-23): `pathogenDestroyed` o 25 % tišší, skupina `swarm` 1 → 0,75 (−2,5 dB). Hodnoty roje v tabulkách výše jsou z doby před změnou. Zvuk je také o něco dutější: tlumenější náběh (lowpass od 1700 místo 2400 Hz), zrna do 1700 Hz a krátká rezonance kolem 340 → 240 Hz jako prasklá dutina.
