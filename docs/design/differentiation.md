# Differentiation – podrobná rozhodnutí

Podrobnosti o Differentiated Types Macrophage, Neutrophil a B Cell, volbě s ikonami a synergiích; přehled je v [DESIGN.md](../../DESIGN.md) a Differentiation Dendritic Cell v [dendritic-cell.md](dendritic-cell.md).

## Rozhodnutí M2c-2

Čísla jsou výchozí. Při balancování se čísla Differentiated Types smějí posunout nejvýš o ±30 %.

- **Princip:** každá dvojice nabízí volbu mezi „víc poškození“ a „jiný užitek“. Varianta s jiným užitkem dává méně poškození svého Damage Type, takže je vedle Apoptosis druhým nástrojem proti Mutation. Damage Type žádná varianta nemění: biologicky by to sedělo jen u M1 Macrophage (oxidační zabíjení) a rozmazalo by to identitu Engulf.
- **Mechanika:**
  - Volba se nabídne, jakmile Immune Cell dosáhne Levelu 5 (`differentiationLevel` v datech). _Původně_ byl do volby zablokovaný nákup Levelu 6, viz „Volitelná Differentiation“ níže.
  - Differentiated Type má vlastní statistiky pro Level 1 a Levely i Milestones dál rostou stejným vzorcem. Při Differentiation se statistiky přepočítají na nový typ při stávajícím Levelu.
  - Investované ATP, Level a cena dalšího Levelu se nemění, Apoptosis vrací stejně jako dřív.
  - Poškození se v přehledu i pro Mutation zapisuje pod aktuální druh buňky: před Differentiation pod Immune Cell Type, potom pod Differentiated Type. Damage Type je u obou stejný.
- **Macrophage** (Phagocytosis):
  - **M1 Macrophage** (zabíječ): poškození 19 místo 25 (viz „Volitelná Differentiation“), rychlost útoku jako Macrophage, Engulf pod 60 % HP místo 50 % a Digestion 0,5 s místo 1 s. Opsonized Pathogen pohltí už pod 80 % HP. Tím přichází odložená synergie Opsonization s Engulf a důvod mít B Cell vedle Macrophage.
  - **M2 Macrophage** (opravuje tkáň): poloviční poškození, bez Engulf. Tissue Repair přidává Lymph Node regeneraci 0,5 HP/s na Levelu 1. Regenerace roste s Levelem stejně jako poškození (včetně Milestones) a sčítá se s Run Upgrade regenerace. Pro hráče, který potřebuje přežít tlak u Lymph Node, nebo chce ubrat podíl Phagocytosis.
  - Starší pracovní názvy „Žrout“ a „Prezentér“ se nepoužijí. Prezentace antigenu patří Dendritic Cell (M2c-3).
- **Neutrophil** (Chemical):
  - **NETotic Neutrophil** (ovládání davu): rychlost útoku 0,7 místo 1,0, jinak Oxidative Burst jako Neutrophil. Každý útok navíc rozprostře v místě zásahu NET o poloměru 40 na 4 s. Pathogeny uvnitř NET jsou zpomalené o 70 % (platí pravidlo nejsilnějšího Slow), NET sám nepoškozuje. Jeden NETotic Neutrophil má nejvýš 2 NETs, nový nahradí nejstarší. Silný proti rojům Influenzy, méně Chemical poškození.
  - **Degranulating Neutrophil** (poškození v čase): bez Slow. Každý zásah včetně splashe způsobí Degranulation: 60 % poškození zásahu za sekundu po 3 s jako Chemical. Degranulation se nesčítá: platí nejsilnější a opakovaný zásah obnoví trvání. Silný proti Candidě a později bossovi.
- **B Cell** (Targeted):
  - **Plasma Cell** (továrna na protilátky): každý útok vystřelí 3 protilátky na 3 různé Pathogeny podle stávajícího pravidla výběru cíle (nejbližší bez Opsonization a bez protilátky na cestě, potom nejbližší). Poškození jedné protilátky je 2 místo 5. Opsonization zůstává +75 % na 4 s. Řeší slabou B Cell v rojích: pokrytí Opsonization je trojnásobné a Targeted poškození skoro neroste.
  - **Memory B Cell** (vysoká afinita): poškození 12, rychlost útoku 0,6, dosah 200. Míří na Pathogen s nejvíc aktuálními HP v dosahu. Opsonization je silnější a delší, +100 % na 8 s, a díky pravidlu nejsilnějšího přebije Opsonization od Plasma Cell. Specialista na odolné cíle (Candida, boss).
