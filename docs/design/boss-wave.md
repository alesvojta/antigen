# Boss Wave – podrobná rozhodnutí

Podrobnosti o Boss Wave a bossovi Schistosoma (vlastnosti, Memory Payout, hlášky, ukazatel HP, vizuál, balanc a dojmy z hraní); přehled je v [DESIGN.md](../../DESIGN.md).

## Rozhodnutí M2d-1

Čísla jsou výchozí. Boss je nový, jeho čísla se při balancování smějí posunout volně, ostatní čísla ne.

- **Boss je Schistosoma** (krevní motolice), ne tasemnice ani Plasmodium:
  - Tasemnice žije ve střevě a do mízní uzliny se nedostane.
  - Plasmodium je jednobuněčné a menší než Macrophage, takže nemůže být „velký“ boss.
  - Larvy Schistosomy (schistosomuly) putují krví a lymfou a jsou mnohonásobně větší než imunitní buňky. Neustále obnovují svůj povrch (tegument) a pokrývají se molekulami hostitele, aby je imunita nepoznala. To je biologická opora pro regeneraci i pro to, že ji Opsonization zastaví. Entry to vysvětlí a přizná zjednodušení.
  - V configu je to Pathogen Type `schistosoma` s příznakem bosse (GLOSSARY Pathogen Type). Další bossové (např. jiní paraziti) se dají přidat jako další Pathogen Types s příznakem.
- **Boss Wave:** Waves 10, 20, 30… Na začátku Boss Wave se na náhodném místě okraje (seeded RNG) objeví jedna Schistosoma. Běžný spawn pokračuje podle témat Waves, ale jen na 60 % obvyklé rychlosti, aby boss nepřidal tlak navíc ke stejně silnému roji.
  - Boss nezmizí s koncem Wave. Pokud ho hráč neporazí, leze dál.
