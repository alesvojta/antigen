# Antigen

Incremental tower defense, ve kterém hráč brání lymfatickou uzlinu před patogeny pomocí imunitních buněk. Kanonické termíny jsou anglicky (kód, herní texty EN), v závorce je závazný český ekvivalent (herní texty CS, design dokumenty). Definice jsou česky.

## Bojiště

**Lymph Node** (cz: Uzlina):
Bráněný objekt uprostřed bojiště. Má vlastní útok s Neutral poškozením; když padne, nastává Collapse.
_Avoid_: Core, Base, Node (samostatně), Jádro, Tower

**Slot** (cz: Pozice):
Pevné místo v kruhu kolem Lymph Node, do kterého lze umístit jednu Immune Cell.
_Avoid_: Socket, Tile, Spot

**Slot Site** (cz: Lokalita):
Anatomická charakteristika Slotu (např. Blood Vessel, Lymph Duct), která dává Immune Cell v tomto Slotu pasivní bonus.
_Avoid_: Slot Bonus, Terrain

**Blood Vessel** (cz: Krevní céva):
Slot Site, která zvětšuje dosah útoku Immune Cell ve Slotu.
_Avoid_: Vein, Artery

**Lymph Duct** (cz: Mízní céva):
Slot Site, která zrychluje útok Immune Cell ve Slotu. Odborně přívodní (aferentní) mízní céva.
_Avoid_: Lymph Vessel (to je Adaptation), Lymphatic

**Lymphoid Follicle** (cz: Lymfatický folikul):
Slot Site, která zvyšuje poškození Immune Cell ve Slotu a bonus Antigen Presentation Dendritic Cell.
_Avoid_: Germinal Center, Follicle (samostatně)

## Imunitní buňky

**Immune Cell Type** (cz: Typ imunitní buňky):
Druh imunitní buňky (např. Macrophage, Neutrophil, B Cell, Dendritic Cell) s vlastním Damage Type a chováním.
_Avoid_: Tower Type, Unit Type

**Immune Cell** (cz: Imunitní buňka):
Konkrétní instance Immune Cell Type umístěná ve Slotu během Runu.
_Avoid_: Tower, Turret, Defender, Unit, Cell (samostatně)

**Level** (cz: Úroveň):
Úroveň Immune Cell v aktuálním Runu, zvyšovaná za ATP.
_Avoid_: Rank, Tier, Upgrade

**Milestone** (cz: Milník):
Pravidelně se opakující Level (např. každý desátý), jehož dosažení znásobí poškození Immune Cell nad rámec běžného přírůstku za Level.
_Avoid_: Breakpoint, Tier, Threshold

**Apoptosis** (cz: Apoptóza):
Hráčem vyvolaný zánik Immune Cell během Runu. Uvolní její Slot a vrátí část ATP, které do ní hráč vložil. Slouží ke změně sestavy, třeba v reakci na Mutation.
_Avoid_: Sell, Remove, Delete, Recycle, Prodat

**Differentiation** (cz: Diferenciace):
Jednorázová volba při dosažení určitého Levelu, kterou se Immune Cell promění v jeden ze dvou Differentiated Types.
_Avoid_: Specialization, Branch, Evolution

**Differentiated Type** (cz: Diferencovaný typ):
Varianta Immune Cell Type vzniklá Differentiation (např. B Cell → Plasma Cell nebo Memory B Cell).
_Avoid_: Subclass, Specialization

**M1 Macrophage** (cz: Makrofág M1):
Differentiated Type Macrophage zaměřený na zabíjení: pohlcuje dřív a tráví kratší dobu, Opsonized Pathogeny pohltí ještě dřív.
_Avoid_: Killer Macrophage, Žrout

**M2 Macrophage** (cz: Makrofág M2):
Differentiated Type Macrophage zaměřený na Tissue Repair: méně poškozuje, bez Engulf, a léčí Lymph Node.
_Avoid_: Healer, Support Macrophage, Prezentér

