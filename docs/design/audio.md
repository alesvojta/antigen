# Zvuk – podrobná rozhodnutí

Podrobnosti o ozvučení (rozsah, zdroj událostí, limiter, ovládání); přehled je v [DESIGN.md](../../DESIGN.md).

## Tenký řez ozvučení (před M5)

Cíl: testování má být záživnější. Je to malý řez, ne kompletní zvuk z M5. Ambientní „mikroskopický“ loop a jemné ladění patří do M5.

### Rozsah: zvukové signály (audio cues)

Jen události s největší zpětnou vazbou:

| Signál | Kdy | Charakter |
|---|---|---|
| `pathogenDestroyed` | Pathogen zničen (přírůstek `pathogensDestroyed`) | mokré plesknutí se spreškou mlaskavých zrn, bez dozvuku |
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
- Čím méně HP, tím rychlejší a hlasitější: lineárně od 64 tepů za minutu a 30 % hlasitosti u téměř plného HP po 150 tepů a plnou hlasitost těsně před Collapse.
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
  - globálně nejvýš 6 současně znějících hlasů; nad limit se nový zvuk nepřehraje (důležité signály jako `bossWave` a `collapse` mají přednost a limit obcházejí),
  - limiter běží na reálném čase, takže rychlost hry 2× neznamená dvojnásobek zvuků.
- **Dozvuk:** malý vlhký prostor (podíl 15 %, 1,1 s), přidává uvěřitelnost. Dostávají ho vzácnější zvuky (`wet` v receptu). Časté zvuky (`pathogenDestroyed`, `levelPurchased`) a srdeční tep s flatline jdou bez dozvuku, jinak se roj slije v „jeskyni“.
- **Autoplay policy:** `AudioContext` vznikne až při první interakci (pointerdown, keydown). Do té doby se signály zahazují.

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
