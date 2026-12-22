# Offline Gain a záloha uložené hry

Rozhodnuto v M3 (2026-12-22). Shrnutí v [DESIGN.md](../../DESIGN.md), sekce Offline Gain a Technika.

## Offline Gain

### Tempo nejlepšího Runu

- MetaProgress má nové pole `bestMemoryPerMinute`: nejvyšší tempo Memory ze všech dokončených Runů.
- Tempo Runu je `memoryPayout / (waveReached × délka Wave v minutách)`. Jmenovatel počítá každou dosaženou Wave jako celou (25 s), ne skutečný čas Runu.
  - **Proč:** se skutečným časem by se vyplatil Contraction hned po začátku (Wave 1 za 1 s dá 1 Memory, tedy 60 za minutu). Payout roste jako Wave^1,5, takže tempo s délkou Runu roste a delší Run je vždy lepší. Celé Waves tuhle díru zavírají a výpočet zůstává deterministický.
  - Herní čas, ne reálný: rychlost 2× tempo nezvyšuje.
- Odhad pro Run 10 (Wave ~18): ~115 Memory za 7,5 min, tedy ~15 Memory za minutu.

### Výše zisku

- Zisk = ⌊`fraction` × `bestMemoryPerMinute` × započtené minuty⌋, kde započtená doba je nejvýš `maxAwayHours`.
- Čísla v `src/data/config.ts` (`offlineGain`): `fraction` 0,05, `maxAwayHours` 8, `minAwaySeconds` 60.
  - **Proč 5 %:** 8 hodin pryč vynese tolik jako 24 minut hraní tempem nejlepšího Runu, zhruba dva dobré Runy. Odměna za návrat, ne náhrada hraní.
  - Původně 10 %. Při prvním vyzkoušení (nejlepší tempo ~39 Memory za minutu, 8 h pryč) to dalo 1,86K Memory a uživateli to přišlo „docela hodně“, proto polovina.
- Pod `minAwaySeconds` se nic nepočítá ani neukazuje (přepnutí záložky nemá vyskakovat hláškou).
- Hráč bez dokončeného Runu (`bestMemoryPerMinute` 0) nic nedostane a hláška se neukáže.

### Čas

- `src/sim/` čas dál nečte (ADR 0001). Čistá funkce `offlineGain(config, progress, awaySeconds)` v `src/sim/metaProgress.ts` dostává dobu nepřítomnosti v parametru.
- Uložená hra má nové pole `lastSeenAt` (epoch ms, nebo null). Zapisuje ho vrstva mimo simulaci (`src/game/`):
  - každých 30 s, dokud je stránka viditelná,
  - při skrytí stránky (`visibilitychange`, `pagehide`).
- Doba nepřítomnosti se počítá při načtení hry a při návratu do skryté záložky. Skrytá záložka se počítá jako „hra neběžela“, protože prohlížeč v ní Run stejně nesimuluje (`MAX_FRAME_SECONDS`).
- Čas posunutý zpět (`now < lastSeenAt`) dá 0. Posun hodin dopředu omezuje strop 8 hodin.

### Hláška po návratu

- Karta „Vítej zpět“ uprostřed ztmaveného bojiště (nad Runem i Memory Tree), dokud ji hráč nezavře. Nahoře by zakrývala zůstatek Memory a odznak pauzy. Nezmizí sama jako Notice, protože jde o odměnu, kterou má hráč vidět. Rozehraný Run se za ní pozastaví (návrat do skryté záložky uprostřed Runu).
- Text: doba nepřítomnosti, získaná Memory a poznámka, když se doba zkrátila na 8 hodin.

### Uložená hra verze 4

- Migrace 3 → 4 nastaví `bestMemoryPerMinute: 0` a `lastSeenAt: null`. Stávající hráč tedy dostane Offline Gain až po dalším dokončeném Runu.

## Export a import uložené hry

- Na obrazovce Memory Tree je sbalitelná sekce „Záloha“. Memory Tree je místo mezi Runy, kde se pracuje s postupem, a import tak nepřeruší rozehraný Run.
- **Export:** base64 z JSON uložené hry (totéž, co je v localStorage, včetně UI preferencí). Text v poli jen pro čtení a tlačítko Kopírovat.
- **Import:** pole pro vložení a tlačítko Importovat. Text projde stejným `parseSave` (verze, migrace, validace) jako `load()`.
  - Neplatný vstup: chybová hláška u pole, nic se nezmění. Uložená hra z novější verze hry má vlastní hlášku.
  - Platný vstup: potvrzení s porovnáním (Memory a Best Wave teď a v importu). Po potvrzení se uložená hra zapíše a stránka se znovu načte, takže se vše inicializuje stejně jako při startu.
  - Import nastaví `lastSeenAt` na teď. Starý export tak nedá Offline Gain za dobu, kdy ležel v šuplíku.