**NETotic Neutrophil** (cz: NETotický neutrofil):
Differentiated Type Neutrophilu, který kromě Oxidative Burst rozprostírá NETs.
_Avoid_: Net Neutrophil, Trapper

**Degranulating Neutrophil** (cz: Degranulující neutrofil):
Differentiated Type Neutrophilu, jehož zásahy způsobují Degranulation.
_Avoid_: Poison Neutrophil, DoT Neutrophil

**Plasma Cell** (cz: Plazmatická buňka):
Differentiated Type B Cell, který každým útokem vystřelí několik slabých protilátek na různé Pathogeny.
_Avoid_: Plasmocyte, Antibody Factory

**Memory B Cell** (cz: Paměťový B-lymfocyt):
Differentiated Type B Cell s protilátkami vysoké afinity: silná a dlouhá Opsonization Pathogenu s nejvíc HP v dosahu.
_Avoid_: Memory Cell (samostatně, koliduje s Memory)

**Dendritic Cell** (cz: Dendritická buňka):
Podpůrný Immune Cell Type bez útoku a bez Damage Type. Jejím efektem je Antigen Presentation.
_Avoid_: Support Cell, Buffer, Presenter

**Conventional Dendritic Cell** (cz: Konvenční dendritická buňka):
Differentiated Type Dendritic Cell se silnějším posílením sousedů, ale bez zpomalení Mutation.
_Avoid_: cDC (jen v kódu a poznámkách, ne v herních textech), Classical DC

**Plasmacytoid Dendritic Cell** (cz: Plazmacytoidní dendritická buňka):
Differentiated Type Dendritic Cell, která tvoří interferon: silně zpomaluje Mutation a sousedy posiluje jen slabě.
_Avoid_: pDC (jen v kódu a poznámkách), Interferon Cell, Plasma Dendritic Cell (koliduje s Plasma Cell)

**Tissue Repair** (cz: Oprava tkáně):
Regenerace Lymph Node, kterou přidává M2 Macrophage.
_Avoid_: Heal, Healing (to je Adaptation)

**Antigen Presentation** (cz: Prezentace antigenu):
Podpůrný efekt Dendritic Cell: zvyšuje poškození Immune Cells v sousedních Slotech (do pevné vzdálenosti od jejího Slotu) a zmenšuje nárůst Resistance při Mutation. Víc Dendritic Cells se nesčítá, platí nejsilnější.
_Avoid_: Buff, Aura, Support

## Patogeny

**Pathogen Type** (cz: Typ patogenu):
Druh nepřítele odvozený od skutečného mikroorganismu (např. Streptococcus, Influenza, Candida). Boss je Pathogen Type s příznakem bosse.
_Avoid_: Enemy Type, Monster

**Schistosoma** (cz: Schistosoma):
Boss, který se objevuje v Boss Wave. Je to larva krevní motolice: velká, pomalá, regeneruje se. Opsonization regeneraci zastaví a pohltit ji nelze.
_Avoid_: Worm, Fluke, Tapeworm, Boss (jako název typu)

**Pathogen** (cz: Patogen):
Konkrétní instance Pathogen Type na bojišti, která se pohybuje k Lymph Node.
_Avoid_: Enemy, Mob, Creep, Germ, Virus (jako obecné označení)

**Candida Spore** (cz: Spora Candidy):
Pathogen Type, na který se rozpadne zničená Candida. Je malý a rychlý a má málo HP. Odborně jde o blastokonidii (starší název blastospora), což vysvětluje Entry.
_Avoid_: Spore (samostatně), Blastospore, Child, Spawnling

## Boj

**Damage Type** (cz: Typ poškození):
Kategorie poškození: Phagocytosis, Chemical, Targeted nebo Neutral. Na Neutral se Resistance nevztahuje.
_Avoid_: Element, Damage Class

**Resistance** (cz: Rezistence):
Míra, o kterou všechny Pathogeny v aktuálním Runu snižují poškození daného Damage Type. Je jedna na Damage Type, ne na Pathogen Type.
_Avoid_: Armor, Immunity, Defense