- **Vlastnosti Schistosomy:**
  - Poloměr 26, HP 80 (škáluje se s Wave jako ostatní: Wave 10 ≈ 600, Wave 20 ≈ 5 550), rychlost 14 (k Lymph Node dojde zhruba za 19 s), kontaktní poškození 10/s, odměna 40 ATP.
  - **Regenerace:** obnovuje 2 % max. HP za sekundu. Hráč ji musí přestřílet.
  - **Opsonization zastaví regeneraci.** Dokud je Opsonized, neregeneruje se (protilátky ji označí a nemůže se skrýt obnovou povrchu). Tím dostává B Cell proti bossovi jasnou roli (otevřená otázka M2b, viz [immune-cells.md](immune-cells.md#slabá-b-cell-m2b-m2c-1-uzavřeno-v-m2d-1)) a Memory B Cell s cílením na nejvíc HP a 8s Opsonization je proti bossovi přirozeně silná.
  - **Nelze ji pohltit:** Engulf na bosse nefunguje, Macrophage ho jen zraňuje. Biologicky je parazit pro fagocytózu příliš velký, což je dobrý Fact.
  - **Zpomalení na polovinu:** Slow i NET na ni působí poloviční silou. Jinak by NETotic Neutrophil bosse zastavil úplně.
  - Degranulation a Resistance působí normálně.
- **Memory Payout:** každý poražený boss přidá 30 % toho, co se platí za jeho Wave: `⌊(base × wave^exp + Σ 0,3 × base × bossWave^exp) × Immunological Memory⌋`. Boss Wave 10 tak přidá zhruba 14 Memory, Run 10 s výplatou kolem 96 Memory dostane o 15 % víc. RunEndSummary nese seznam Waves poražených bossů a Run End je ukáže („Poražení bossové: 1“).
- **Hlášky:** obě přes obecnou komponentu `Notice`.
  - Začátek Boss Wave: „Vlna s bossem: Schistosoma“ a pod tím jeden řádek vlastností (regeneruje se, Opsonization regeneraci zastaví, nelze pohltit). Boss Wave začíná i s Mutation, proto hláška bosse pod sebou ukáže i řádek Mutation, aby se jedna nepřepsala druhou.
  - Poražený boss: „Schistosoma poražena“ s bonusem Memory.
- **Legenda Pathogenů:** v Boss Wave je boss první a má štítek „Boss“. Zvýraznění „nové“ dostane jen poprvé v Runu (Wave 10).
- **Ukazatel HP bosse** (schválil uživatel): tenký červený pruh HP nad bossem, pohybuje se s ním. Ostatní Pathogeny si nechávají svůj běžný malý zeleno-červený pruh, který se ukáže, když jsou zraněné.
  - Když regenerace běží, z konce červené části se rozlévá světlejší pruh a vedle pruhu pulzuje malé „+“.
  - Když stojí (boss je Opsonized), místo „+“ je malé Y. Stav je poznat podle tvaru, ne jen podle barvy.
- **Vizuál Schistosomy** (schválil uživatel, ověří se hraním): protáhlé průsvitné tělo ve tvaru S, zhruba 2,5× větší než Candida, pomalu se vlní. Na přední části má dvě přísavky (ústní a břišní), na povrchu jemné příčné rýhování. Barva je tlumená růžovo-béžová, odlišná od barev Damage Types. Při regeneraci povrch slabě pulzuje. Značky Opsonized a Slow jako u ostatních Pathogenů.
- **Headless bot** na bosse nijak nereaguje. Statistiky Runů ukazují i poražené bosse.
- **Balanc:**
  - Run 10 bota dál dojde do Wave 16–20 (stávající test).
  - Run 10 přes seedy 10–15 porazí bosse Wave 10 aspoň ve 4 ze 6 seedů, ale ne hned: průměrně ho zabíjí aspoň 6 s, aby byl boss znát.
  - Porovnání 4. Slotu (`fourthSlotComparison`) se rozšíří o B Cell jako Memory B Cell a ke každé variantě se přidá průměrná doba zabití bosse Wave 10. Slouží k otevřeným otázkám (slabá B Cell, Plasma Cell proti Memory B Cell). Prahy se z toho zatím nedělají, jen se čísla zapíšou sem.
  - Výpis meta progrese poběží do Runu 15, aby bylo vidět i bosse Wave 20 a chování Plasmacytoid Dendritic Cell v delších Runech.
  - **Výsledek balancu:** výchozí čísla bosse zůstala beze změny, všechny cíle s nimi projdou.
    - Rekordní Waves Runů 1–15: 7, 9, 10, 13, 13, 13, 15, 15, 16, 19, 18, 19, 20, 21, 21 (dřív 7, 9, 10, 12, 12, 13, 15, 15, 15, 16, 16, 19, 18, 19, 20). Run 10 si polepšil ze 16 na 19 díky Memory za bosse.
    - Bosse Wave 10 porazí Runy 4–15. Doba zabití klesá z 26 s (Run 4) přes 14 s (Run 10) na 10 s (Run 15). Bosse Wave 20 zatím neporazil žádný Run.
    - Run 10 přes seedy 10–15: boss poražen 6× ze 6, průměrně za 11,3 s.
    - Bot si díky Memory za bosse koupí B Cell už po Runu 9. Porovnání 4. Slotu proto počítá s Adaptations Runu 10 bez B Cell, aby výchozí variantou zůstal Macrophage.
    - Porovnání 4. Slotu (Run 10, seedy 10–15, průměrná Wave / doba zabití bosse Wave 10): Macrophage 17,0 / 12,3 s, Dendritic Cell 16,7 / 13,0 s, Conventional 17,3 / 13,0 s, Plasmacytoid 16,2 / 13,0 s, B Cell (Plasma Cell) 18,2 / 11,3 s, B Cell (Memory B Cell) 17,7 / 11,3 s.
    - **Otevřená otázka slabé B Cell je s bossem uzavřená:** B Cell ve 4. Slotu je teď nejlepší volba (o 1,2 Wave nad Macrophage) a bosse zabíjí nejrychleji. Mechaniku neměnit. Plasma Cell a Memory B Cell zabíjejí bosse Wave 10 stejně rychle, protože v té době ještě nejsou diferencované. Rozdíl se ukáže až u bosse Wave 20.
    - Plasmacytoid Dendritic Cell zůstává nejslabší i do Runu 15. Sledovat při hraní.
- **Dojmy z hraní (po M2d-1):** boss se pohybuje i vypadá dobře a je rozeznatelný od všech ostatních Pathogenů. Hráč porazil dva bosse a netrvalo to dlouho, celkově „docela dost dobrý“. Regeneraci skoro neviděl, protože ji B Cell hned zastavila (Opsonization). Hláška nahoře nevadí, i když bosse na chvíli zakryje. Úpravy podle dojmů:
  - Pruh HP běžných Pathogenů zůstává přechodem ze zelené do červené (hráč to zvážil a detail se mu líbí). Boss má svůj červený pruh.
  - Obrazovka Memory Tree ukazuje celkový počet poražených bossů (nové pole v MetaProgress a v uložené hře).
  - Hláška porážky: „Boss Schistosoma byl poražen“ (EN „Boss Schistosoma defeated“), aby čeština nezávisela na rodu jména bosse.
  - Sledovat: pokud B Cell zastaví regeneraci vždy hned, regenerace nic neznamená. Zatím se nemění, protože bez B Cell regenerace boss prodlužuje. Ověřit, až budou hráči hrát i bez B Cell.

## Silnější boss (dojmy z hraní po M5-5, 2026-12-23)

- **Dojem:** boss je slabý a nepředstavuje výzvu.
- **Zjištění (headless bot, Adaptations Runů 4–24, seedy 10–15):** od Runu 8 umíral boss Wave 10 dřív, než došel k Lymph Node, a boss Wave 20 od Runu 16 za 12–17 s. A i když došel, 10 poškození/s proti 2 000–7 000 max. HP uzliny nic neznamenalo.
- **Rozhodnutí:**
  - HP 80 → 100.
  - `hpGrowthPerBossWave` 1,8: každý další boss má navíc 1,8× HP (Wave 20 ×1,8, Wave 30 ×3,24), aby držel krok s milníky Levelů.
  - `contactMaxHpFractionPerSecond` 0,04: v kontaktu bere kromě 10/s ještě 4 % max. HP uzliny za sekundu. Hrozba tak neslábne s Resilience ani Run Upgrade Maximální HP. Bez regenerace uzlina vydrží nejvýš 25 s.
  - Rychlost, regenerace, odměna a pravidla (Opsonization, Engulf, Slow) se nemění. Legenda a Entry varují před kontaktem.
- **Výsledek (poraženo ze seedů, které na bosse došly / průměrná doba zabití / průměrný kontakt):**

| Adaptations Runu | Wave 10 | Wave 20 | Wave 30 |
|---|---|---|---|
| 4 | 6/6, 24 s, 7,8 s | – | – |
| 6 | 6/6, 27 s, 10,6 s | – | – |
| 10 | 6/6, 12 s, 0 s | – | – |
| 13 | 6/6, 11 s, 0 s | 0/6, –, 4,5 s | – |
| 16 | 6/6, 9 s, 0 s | 4/6, 23 s, 10,2 s | – |
| 19 | 6/6, 8 s, 0 s | 6/6, 17 s, 0,2 s | 0/6, –, 7,7 s |
| 24 | 6/6, 7 s, 0 s | 6/6, 15 s, 0 s | 4/6, 31 s, 15,8 s |
| 30 | 6/6, 6 s, 0 s | 6/6, 13 s, 0 s | 5/6, 27 s, 11,9 s |

  Boss je tedy zkouška pokaždé, když k jeho Wave hráč dojde poprvé, a později ho přeroste. Run 10 bota dojde do Wave 19 (cíl 16–20). Strop bota klesl z Wave 33 zhruba na 31–33.
- **HP nad 100 nebo 5 % v kontaktu** porušují cíle v `headless.test.ts` (Slot Sites, Abilities, Dendritic Cell), prahy se neměnily.
- **Připravená páka, kdyby boss zůstal slabý:** svlékání povrchu (tegumentu) při 66 % a 33 % HP, které shodí Opsonization a na chvíli obnoví regeneraci. Řešilo by to i to, že regeneraci s B Cell hráč skoro nevidí.
