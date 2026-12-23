# Antigen – podklad pro kontrolu odborníkem

Antigen je malá vzdělávací hra v prohlížeči (tower defense) pro hráče od 12 let. Imunitní buňky v ní brání mízní uzlinu před patogeny. Součástí hry je **Imunopedie**: 19 hesel, která se odemykají během hraní, a 20 zajímavostí, které hra ukazuje na konci každého kola (Runu). Texty jsou česky a anglicky se stejným obsahem. Tento podklad obsahuje českou verzi.

## Co prosíme zkontrolovat

1. **Věcnou správnost.** Je něco špatně, zavádějící nebo zastaralé?
2. **Přiměřenost zjednodušení.** Texty jsou pro teenagery, takže zjednodušují. Vadí zjednodušení, které by žák musel později „odnaučit“?
3. **Odbornou češtinu.** Názvy a pravopis (např. B-lymfocyt, fagolyzozom, blastospora).

Každé heslo má čtyři části. **Jak to funguje** vysvětluje skutečnost. **Ve hře** popisuje, jak to hra modeluje, a smí se od reality lišit. **Ve skutečnosti** tyto odchylky přiznává. **Zajímavost** je jeden překvapivý pravdivý detail. Část „Ve hře“ stačí zkontrolovat jen v tom, jestli ji „Ve skutečnosti“ uvádí na pravou míru.

Stačí poznámky u čísla hesla (E1–E19) nebo zajímavosti (F1–F20), třeba „E7: … není pravda, protože …“.

## Tvrzení, u kterých si nejsme jistí

1. **E7 Diferenciace neutrofilu:** „tentýž neutrofil může pohlcovat, degranulovat nebo vymrštit síť“. Zdroj (OpenStax) uvádí všechny tři mechanismy, ale ne, že je umí každý neutrofil.
2. **E9 Diferenciace dendritické buňky:** plazmacytoidní DC „opouštějí kostní dřeň hotové“ (Reizis 2019 zmiňuje i přeměnu in vitro). Vazba interferon → pomalejší mutace je herní zjednodušení a tak je i popsaná.
3. **E13 Schistosoma a F18:** maskování molekulami podobnými hostiteli je doložené pro helminty obecně (OpenStax 15.4), ne konkrétně pro schistosomu.
4. **E12 Candida:** termín „blastospora“ (= blastokonidie) pochází ze zdroje University of Adelaide, OpenStax popisuje jen pučení.
5. **F6:** „za sedm hodin přes dva miliony“ je náš výpočet (2^21) z doloženého zdvojení za 20 minut.
6. **F8:** poměr bakterií a lidských buněk v těle zhruba 1 : 1 (starší odhad 10 : 1).
7. **E18 Imunologická paměť:** „některé nemoci prodělá člověk obvykle jen jednou“ nemá přímou citaci.
8. **F20:** zdroj používá název Clostridium difficile, dnes Clostridioides difficile.
9. **E5 Dendritická buňka, zajímavost:** „antigen pro T-lymfocyty prezentují jen tři druhy buněk“ (profesionální APC). Možná upřesnit.
10. **F19:** třídění streptokoků podle povrchových bílkovin (Lancefieldová, 1933) je zjednodušené.
11. **Pravopis:** píšeme „T-lymfocyty“ a „B-lymfocyt“ se spojovníkem. Je to tak správně?

## Hesla Imunopedie

### E1. Mízní uzlina

**Jak to funguje:** Mízní uzliny jsou malé orgány tvaru fazole rozeseté po celém těle. Tekutina z tkání, míza neboli lymfa, jimi protéká jako filtrem. Uvnitř čekají lymfocyty, makrofágy a dendritické buňky, které patogeny unášené mízou zachytí a zničí.

**Ve hře:** Uzlina stojí uprostřed bojiště a sama střílí po patogenech neutrálním poškozením. Brání ji imunitní buňky na pozicích kolem ní. Když padne, run končí kolapsem.

**Ve skutečnosti:** Skutečná uzlina po ničem nestřílí: je to místo setkání, kde imunitní buňky nacházejí patogeny a učí se je poznávat. Patogeny k ní ani nelezou přes otevřený prostor, přinese je míza.

**Zajímavost:** Slezina funguje jako obří mízní uzlina pro krev: filtruje krev a zachytává v ní patogeny, stejně jako uzliny filtrují mízu.