**Mutation** (cz: Mutace):
Nárůst Resistance na začátku každé Wave podle podílu poškození, které hráč udělil jednotlivými Damage Types.
_Avoid_: Adaptation, Evolution, Resistance Growth

**Ability** (cz: Schopnost):
Aktivní efekt s cooldownem spouštěný hráčem během Runu: Fever, Inflammation nebo Vaccination (cz: Horečka, Zánět, Očkování).
_Avoid_: Skill, Spell, Power

**Cooldown** (cz: Nabíjení):
Herní čas, po který se Ability po použití nedá znovu spustit.
_Avoid_: Recharge, Timer, Reload

**Ability Bar** (cz: Lišta schopností):
Řada tlačítek Abilities dole na bojišti, ovládaná i klávesami 1–3.
_Avoid_: Hotbar, Action Bar, Toolbar

**Engulf** (cz: Pohlcení):
Okamžité zničení Pathogenu, kterému zbývá nejvýš určitý podíl zdraví a kterého by běžný zásah nezabil. Je to efekt Phagocytosis.
_Avoid_: Execute, Instakill

**Digestion** (cz: Trávení):
Doba po Engulf, během které Immune Cell neútočí.
_Avoid_: Cooldown, Stun

**Oxidative Burst** (cz: Oxidační vzplanutí):
Útok Neutrophilu, který poškodí cílový Pathogen i všechny Pathogeny v malém okruhu kolem něj a zpomalí je.
_Avoid_: Splash, Explosion, AoE

**Slow** (cz: Zpomalení):
Dočasný stav Pathogenu, který snižuje jeho rychlost. Nesčítá se: platí nejsilnější a opakované použití jen obnoví trvání.
_Avoid_: Freeze, Snare, Stun

**NET** (cz: Síť NET):
Neutrophil Extracellular Trap. Dočasná oblast na bojišti, kterou rozprostře NETotic Neutrophil. Pathogeny uvnitř jsou silně zpomalené, NET sám nepoškozuje.
_Avoid_: Web, Trap Zone, Pavučina

**Degranulation** (cz: Degranulace):
Poškození v čase, které zásah Degranulating Neutrophilu způsobí zasaženým Pathogenům. Nesčítá se: platí nejsilnější a opakovaný zásah obnoví trvání.
_Avoid_: Poison, Burn, DoT, Bleed

**Opsonization** (cz: Opsonizace):
Označení Pathogenu protilátkami, díky kterému dostává zvýšené poškození ze všech zdrojů. Označený Pathogen je **Opsonized** (cz: Opsonizovaný).
_Avoid_: Mark, Tag, Debuff

## Run

**Run** (cz: Run):
Jedna hra od startu s prázdnou ekonomikou až po Run End.
_Avoid_: Game, Session, Round, Attempt

**Wave** (cz: Vlna):
Číslovaný úsek Runu, který určuje obtížnost a složení spawnujících se Pathogenů. Vlny na sebe plynule navazují bez pauzy.
_Avoid_: Level, Stage, Round

**Boss Wave** (cz: Vlna s bossem):
Každá desátá Wave, ve které se objeví boss Pathogen.
_Avoid_: Boss Level, Boss Fight

**Collapse** (cz: Kolaps):
Konec Runu způsobený pádem Lymph Node.
_Avoid_: Death, Game Over, Defeat

**Contraction** (cz: Útlum):
Dobrovolný konec Runu z rozhodnutí hráče. Výplata je stejná jako při Collapse. Podle fáze imunitní odpovědi, kdy po boji zaniknou efektorové buňky a zůstanou paměťové (ve hře zůstane Memory).
_Avoid_: Retreat, Ústup (buňka neustupuje), Quit, Surrender, Abort

**Run End** (cz: Konec runu):
Okamžik po Collapse nebo Contraction, kdy hráč dostává Memory Payout.
_Avoid_: Game Over

**Run Upgrade** (cz: Vylepšení):
Nákup statistiky Lymph Node za ATP, platný do konce Runu.
_Avoid_: Upgrade (samostatně), Boost

## Ekonomika a progrese