- **Pravidlo Mutation zůstává beze změny.** Pozorování z M2c-1 (B Cell, která skoro nic nedělá, nasbírá Targeted Resistance) nevadí tolik, jak vypadá. Opsonization Resistance neovlivňuje, takže Resistance podpůrné B Cell ubírá jen její malé poškození. Plasma Cell navíc nechá podpůrnou roli bez růstu Targeted poškození. Pokud se to při hraní ukáže jako matoucí, zvážit pravidlo, že Damage Type pod 10 % veškerého poškození (včetně Neutral) Resistance nezvyšuje.
- **Headless bot** volí Differentiation hned na Levelu 5, i když už je volitelná. Výchozí volba je M1 Macrophage, Degranulating Neutrophil a Plasma Cell. Tabulka `META_TABLE` navíc porovná Run 10 s druhou variantou každé dvojice.
- **Balanc:** Run 10 zůstává na Wave 16–20. Žádná varianta nemá být jasně slabší. Rozdíl dosažené Wave mezi variantami jedné dvojice v Runu 10 má být nejvýš 1,5 Wave.
  - **Výsledek:** výchozí čísla vyhověla bez úprav. Rekordní Wave v Runech 1–10 jsou 7, 9, 10, 12, 12, 13, 15, 15, 15, 16. Po přechodu na volitelnou Differentiation a M1 s poškozením 19 vychází totéž.
  - V Runu 10 dojde M1 do Wave 16 a M2 do 15. Degranulating dojde do 16 a NETotic do 15.
  - Varianty B Cell headless test zatím neporovná, protože bot kupuje B Cell až po Runu 10. Porovnat je s bossem (M2d).
- **Dojmy z hraní (po M2c-2):**
  - Varianty jsou na první pohled rozeznatelné. M2 Macrophage hodně pomáhá přežít. Hráč došel do Wave 22. Bot je slabší a cíl 16–20 platí pro něj, takže to je v pořádku. M2 sledovat, zatím beze změny.
  - Waves jsou příliš krátké na to, aby hráč střídal sestavu podle aktuálního Pathogen Type. Hráč drží jednu sestavu a vylepšuje buď Immune Cells, nebo Lymph Node.
    - Rozhodnutí: to je v pořádku. Apoptosis a Differentiation jsou nástroje proti pomalé Mutation napříč mnoha Waves, ne proti jednotlivým Waves.
    - Tematické Waves odměňují pestrou sestavu, ne přestavbu. Délku Waves neměnit.
  - Volba Differentiation má moc textu a není vidět, co varianta přidává a co ubírá. Viz „Volba s ikonami“.
  - Efekt přes vlastní Immune Cell (NET) brání kliknutí na ni. To je chyba: efekty na bojišti nesmí zachytávat kliknutí.
- **Volba s ikonami:**
  - Tlačítko varianty ukazuje jméno, jednu krátkou řádku role a pod ní řadu změn. Řada ukazuje všechny rozdíly, ne jen dva.
  - Každá změna je malá ikona statistiky, nová hodnota a šipka podobná ukazatelům Resistance: zelená ▲ pro zlepšení a červená ▼ pro zhoršení. Šipka se liší tvarem, nejen barvou.
  - Nová schopnost (NET, Degranulation, Tissue Repair, víc protilátek) má zelené „+“. Ztracená schopnost (Engulf, Slow) má přeškrtnutou ikonu.
  - Podrobný popis je v nápovědě při najetí.
  - **Implementováno:**
    - Ikony: poškození = meč, rychlost útoku = », dosah = tečka se šipkou, Engulf = zářez Phagocytosis, Digestion = přesýpací hodiny, Slow = budík, Opsonization = Y, protilátky = 3 malá Y, cíl = zaměřovač, NET = síť v kruhu, Degranulation = kapky, Tissue Repair = srdce.
    - Silnější Opsonization u Memory B Cell je ▲, ne „+“, protože jde o zlepšení existující schopnosti.
    - Partneři synergie se ukazují ikonou Damage Type, Lymph Node neutrálním kosočtvercem. Partneři Opsonization jsou Macrophage a Neutrophil všech variant. Lymph Node je jen v textu, jinak by synergie byla aktivní vždy.
    - Kliknutí: všechny čistě vizuální vrstvy bojiště mají `eventMode='none'`, takže kliknutí dostanou jen Sloty.