*Zdroje:* [OpenStax Microbiology, 25.1 Anatomy of the Circulatory and Lymphatic Systems](https://openstax.org/books/microbiology/pages/25-1-anatomy-of-the-circulatory-and-lymphatic-systems); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

### E2. Makrofág

**Jak to funguje:** Makrofág je velká bílá krvinka, která požírá patogeny. Obalí mikroba, vtáhne ho dovnitř do váčku a rozloží ho enzymy. Makrofágy vznikají z monocytů, které opustí krev a usadí se ve tkáních.

**Ve hře:** Makrofág dává fagocytózní poškození na krátký dosah. Oslabený patogen pohltí celý a pak chvíli tráví, než znovu zaútočí.

**Ve skutečnosti:** Skutečný makrofág patogen nejdřív neubíjí, rovnou spolkne celého mikroba. Trávení ve váčku zvaném fagolyzozom ale chvíli trvá. Hra z toho dělá poškození, po kterém přijde pohlcení a trávení.

**Zajímavost:** Makrofágy po bitvě uklízejí: pár dní po začátku infekce pomáhají odklidit hnis z mrtvých neutrofilů a buněk.

*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses); [OpenStax Microbiology, 17.4 Pathogen Recognition and Phagocytosis](https://openstax.org/books/microbiology/pages/17-4-pathogen-recognition-and-phagocytosis); [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever)

### E3. Neutrofil

**Jak to funguje:** Neutrofily jsou bílé krvinky, které rychle spěchají k infekci, hlavně proti bakteriím. Mikroby pohlcují a zabíjejí je jedovatými formami kyslíku, které vznikají při takzvaném oxidačním výbuchu. V zrníčkách nosí další látky proti mikrobům.

**Ve hře:** Neutrofil dává chemické poškození oxidačním výbuchem: zasáhne cíl i všechny patogeny v malém okruhu kolem něj a nakrátko je zpomalí.

**Ve skutečnosti:** Skutečný oxidační výbuch probíhá hlavně uvnitř neutrofilu, ve váčku se spolknutým mikrobem, ne jako exploze v okolí. Patogeny nezpomaluje. Zpomalení i plošné poškození přidává hra kvůli hratelnosti.

**Zajímavost:** Jádro neutrofilu je rozdělené na tři až pět laloků spojených tenkými vlákny, takže se pod mikroskopem snadno pozná.

*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses); [OpenStax Microbiology, 17.4 Pathogen Recognition and Phagocytosis](https://openstax.org/books/microbiology/pages/17-4-pathogen-recognition-and-phagocytosis)

### E4. B-lymfocyt

**Jak to funguje:** B-lymfocyt je bílá krvinka, která rozpozná jednu konkrétní cizí molekulu, antigen. Po aktivaci se množí a jeho potomci vyrábějí protilátky, bílkoviny ve tvaru písmene Y, které se na antigen přichytí. Patogen obalený protilátkami fagocyty snáz uchopí a sežerou. Tomu se říká opsonizace.

**Ve hře:** B-lymfocyt střílí protilátky jako projektily na dlouhý dosah a dává cílené poškození. Zasažený patogen je chvíli opsonizovaný a dostává víc poškození ze všech zdrojů, i od uzliny.

**Ve skutečnosti:** B-lymfocyt protilátky sám nestřílí. Vypouštějí je do krve a mízy jeho potomci, plazmatické buňky. Protilátky samy patogen skoro nepoškodí: neutralizují ho, označí pro fagocyty a spustí další obranu.

**Zajímavost:** Fagocyt chytá opsonizovaný patogen za nožičku písmene Y na protilátce, zatímco její dvě ramena drží patogen.

*Zdroje:* [OpenStax Microbiology, 18.4 B Lymphocytes and Humoral Immunity](https://openstax.org/books/microbiology/pages/18-4-b-lymphocytes-and-humoral-immunity); [OpenStax Microbiology, 18.1 Overview of Specific Adaptive Immunity](https://openstax.org/books/microbiology/pages/18-1-overview-of-specific-adaptive-immunity); [OpenStax Biology 2e, 42.3 Antibodies](https://openstax.org/books/biology-2e/pages/42-3-antibodies)

### E5. Dendritická buňka

**Jak to funguje:** Dendritické buňky hlídají v kůži a sliznicích, kudy do těla vstupuje mnoho patogenů. Patogeny pohlcují, s mízou putují do mízní uzliny a tam ukazují jejich kousky lymfocytům. Tato prezentace antigenu aktivuje T a B lymfocyty proti danému patogenu.

**Ve hře:** Dendritická buňka neútočí. Její prezentace antigenu zvyšuje poškození imunitních buněk na blízkých pozicích a zmenšuje nárůst rezistence při každé mutaci.

**Ve skutečnosti:** Dendritické buňky aktivují hlavně lymfocyty, ne sousední makrofágy nebo neutrofily, a pracují hlavně v mízních uzlinách, ne vedle útočníků. Na to, jak patogeny mutují, nemají vliv. Tuhle část si hra vymyslela.

**Zajímavost:** Antigen tak, aby aktivovaly T-lymfocyty, umějí prezentovat jen tři druhy buněk: dendritické buňky, makrofágy a B-lymfocyty.

*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses); [OpenStax Microbiology, 18.2 Major Histocompatibility Complexes and Antigen-Presenting Cells](https://openstax.org/books/microbiology/pages/18-2-major-histocompatibility-complexes-and-antigen-presenting-cells); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

### E6. Diferenciace makrofágu

**Jak to funguje:** Signály z okolí posouvají makrofágy do různých rolí. Makrofágy M1 jsou zánětlivé: zabíjejí mikroby a čistí ránu od odumřelé tkáně. Makrofágy M2 zánět tlumí a pomáhají tkáni se zahojit.

**Ve hře:** Makrofág M1 pohlcuje dřív, opsonizované patogeny ještě dřív, a rychleji tráví. Makrofág M2 dává méně poškození a nepohlcuje, zato opravou tkáně léčí uzlinu.

**Ve skutečnosti:** M1 a M2 nejsou dva pevné typy, ale konce plynulé škály a většina makrofágů je někde mezi. Nikdo nevolí jednou provždy: signály z tkáně roli buňky průběžně mění.

**Zajímavost:** Makrofágy umějí roli změnit: v hojící se ráně zpočátku převládají buňky podobné M1 a mnohé se později promění v buňky podobné M2, které pomáhají tkáň obnovit.

*Zdroje:* [Krzyszczyk et al. (2018), The Role of Macrophages in Acute and Chronic Wound Healing and Interventions to Promote Pro-wound Healing Phenotypes, Frontiers in Physiology](https://pmc.ncbi.nlm.nih.gov/articles/PMC5938667/); [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever)

### E7. Diferenciace neutrofilu

**Jak to funguje:** Neutrofily mají víc zbraní než jen pohlcování mikrobů. Při degranulaci vypustí do okolní tkáně jedovaté látky ze svých zrníček. Při NETóze vymrští síť z vlastní DNA posetou bílkovinami proti mikrobům: neutrofilní extracelulární past, zkráceně NET.

**Ve hře:** NETotický neutrofil útočí pomaleji, ale každým útokem rozprostře síť NET, která silně zpomaluje patogeny a sama nepoškozuje. Zásahy degranulujícího neutrofilu způsobují degranulaci, chemické poškození v čase, ale už nezpomalují.

**Ve skutečnosti:** Nejde o dva různé druhy neutrofilů: tentýž neutrofil může podle situace pohlcovat, degranulovat nebo vymrštit síť. Skutečná síť NET mikroby jen nedrží, její bílkoviny je zabíjejí.

**Zajímavost:** Sítě NET i jedy z degranulace můžou poškodit i vlastní buňky těla. Tyto škody se ale po skončení infekce opraví.

*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses)

### E8. Diferenciace B-lymfocytu

**Jak to funguje:** Aktivovaný B-lymfocyt se namnoží a jeho potomci převezmou jednu ze dvou rolí. Plazmatické buňky jsou továrny na protilátky, které jich vypouštějí obrovské množství. Paměťové B-lymfocyty tiše čekají a rychle zareagují, kdyby se stejný patogen někdy vrátil.

**Ve hře:** Plazmatická buňka každým útokem vystřelí několik slabých protilátek na různé patogeny, takže jich opsonizuje mnohem víc. Paměťový B-lymfocyt střílí silné protilátky na patogen s nejvíc HP a jeho opsonizace je silnější a trvá déle.

**Ve skutečnosti:** Oba druhy vznikají ze stejných množících se B-lymfocytů a tělo tvoří oba najednou, bez volby. Paměťové B-lymfocyty v první bitvě nebojují. Jejich výhoda se ukáže až při další infekci, kdy se promění v plazmatické buňky a tvoří protilátky, které se váží pevněji.

**Zajímavost:** Plazmatické buňky z opakované infekce žijí déle než ty z první, takže hladina protilátek zůstává vysoko déle.

*Zdroje:* [OpenStax Microbiology, 18.4 B Lymphocytes and Humoral Immunity](https://openstax.org/books/microbiology/pages/18-4-b-lymphocytes-and-humoral-immunity); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

### E9. Diferenciace dendritické buňky

**Jak to funguje:** Dendritických buněk je víc druhů. Konvenční dendritické buňky se specializují na prezentaci antigenu, která aktivuje lymfocyty. Plazmacytoidní dendritické buňky se specializují na poplach proti virům: v krátké době vypustí obrovské množství interferonu.

**Ve hře:** Konvenční dendritická buňka posiluje sousedy víc, ale už nezpomaluje mutaci. Plazmacytoidní dendritická buňka posiluje sousedy jen trochu, zato mutaci silně zpomaluje.

**Ve skutečnosti:** Plazmacytoidní dendritické buňky opouštějí kostní dřeň už hotové. Dendritická buňka si svůj druh nevybírá uprostřed boje. Interferon pomáhá okolním buňkám odolat virům a brzdí jejich množení. Hra to přehání na zpomalení mutace všech patogenů.

**Zajímavost:** Plazmacytoidní znamená „podobná plazmatické buňce“: pod mikroskopem tyto dendritické buňky vypadají jako plazmatické buňky, které tvoří protilátky.

*Zdroje:* [Reizis (2019), Plasmacytoid Dendritic Cells: Development, Regulation, and Function, Immunity](https://pmc.ncbi.nlm.nih.gov/articles/PMC6342491/); [OpenStax Microbiology, 18.2 Major Histocompatibility Complexes and Antigen-Presenting Cells](https://openstax.org/books/microbiology/pages/18-2-major-histocompatibility-complexes-and-antigen-presenting-cells); [OpenStax Microbiology, 17.2 Chemical Defenses](https://openstax.org/books/microbiology/pages/17-2-chemical-defenses)

### E10. Streptokok

**Jak to funguje:** Streptokoky jsou kulovité bakterie, které často drží pohromadě v řetízcích. Některé druhy žijí neškodně v krku a na kůži, jiné způsobují nemoci. Streptococcus pyogenes je nejčastější bakteriální příčinou zánětu hrdla, streptokokové angíny, a způsobuje i kožní infekce.

**Ve hře:** Streptokok je základní patogen s průměrnou rychlostí i zdravím. První vlny tvoří jen streptokoky a později doplňují každou vlnu.

**Ve skutečnosti:** Skutečné streptokoky na mízní uzlinu nepochodují, množí se v krku, na kůži nebo v ráně. Některé se fagocytům brání lepkavým pouzdrem nebo povrchovými M proteiny.

**Zajímavost:** Název Streptococcus pochází z řečtiny a znamená „zakroucený řetízek“ podle toho, jak se jeho buňky řadí za sebou.

*Zdroje:* [OpenStax Microbiology, 4.4 Gram-Positive Bacteria](https://openstax.org/books/microbiology/pages/4-4-gram-positive-bacteria); [OpenStax Microbiology, 15.3 Virulence Factors of Bacterial and Viral Pathogens](https://openstax.org/books/microbiology/pages/15-3-virulence-factors-of-bacterial-and-viral-pathogens); [CDC, About Group A Strep Infection](https://www.cdc.gov/group-a-strep/about/index.html)

### E11. Chřipka

**Jak to funguje:** Chřipku způsobuje virus influenza. Je to nakažlivá nemoc nosu, krku a někdy i plic. Virus není buňka: aby se namnožil, musí proniknout do hostitelské buňky a přimět ji vyrábět nové viry. Virus chřipky napadá buňky výstelky dýchacích cest.

**Ve hře:** Chřipka přichází v rojích: je rychlá a slabá a chodí ve skupinách. Proti ní pomáhá plošné poškození.

**Ve skutečnosti:** Virus je mnohem menší než kterákoli imunitní buňka a většinu života tráví uvnitř buněk těla, kde se fagocytům schová. Imunitní systém proti němu bojuje hlavně protilátkami, interferonem a zabíjením napadených buněk.

**Zajímavost:** Viry chřipky typu A napadají nejen lidi, ale i prasata, koně, a dokonce velryby a delfíny.

*Zdroje:* [OpenStax Microbiology, 22.3 Viral Infections of the Respiratory Tract](https://openstax.org/books/microbiology/pages/22-3-viral-infections-of-the-respiratory-tract); [OpenStax Microbiology, 6.1 Viruses](https://openstax.org/books/microbiology/pages/6-1-viruses); [CDC, About Influenza](https://www.cdc.gov/flu/about/index.html)

### E12. Candida

**Jak to funguje:** Candida je kvasinka, jednobuněčná houba. U většiny lidí žije neškodně na kůži, v ústech, ve střevě a jinde v těle. Infekci, třeba moučnivku v ústech, způsobí, až když se přemnoží, například po antibiotikách nebo při oslabené imunitě.

**Ve hře:** Candida je tank: pomalá, velká a odolná. Po zničení se rozpadne na několik malých rychlých spor Candidy.

**Ve skutečnosti:** Mrtvá Candida se na spory nerozpadá. Kvasinky se množí pučením: z mateřské buňky vyroste menší dceřiná buňka. Těmto pučícím buňkám se říká blastospory a z nich vycházejí spory Candidy ve hře.

**Zajímavost:** Candida umí měnit podobu: kromě jednotlivých kulatých kvasinkových buněk může růst i jako mnohobuněčná houba s řetízky buněk.

*Zdroje:* [OpenStax Microbiology, 5.3 Fungi](https://openstax.org/books/microbiology/pages/5-3-fungi); [OpenStax Microbiology, 23.5 Fungal Infections of the Reproductive System](https://openstax.org/books/microbiology/pages/23-5-fungal-infections-of-the-reproductive-system); [CDC, Candidiasis Basics](https://www.cdc.gov/candidiasis/about/index.html); [Mycology, University of Adelaide: Candida](https://mycology.adelaide.edu.au/candida)

### E13. Schistosoma

**Jak to funguje:** Schistosoma neboli krevnička je cizopasný červ, krevní motolice. Její larvy plavou ve sladké vodě, provrtají se kůží a putují krevním řečištěm. Dospělí červi žijí v cévách a většinu škod způsobuje reakce těla na jejich vajíčka.

**Ve hře:** Schistosoma je boss každé vlny s bossem: obrovská, pomalá a regeneruje se. Opsonizace její regeneraci zastaví a pohltit ji nelze. Když doleze k uzlině, rychle ji ničí.

**Ve skutečnosti:** Schistosoma není mikrob, ale mnohobuněčný živočich, mnohem větší než kterákoli imunitní buňka, takže ji fagocyty spolknout nemůžou. Před imunitou se schovává tak, že se pokrývá molekulami, které vypadají jako vlastní molekuly těla. Hra z toho dělá regeneraci, kterou protilátky zastaví.

**Zajímavost:** Krevničky jsou jediné motolice, které člověka nakazí provrtáním kůže. Všechny ostatní se dostanou do těla s jídlem.

*Zdroje:* [OpenStax Microbiology, 25.4 Parasitic Infections of the Circulatory and Lymphatic Systems](https://openstax.org/books/microbiology/pages/25-4-parasitic-infections-of-the-circulatory-and-lymphatic-systems); [OpenStax Microbiology, 15.4 Virulence Factors of Eukaryotic Pathogens](https://openstax.org/books/microbiology/pages/15-4-virulence-factors-of-eukaryotic-pathogens); [OpenStax Microbiology, 5.2 Parasitic Helminths](https://openstax.org/books/microbiology/pages/5-2-parasitic-helminths); [WHO, Schistosomiasis fact sheet](https://www.who.int/news-room/fact-sheets/detail/schistosomiasis)

### E14. Rezistence a mutace

**Jak to funguje:** Mutace je náhodná změna v genech mikroba. Většina nic nezmění, ale některá pomůže mikrobu přežít lék nebo imunitní systém. Mikroby s užitečnou mutací přežijí a namnoží se, a tak se časem rozšíří odolné kmeny. Virus chřipky například pomalu mění povrchové bílkoviny, takže ho starší protilátky poznávají hůř.

**Ve hře:** Na začátku každé vlny mutace zvýší rezistenci vůči typům poškození, kterých bylo v předchozí vlně nejvíc, a vůči těm, kterých bylo málo, ji mírně sníží. Rezistence platí pro všechny patogeny v runu a snižuje poškození daného typu, které dostávají.

**Ve skutečnosti:** Skutečné mutace jsou náhodné a nemíří na to, jakým poškozením na ně tělo útočí. Rezistence vzniká přírodním výběrem, zvlášť v každém kmeni, a nepřeskočí třeba z viru na houbu. Rezistence na antibiotika navíc neznamená, že je odolné tvoje tělo. Odolné jsou mikroby.

**Zajímavost:** Bakterie si můžou geny rezistence předávat na malých kroužcích DNA zvaných plazmidy, a to nejen vlastním potomkům.

*Zdroje:* [OpenStax Microbiology, 14.5 Drug Resistance](https://openstax.org/books/microbiology/pages/14-5-drug-resistance); [OpenStax Microbiology, 11.5 Mutations](https://openstax.org/books/microbiology/pages/11-5-mutations); [OpenStax Microbiology, 15.3 Virulence Factors of Bacterial and Viral Pathogens](https://openstax.org/books/microbiology/pages/15-3-virulence-factors-of-bacterial-and-viral-pathogens); [CDC, About Antimicrobial Resistance](https://www.cdc.gov/antimicrobial-resistance/about/index.html)

### E15. Horečka

**Jak to funguje:** Teplotu těla řídí hypotalamus, část mozku. Při infekci látky zvané pyrogeny posunou jeho „termostat“ výš a tělo se zahřeje. Horečka povzbudí bílé krvinky v zabíjení patogenů a může zpomalit růst mnoha mikrobů.

**Ve hře:** Horečka je schopnost: na krátkou dobu zpomalí všechny patogeny na bojišti. Pak se musí nabít, než ji půjde použít znovu.

**Ve skutečnosti:** Horečka patogeny při pohybu nezpomaluje, ztěžuje jim život jinak, třeba tím, že brzdí jejich růst. Příliš vysoká horečka je nebezpečná: nad zhruba 42 °C může ohrozit život.

**Zajímavost:** Většině mikrobů, které napadají člověka, se nejlépe daří kolem 35 °C, tedy zhruba při teplotě těla. Proto je pár stupňů navíc dokáže přibrzdit.

*Zdroje:* [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever)

### E16. Zánět

**Jak to funguje:** Zánět je reakce těla na zranění nebo infekci. Cévy se rozšíří a víc propouštějí, takže na místo proudí víc tekutiny a bílých krvinek. Pomáhá odstranit patogeny a mrtvé buňky a nastartuje hojení.

**Ve hře:** Zánět je schopnost: na krátkou dobu zvýší veškeré poškození, které patogeny dostávají. Pak se musí nabít, než ho půjde použít znovu.

**Ve skutečnosti:** Zánět nezesiluje každý útok, přivádí na místo víc obránců a zásob. Příliš silný nebo dlouhý zánět poškozuje i vlastní tkáň.

**Zajímavost:** Zánět má pět viditelných znaků: zarudnutí, otok, teplo, bolest a omezenou funkci postižené části těla.

*Zdroje:* [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever)

### E17. Očkování

**Jak to funguje:** Vakcína ukáže imunitnímu systému neškodnou podobu nebo část patogenu. Tělo zareaguje jako na mírnou infekci a vytvoří paměťové buňky. Když pak přijde skutečný patogen, imunita odpoví mnohem rychleji a silněji.

**Ve hře:** Očkování je schopnost, která hned sníží nejvyšší rezistenci všech patogenů. Pak se musí nabít, než ji půjde použít znovu.

**Ve skutečnosti:** Vakcína patogen ani jeho odolnost neoslabí, předem trénuje imunitní paměť. Dostává se před infekcí, ne uprostřed boje.

**Zajímavost:** Když je imunních dost lidí, nemoc se skoro nemá jak šířit, a to chrání i ty, kdo očkovaní být nemůžou. Říká se tomu kolektivní imunita.

*Zdroje:* [OpenStax Microbiology, 18.5 Vaccines](https://openstax.org/books/microbiology/pages/18-5-vaccines); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

### E18. Imunologická paměť

**Jak to funguje:** Po prvním setkání s patogenem zůstanou v těle paměťové B- a T-lymfocyty. Když se stejný patogen vrátí, zareagují rychleji a silněji než poprvé. Proto některé nemoci člověk obvykle prodělá jen jednou.

**Ve hře:** Paměť je měna, kterou získáš při každém konci runu podle nejvyšší dosažené vlny a poražených bossů. Utrácíš ji za adaptace ve stromu paměti, které posílí každý další run.

**Ve skutečnosti:** Skutečná paměť je specifická: chrání jen proti patogenu, se kterým se setkala, ne proti všemu. Ve hře paměť posiluje celou obranu najednou.

**Zajímavost:** Paměť funguje jen proti stejnému patogenu: kdo prodělal plané neštovice, není tím chráněný proti spalničkám.

*Zdroje:* [OpenStax Microbiology, 18.1 Overview of Specific Adaptive Immunity](https://openstax.org/books/microbiology/pages/18-1-overview-of-specific-adaptive-immunity); [OpenStax Microbiology, 18.4 B Lymphocytes and Humoral Immunity](https://openstax.org/books/microbiology/pages/18-4-b-lymphocytes-and-humoral-immunity); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

### E19. Apoptóza

**Jak to funguje:** Apoptóza je programovaná buněčná smrt, řízená „sebevražda“ buňky. Buňka se úhledně rozloží zevnitř, aniž by se její obsah vylil ven, a zbytky uklidí fagocyty. Cytotoxické T-lymfocyty a přirození zabíječi (NK buňky) ji používají ke zničení napadených buněk, aniž by se patogeny uvnitř dostaly ven.

**Ve hře:** Apoptóza na tvůj pokyn během runu odstraní imunitní buňku. Uvolní její pozici a vrátí část ATP do ní vložených, takže můžeš změnit sestavu, třeba po mutaci.

**Ve skutečnosti:** Po skončení infekce většina imunitních buněk, které bojovaly, opravdu zahyne apoptózou, protože už nejsou potřeba. Zůstanou jen paměťové buňky. Vrácení ATP je ale pravidlo hry.

**Zajímavost:** Apoptóza odstraňuje i vadné T-lymfocyty dřív, než dozrají: odhaduje se, že v brzlíku zanikne asi 98 % vyvíjejících se T-lymfocytů.

*Zdroje:* [OpenStax Microbiology, 18.3 T Lymphocytes and Cellular Immunity](https://openstax.org/books/microbiology/pages/18-3-t-lymphocytes-and-cellular-immunity); [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses); [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response); [OpenStax Biology 2e, 42.1 Innate Immune Response](https://openstax.org/books/biology-2e/pages/42-1-innate-immune-response)

## Zajímavosti na konci Runu

**F1.** Při nemoci můžou mízní uzliny na krku otéct. Otok způsobuje zánět uvnitř uzlin, které s infekcí bojují.  
*Zdroje:* [OpenStax Microbiology, 25.1 Anatomy of the Circulatory and Lymphatic Systems](https://openstax.org/books/microbiology/pages/25-1-anatomy-of-the-circulatory-and-lymphatic-systems)

**F2.** Fagocytózu, tedy jak buňky požírají mikroby, poprvé pozoroval v 80. letech 19. století Ilja Mečnikov. Viděl ji u mořských hvězdic a později dostal Nobelovu cenu.  
*Zdroje:* [OpenStax Microbiology, 17.4 Pathogen Recognition and Phagocytosis](https://openstax.org/books/microbiology/pages/17-4-pathogen-recognition-and-phagocytosis)

**F3.** Makrofágy mají v různých orgánech různá jména: v mozku jsou to buňky mikroglie, v játrech Kupfferovy buňky a v plicích „prachové buňky“.  
*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses)

**F4.** Hnis jsou hlavně pozůstatky bitvy: nahromaděné neutrofily, mrtvé buňky a tekutina v místě infekce.  
*Zdroje:* [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever); [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses)

**F5.** Slovo vakcína pochází z latinského vacca, tedy „kráva“. Edward Jenner chránil lidi před pravými neštovicemi pomocí kravských neštovic, mírnější nemoci krav.  
*Zdroje:* [OpenStax Microbiology, 18.5 Vaccines](https://openstax.org/books/microbiology/pages/18-5-vaccines)

**F6.** Za ideálních podmínek zdvojnásobí bakterie E. coli svůj počet za pouhých 20 minut. Takovým tempem by se z jedné buňky za sedm hodin teoreticky stalo přes dva miliony.  
*Zdroje:* [OpenStax Microbiology, 9.1 How Microbes Grow](https://openstax.org/books/microbiology/pages/9-1-how-microbes-grow)

**F7.** Horečka není porucha řízení teploty: látky zvané pyrogeny posunou mozkový „termostat“ na vyšší hodnotu.  
*Zdroje:* [OpenStax Microbiology, 17.5 Inflammation and Fever](https://openstax.org/books/microbiology/pages/17-5-inflammation-and-fever)

**F8.** V tvém těle a na něm žije zhruba tolik bakterií, kolik máš lidských buněk. Starší odhady uváděly dokonce desetkrát víc.  
*Zdroje:* [OpenStax Microbiology, 4.1 Prokaryote Habitats, Relationships, and Microbiomes](https://openstax.org/books/microbiology/pages/4-1-prokaryote-habitats-relationships-and-microbiomes)

**F9.** Pravé neštovice byly první infekční nemocí v dějinách, kterou se podařilo vymýtit z běžné populace, a to v roce 1977 díky celosvětovému očkování.  
*Zdroje:* [OpenStax Microbiology, 22.3 Viral Infections of the Respiratory Tract](https://openstax.org/books/microbiology/pages/22-3-viral-infections-of-the-respiratory-tract)

**F10.** Neutrofily umějí vymrštit síť z vlastní DNA posetou bílkovinami proti mikrobům, do které mikroby chytí a zabijí.  
*Zdroje:* [OpenStax Microbiology, 17.3 Cellular Defenses](https://openstax.org/books/microbiology/pages/17-3-cellular-defenses)

**F11.** V Číně se už v 10. století lidé chránili před pravými neštovicemi úmyslnou nákazou materiálem ze strupů nemocných, staletí před moderními vakcínami.  
*Zdroje:* [OpenStax Microbiology, 18.5 Vaccines](https://openstax.org/books/microbiology/pages/18-5-vaccines)

**F12.** Když paměťové B-lymfocyty potkají patogen podruhé, vyrobí desetkrát až stokrát víc protilátek než při první odpovědi.  
*Zdroje:* [OpenStax Biology 2e, 42.2 Adaptive Immune Response](https://openstax.org/books/biology-2e/pages/42-2-adaptive-immune-response)

**F13.** Očkování proti chřipce se doporučuje každý rok, protože viry chřipky se neustále mění a ochrana z vakcíny časem slábne.  
*Zdroje:* [CDC, Key Facts About Seasonal Flu Vaccine](https://www.cdc.gov/flu/vaccines/keyfacts.html); [OpenStax Microbiology, 15.3 Virulence Factors of Bacterial and Viral Pathogens](https://openstax.org/books/microbiology/pages/15-3-virulence-factors-of-bacterial-and-viral-pathogens)

**F14.** Kvasinku Candida nosí na kůži a v těle skoro každý. Většinou nezpůsobuje vůbec žádné potíže.  
*Zdroje:* [CDC, Candidiasis Basics](https://www.cdc.gov/candidiasis/about/index.html); [OpenStax Microbiology, 23.5 Fungal Infections of the Reproductive System](https://openstax.org/books/microbiology/pages/23-5-fungal-infections-of-the-reproductive-system)

**F15.** Buňka napadená virem vypouští interferony, poplašné signály, které sousedním buňkám říkají, ať se proti viru připraví.  
*Zdroje:* [OpenStax Microbiology, 17.2 Chemical Defenses](https://openstax.org/books/microbiology/pages/17-2-chemical-defenses)

**F16.** Rezistence na penicilin byla poprvé zaznamenána už v roce 1945. Dnes penicilinu odolává přes 90 % bakterií Staphylococcus aureus z nemocných.  
*Zdroje:* [OpenStax Microbiology, 14.5 Drug Resistance](https://openstax.org/books/microbiology/pages/14-5-drug-resistance)

**F17.** Krevničky škodí hlavně svými vajíčky: příznaky nemoci způsobuje především reakce těla na ně.  
*Zdroje:* [WHO, Schistosomiasis fact sheet](https://www.who.int/news-room/fact-sheets/detail/schistosomiasis)

**F18.** Někteří cizopasní červi si povrch pokrývají cukry, které vypadají jako vlastní molekuly těla, a imunitní systém je tak přehlédne.  
*Zdroje:* [OpenStax Microbiology, 15.4 Virulence Factors of Eukaryotic Pathogens](https://openstax.org/books/microbiology/pages/15-4-virulence-factors-of-eukaryotic-pathogens)

**F19.** Rebecca Lancefieldová začala v roce 1933 třídit streptokoky podle povrchových bílkovin. Dnes známe přes 80 kmenů streptokoků skupiny A.  
*Zdroje:* [OpenStax Microbiology, 3.3 Unique Characteristics of Prokaryotic Cells](https://openstax.org/books/microbiology/pages/3-3-unique-characteristics-of-prokaryotic-cells)

**F20.** Antibiotika můžou zahubit i užitečné střevní bakterie. Přirozeně odolná bakterie Clostridium difficile se pak může přemnožit a způsobit těžký průjem.  
*Zdroje:* [OpenStax Biology 2e, 22.5 Beneficial Prokaryotes](https://openstax.org/books/biology-2e/pages/22-5-beneficial-prokaryotes)