**ATP** (cz: ATP):
Měna získávaná ničením Pathogenů, utrácená za Run Upgrades a Levely. Na konci Runu propadá.
_Avoid_: Gold, Cash, Energy

**Memory** (cz: Paměť):
Meta měna představující imunologickou paměť. Získává se z Memory Payout a Offline Gain, utrácí se za Adaptations a přetrvává mezi Runy. Resetuje ji jen Evolution.
_Avoid_: Meta Currency, XP, Points, Imunitní paměť (jako název nákupu)

**Memory Payout** (cz: Výplata paměti):
Množství Memory získané při Run End, odvozené z nejvyšší dosažené Wave a poražených bossů.
_Avoid_: Reward, Loot

**Memory Tree** (cz: Strom paměti):
Permanentní strom Adaptations rozdělený do větví Innate, Adaptive a Body (cz: Vrozená, Adaptivní, Organismus).
_Avoid_: Lab, Skill Tree, Research

**Adaptation** (cz: Adaptace):
Permanentní položka Memory Tree koupená za Memory (statistika, odemčení Immune Cell Type, Slotu, Ability nebo Habitu).
_Avoid_: Memory Upgrade, Upgrade (samostatně), Perk, Research

**Best Wave** (cz: Rekordní vlna):
Nejvyšší Wave dosažená v kterémkoli Runu.
_Avoid_: Highscore, Record

**Reveal Wave** (cz: Vlna odhalení):
Best Wave, od které je Adaptation v Memory Tree vidět a jde koupit.
_Avoid_: Unlock Wave (odemčení je koupě Adaptation), Tier, Level

**Best Memory per Minute** (cz: Rekordní paměť za minutu):
Nejvyšší Memory Payout na minutu Runu ze všech Runů. Každá dosažená Wave se počítá celá, takže se nevyplatí brzký Contraction. Je základem pro Offline Gain.
_Avoid_: Income Rate, Idle Rate, DPS

**Offline Gain** (cz: Offline zisk):
Memory získaná za dobu, kdy hra neběžela. Odvozuje se z Best Memory per Minute a je omezená časovým limitem.
_Avoid_: Idle Income, AFK Reward

**Save** (cz: Uložená hra):
Trvalý záznam všeho, co přetrvává mezi Runy (Memory, Adaptations, Best Wave…), a UI preferencí. Rozehraný Run se neukládá. Hráč ho může exportovat a importovat jako text v sekci Záloha na obrazovce Memory Tree.
_Avoid_: Savegame, Profile, Save Slot (koliduje se Slot)

**Habit** (cz: Návyk):
Pasivní modifikátor založený na skutečném faktoru ovlivňujícím imunitu (např. spánek, strava, pohyb). Hráč si jich před Runem vybírá omezený počet.
_Avoid_: Mutation, Perk, Modifier

**Evolution** (cz: Evoluce):
Prestižní reset vyšší úrovně: vynuluje Memory a Adaptations výměnou za DNA.
_Avoid_: Prestige, Rebirth, Ascension

**DNA** (cz: DNA):
Měna získaná z Evolution, utrácená za permanentní bonusy, které přežijí i Evolution.
_Avoid_: Prestige Points

## Vzdělávací obsah

**Immunopedia** (cz: Imunopedie):
Sbírka Entries o Immune Cell Types, Pathogen Types a herních mechanikách.
_Avoid_: Codex, Encyclopedia, Wiki

**Entry** (cz: Heslo):
Položka Immunopedie, která se odemkne při prvním setkání s daným pojmem. Porovnává herní pojetí se skutečností a uvádí zdroj.
_Avoid_: Card, Page, Article

**Fact** (cz: Zajímavost):
Krátký skutečný fakt o imunitě zobrazený při Run End.
_Avoid_: Tip, Trivia, Hint

**Nudge** (cz: Rada):
Jednořádková rada dole na bojišti, která se jednou ukáže, když je něco poprvé relevantní, a zmizí, až to hráč udělá. Nahrazuje tutoriál.
_Avoid_: Tip, Hint (koliduje s nápovědou při najetí myší), Tutorial