- **Synergie** se ukazují už teď v UI, ne až v Immunopedii:
  - Seznam synergií je v datech, aby ho později využila Immunopedia.
    - M1 Macrophage ↔ Opsonization (pohltí Opsonized Pathogen pod 80 %).
    - Opsonization (B Cell, Plasma Cell, Memory B Cell) zesiluje poškození všech zdrojů včetně Lymph Node.
    - Slow a NET drží Pathogeny déle v dosahu ostatních Immune Cells, hlavně krátkého dosahu Macrophage.
    - Tissue Repair se sčítá s Run Upgrade regenerace.
  - Na tlačítku volby i na kartě Immune Cell je řádek „Synergie“ s ikonou partnera a krátkým textem.
  - Na kartě je synergie zvýrazněná, když je partner právě na bojišti, jinak je ztlumená.
- **Volitelná Differentiation** (podnět po hraní, mění původní pravidlo Q7):
  - Differentiation neblokuje nákup dalších Levelů. Možnost se otevře na Levelu 5 a zůstane otevřená napořád.
  - Čekání nic nestojí, protože se statistiky přepočítají podle aktuálního Levelu. Hráč tak rozhoduje nejen co, ale i kdy.
  - Základní Immune Cell zůstává smysluplný generalista. Například Neutrophil leží mezi oběma variantami.
  - Odpadne nucené přerušení při rychlém klikání Levelů.
  - **M1 Macrophage dostává protiváhu.** Při povinné volbě nevadilo, že je čistě lepší než základní Macrophage. Při volitelné by volba nebyla rozhodnutím.
    - Poškození klesá z 25 na 19. Návrh byl 20, ale bot s M1 při poškození 20–23 skočí v Runu 10 na Wave 18, zatímco M2 dojde do 15. Rozdíl 3 Waves je přes limit. Při 14–19 i 25 je výsledek 16 proti 15. Jde o skokový práh zabití, ne o plynulý trend, ostatní čísla M1 ho neposunou.
    - Na hranici Engulf (60 % místo 50 %) je potřeba ubrat 40 % HP místo 50 %, takže proti odolným cílům vychází M1 zhruba stejně a navíc rychleji tráví.
    - Proti Pathogenům, které základní Macrophage zabije jedním zásahem, je M1 slabší.
  - **Značka volby:**
    - Na bojišti je u Immune Cell s otevřenou volbou malá tichá ikona (kosočtverec), dokud hráč nezvolí. Je vidět, ale neruší.
    - Pulzující kroužek proběhne jen krátce ve chvíli, kdy volba vznikne, a pak zmizí.
  - **Hlavní místo volby je nabídka Slotu na bojišti.** Hráč panel vpravo skoro nepoužívá, takže informace jen v panelu snadno přehlédne. Volba v nabídce Slotu je pod tlačítkem Level up a nenahrazuje ho.
  - **Ochrana proti nechtěné volbě** (podnět z hraní):
    - Když se volba objeví, nabídka Slotu se zvětší a poskočí. Kurzor pak při rychlém klikání na Level up skončí na první variantě.
    - Nabídka se proto při změně velikosti nesmí posunout: tlačítko Level up zůstane na stejném místě obrazovky a nabídka roste jen dolů. Když se dolů nevejde, posune se až při příštím otevření.
    - Tlačítka variant navíc přijímají kliknutí až 0,6 s poté, co se objeví. Do té doby jsou ztlumená. Zpoždění platí jen ve chvíli, kdy se volba otevře v už otevřené nabídce (Level up ze 4 na 5). Při dalším otevření nabídky nebo karty je volba aktivní hned.
    - Druhé potvrzovací kliknutí nezavádíme, protože volba je zdarma a přidávalo by zbytečný krok.
  - **Náhled dosahu:** při najetí myší na variantu, která mění dosah (Memory B Cell 170 → 200), se na bojišti ukáže nový dosah jako tenký, poloprůhledný přerušovaný kruh vedle současného. Má změnu jen naznačit.
  - Ikony jsou po prvním setkání srozumitelné. Dosah a NET hráče zprvu zarazily, ale pochopil je. Zatím beze změny.
  - Hráč, který nediferencuje, novou mechaniku nepozná. Varianty jsou ale vidět při každém otevření nabídky Slotu, takže to přijímáme.
- **Implementace:** NETs zaniklé Immune Cell (Apoptosis) doběhnou do konce svého trvání. Pathogen uvnitř NET dostává Slow 70 % s trváním 0,1 s, obnovované každý krok.
