import type { ImmunopediaTexts } from './types';

/** Czech Immunopedia texts. Same content as `en.ts`; sources are in `src/data/immunopedia.ts`. */
export const cs: ImmunopediaTexts = {
  entries: {
    lymphNode: {
      title: 'Mízní uzlina',
      summary:
        'Mízní uzliny jsou malé orgány tvaru fazole rozeseté po celém těle. Tekutina z tkání, míza neboli lymfa, jimi protéká jako filtrem. Uvnitř čekají lymfocyty, makrofágy a dendritické buňky, které patogeny unášené mízou zachytí a zničí.',
      inGame:
        'Uzlina stojí uprostřed bojiště a sama střílí po patogenech neutrálním poškozením. Brání ji imunitní buňky na pozicích kolem ní. Když padne, run končí kolapsem.',
      inReality:
        'Skutečná uzlina po ničem nestřílí: je to místo setkání, kde se najdou a namnoží právě ty lymfocyty, které umějí daný patogen rozpoznat. Patogeny k ní ani nelezou přes otevřený prostor, přinese je míza.',
      funFact:
        'Slezina dělá pro krev něco podobného jako uzliny pro mízu: filtruje ji a zachytává v ní patogeny.',
    },
    macrophage: {
      title: 'Makrofág',
      summary:
        'Makrofág je velká bílá krvinka, která požírá patogeny. Obalí mikroba, vtáhne ho dovnitř do váčku a rozloží ho enzymy. Mnoho makrofágů žije ve tkáních už od doby před narozením. Další vznikají z monocytů, které opustí krev, třeba při infekci.',
      inGame:
        'Makrofág dává fagocytózní poškození na krátký dosah. Oslabený patogen pohltí celý a pak chvíli tráví, než znovu zaútočí.',
      inReality:
        'Skutečný makrofág patogen nejdřív neubíjí, rovnou spolkne celého mikroba. Trávení ve váčku zvaném fagolyzozom ale chvíli trvá. Hra z toho dělá poškození, po kterém přijde pohlcení a trávení.',
      funFact:
        'Makrofágy po bitvě uklízejí: pár dní po začátku infekce pomáhají odklidit hnis z mrtvých neutrofilů a buněk.',
    },
    neutrophil: {
      title: 'Neutrofil',
      summary:
        'Neutrofily jsou bílé krvinky, které rychle spěchají k infekci, hlavně proti bakteriím. Mikroby pohlcují a zabíjejí je jedovatými formami kyslíku, které vznikají při takzvaném oxidačním vzplanutí. V zrníčkách nosí další látky proti mikrobům.',
      inGame:
        'Neutrofil dává chemické poškození oxidačním vzplanutím: zasáhne cíl i všechny patogeny v malém okruhu kolem něj a nakrátko je zpomalí.',
      inReality:
        'Skutečné oxidační vzplanutí probíhá hlavně uvnitř neutrofilu, ve váčku se spolknutým mikrobem, ne jako exploze v okolí. Patogeny nezpomaluje. Zpomalení i plošné poškození přidává hra kvůli hratelnosti.',
      funFact:
        'Jádro neutrofilu je rozdělené na tři až pět laloků spojených tenkými vlákny, takže se pod mikroskopem snadno pozná.',
    },
    bCell: {
      title: 'B-lymfocyt',
      summary:
        'B-lymfocyt je bílá krvinka, která rozpozná jednu konkrétní cizí molekulu, antigen. Po aktivaci se množí a jeho potomci vyrábějí protilátky, bílkoviny ve tvaru písmene Y, které se na antigen přichytí. Patogen obalený protilátkami fagocyty snáz uchopí a sežerou. Tomu se říká opsonizace.',
      inGame:
        'B-lymfocyt střílí protilátky jako projektily na dlouhý dosah a dává cílené poškození. Zasažený patogen je chvíli opsonizovaný a dostává víc poškození ze všech zdrojů, i od uzliny.',
      inReality:
        'B-lymfocyt protilátky sám nestřílí. Vypouštějí je do krve a mízy jeho potomci, plazmatické buňky. Protilátky patogen obvykle nezabijí samy: zabrání mu proniknout do buněk, označí ho pro fagocyty a spustí další obranu.',
      funFact:
        'Fagocyt chytá opsonizovaný patogen za nožičku písmene Y na protilátce, zatímco její dvě ramena drží patogen.',
    },
    dendriticCell: {
      title: 'Dendritická buňka',
      summary:
        'Dendritické buňky hlídají v kůži a sliznicích, kudy do těla vstupuje mnoho patogenů. Patogeny pohlcují, s mízou putují do mízní uzliny a tam ukazují jejich kousky T-lymfocytům. Tato prezentace antigenu aktivuje T-lymfocyty proti danému patogenu a část z nich pak pomáhá aktivovat B-lymfocyty.',
      inGame:
        'Dendritická buňka neútočí. Její prezentace antigenu zvyšuje poškození imunitních buněk na blízkých pozicích a zmenšuje nárůst rezistence při každé mutaci.',
      inReality:
        'Dendritické buňky aktivují hlavně T-lymfocyty, ne sousední makrofágy nebo neutrofily. Dělají to v mízních uzlinách, kam kousky patogenů přinesou z místa infekce. Na to, jak patogeny mutují, nemají vliv. Tuhle část si hra vymyslela.',
      funFact:
        'Kousky bílkovin ukazuje na svém povrchu skoro každá buňka těla. Profesionálové na prezentaci antigenu jsou ale jen tři: dendritické buňky, makrofágy a B-lymfocyty.',
    },
    macrophageDifferentiation: {
      title: 'Diferenciace makrofágu',
      summary:
        'Signály z okolí posouvají makrofágy do různých rolí. Makrofágy M1 jsou zánětlivé: zabíjejí mikroby a čistí ránu od odumřelé tkáně. Makrofágy M2 zánět tlumí a pomáhají tkáni se zahojit.',
      inGame:
        'Makrofág M1 pohlcuje dřív, opsonizované patogeny ještě dřív, a rychleji tráví. Makrofág M2 dává méně poškození a nepohlcuje, zato opravou tkáně léčí uzlinu.',
      inReality:
        'M1 a M2 nejsou dva pevné typy, ale konce plynulé škály a většina makrofágů je někde mezi. Nikdo nevolí jednou provždy: signály z tkáně roli buňky průběžně mění.',
      funFact:
        'Makrofágy umějí roli změnit: v hojící se ráně zpočátku převládají buňky podobné M1 a mnohé se později promění v buňky podobné M2, které pomáhají tkáň obnovit.',
    },
    neutrophilDifferentiation: {
      title: 'Diferenciace neutrofilu',
      summary:
        'Neutrofily mají víc zbraní než jen pohlcování mikrobů. Při degranulaci vypustí do okolní tkáně jedovaté látky ze svých zrníček. Při NETóze vymrští síť z vlastní DNA posetou bílkovinami proti mikrobům: neutrofilní extracelulární past, zkráceně NET.',
      inGame:
        'NETotický neutrofil útočí pomaleji, ale každým útokem rozprostře síť NET, která silně zpomaluje patogeny a sama nepoškozuje. Zásahy degranulujícího neutrofilu způsobují degranulaci, chemické poškození v čase, ale už nezpomalují.',
      inReality:
        'Nejde o dva různé druhy neutrofilů: neutrofily můžou podle situace pohlcovat, degranulovat nebo vymrštit síť, a při tom často zahynou. Skutečná síť NET mikroby zachytí a její bílkoviny je můžou i zabíjet.',
      funFact:
        'Sítě NET i jedy z degranulace můžou poškodit i vlastní buňky těla. Tělo je většinou opraví, ale když je sítí příliš, můžou přispívat ke krevním sraženinám a autoimunitním nemocem.',
    },
    bCellDifferentiation: {
      title: 'Diferenciace B-lymfocytu',
      summary:
        'Aktivovaný B-lymfocyt se namnoží a jeho potomci převezmou jednu ze dvou rolí. Plazmatické buňky jsou továrny na protilátky, které jich vypouštějí obrovské množství. Paměťové B-lymfocyty tiše čekají a rychle zareagují, kdyby se stejný patogen někdy vrátil.',
      inGame:
        'Plazmatická buňka každým útokem vystřelí několik slabých protilátek na různé patogeny, takže jich opsonizuje mnohem víc. Paměťový B-lymfocyt střílí silné protilátky na patogen s nejvíc HP a jeho opsonizace je silnější a trvá déle.',
      inReality:
        'Oba druhy vznikají ze stejných množících se B-lymfocytů a tělo tvoří oba najednou, bez volby. Paměťové B-lymfocyty v první bitvě nebojují. Jejich výhoda se ukáže až při další infekci, kdy se promění v plazmatické buňky a tvoří protilátky, které se váží pevněji.',
      funFact:
        'Plazmatické buňky z opakované infekce obvykle žijí déle než ty z první, takže hladina protilátek zůstává vysoko déle.',
    },
    dendriticCellDifferentiation: {
      title: 'Diferenciace dendritické buňky',
      summary:
        'Dendritických buněk je víc druhů. Konvenční dendritické buňky se specializují na prezentaci antigenu, která aktivuje T-lymfocyty. Plazmacytoidní dendritické buňky se specializují na poplach proti virům: v krátké době vypustí obrovské množství interferonu.',
      inGame:
        'Konvenční dendritická buňka posiluje sousedy víc, ale už nezpomaluje mutaci. Plazmacytoidní dendritická buňka posiluje sousedy jen trochu, zato mutaci silně zpomaluje.',
      inReality:
        'Plazmacytoidní dendritické buňky opouštějí kostní dřeň už hotové. Dendritická buňka si svůj druh nevybírá uprostřed boje. Interferon pomáhá okolním buňkám odolat virům a brzdí jejich množení. Hra to přehání na zpomalení mutace všech patogenů.',
      funFact:
        'Plazmacytoidní znamená „podobná plazmatické buňce“: pod mikroskopem tyto dendritické buňky vypadají jako plazmatické buňky, které tvoří protilátky.',
    },
    streptococcus: {
      title: 'Streptokok',
      summary:
        'Streptokoky jsou kulovité bakterie, které často drží pohromadě v řetízcích. Některé druhy žijí neškodně v krku a na kůži, jiné způsobují nemoci. Streptococcus pyogenes je nejčastější bakteriální příčinou zánětu hrdla, streptokokové angíny, a způsobuje i kožní infekce.',
      inGame:
        'Streptokok je základní patogen s průměrnou rychlostí i zdravím. První vlny tvoří jen streptokoky a později doplňují každou vlnu.',
      inReality:
        'Skutečné streptokoky na mízní uzlinu nepochodují, množí se v krku, na kůži nebo v ráně. Některé se fagocytům brání lepkavým pouzdrem nebo povrchovými M proteiny.',
      funFact:
        'Název Streptococcus pochází z řečtiny: streptos znamená „zakroucený“ a kokkos „zrnko“. Kulaté buňky se totiž řadí za sebou do zakroucených řetízků.',
    },
    influenza: {
      title: 'Chřipka',
      summary:
        'Chřipku způsobuje virus influenza. Je to nakažlivá nemoc nosu, krku a někdy i plic. Virus není buňka: aby se namnožil, musí proniknout do hostitelské buňky a přimět ji vyrábět nové viry. Virus chřipky napadá buňky výstelky dýchacích cest.',
      inGame:
        'Chřipka přichází v rojích: je rychlá a slabá a chodí ve skupinách. Proti ní pomáhá plošné poškození.',
      inReality:
        'Virus je mnohem menší než kterákoli imunitní buňka a množí se uvnitř buněk těla, kde se fagocytům schová. Imunitní systém proti němu bojuje hlavně protilátkami, interferonem a zabíjením napadených buněk.',
      funFact:
        'Viry chřipky typu A napadají nejen lidi, ale i prasata, koně, a dokonce velryby. Přirozeně ale žijí hlavně v divokých vodních ptácích.',
    },
    candida: {
      title: 'Candida',
      summary:
        'Candida je kvasinka, jednobuněčná houba. U většiny lidí žije neškodně na kůži, v ústech, ve střevě a jinde v těle. Infekci, třeba moučnivku v ústech, způsobí, až když se přemnoží, například po antibiotikách nebo při oslabené imunitě.',
      inGame:
        'Candida je tank: pomalá, velká a odolná. Po zničení se rozpadne na několik malých rychlých spor Candidy.',
      inReality:
        'Mrtvá Candida se na spory nerozpadá. Kvasinky se množí pučením: z mateřské buňky vyroste menší dceřiná buňka. Těmto pučícím buňkám se říká blastokonidie a z nich vycházejí spory Candidy ve hře.',
      funFact:
        'Candida albicans umí měnit podobu: kromě jednotlivých kulatých buněk může růst i jako řetízky protáhlých buněk nebo dlouhá vlákna.',
    },
    schistosoma: {
      title: 'Schistosoma',
      summary:
        'Schistosoma neboli krevnička je cizopasný červ, krevní motolice. Její larvy plavou ve sladké vodě, provrtají se kůží a putují krevním řečištěm. Dospělí červi žijí v cévách a většinu škod způsobuje reakce těla na jejich vajíčka.',
      inGame:
        'Schistosoma je boss každé vlny s bossem: obrovská, pomalá a regeneruje se. Opsonizace její regeneraci zastaví a pohltit ji nelze. Když doleze k uzlině, rychle ji ničí.',
      inReality:
        'Schistosoma není mikrob, ale mnohobuněčný živočich, mnohem větší než kterákoli imunitní buňka, takže ji fagocyty spolknout nemůžou. Před imunitou se schovává tak, že se pokrývá molekulami, které vypadají jako vlastní molekuly těla. Poškozený povrch si umí obnovovat pomocí kmenových buněk. Že jeho obnovu zastaví protilátky, si vymyslela hra.',
      funFact:
        'Krevničky člověka nakazí provrtáním kůže. Ostatní motolice, které lidem škodí, se do těla dostávají hlavně s jídlem, třeba se syrovou rybou, krabem nebo vodními rostlinami.',
    },
    resistanceMutation: {
      title: 'Rezistence a mutace',
      summary:
        'Mutace je náhodná změna v genech mikroba. Většina nic nezmění, ale některá pomůže mikrobu přežít lék nebo imunitní systém. Mikroby s užitečnou mutací přežijí a namnoží se, a tak se časem rozšíří odolné kmeny. Virus chřipky například pomalu mění povrchové bílkoviny, takže ho starší protilátky poznávají hůř.',
      inGame:
        'Na začátku každé vlny mutace zvýší rezistenci vůči typům poškození, kterých bylo v předchozí vlně nejvíc, a vůči těm, kterých bylo málo, ji mírně sníží. Rezistence platí pro všechny patogeny v runu a snižuje poškození daného typu, které dostávají.',
      inReality:
        'Skutečné mutace jsou náhodné a nemíří na to, jakým poškozením na ně tělo útočí. Rezistence vzniká přírodním výběrem, zvlášť v každém kmeni, a nepřeskočí třeba z viru na houbu. Rezistence na antibiotika navíc neznamená, že je odolné tvoje tělo. Odolné jsou mikroby.',
      funFact:
        'Bakterie si můžou geny rezistence předávat na malých kroužcích DNA zvaných plazmidy, a to nejen vlastním potomkům.',
    },
    fever: {
      title: 'Horečka',
      summary:
        'Teplotu těla řídí hypotalamus, část mozku. Při infekci látky zvané pyrogeny posunou jeho „termostat“ výš a tělo se zahřeje. Horečka povzbudí bílé krvinky v zabíjení patogenů a může zpomalit růst mnoha mikrobů.',
      inGame:
        'Horečka je schopnost: na krátkou dobu zpomalí všechny patogeny na bojišti. Pak se musí nabít, než ji půjde použít znovu.',
      inReality:
        'Horečka patogeny při pohybu nezpomaluje, ztěžuje jim život jinak, třeba tím, že brzdí jejich růst. Velmi vysoká horečka je nebezpečná a kolem 42 °C už ohrožuje život.',
      funFact:
        'Většině mikrobů, které napadají člověka, se nejlépe daří zhruba při běžné teplotě těla. Pár stupňů navíc proto může některé z nich přibrzdit.',
    },
    inflammation: {
      title: 'Zánět',
      summary:
        'Zánět je reakce těla na zranění nebo infekci. Cévy se rozšíří a víc propouštějí, takže na místo proudí víc tekutiny a bílých krvinek. Pomáhá odstranit patogeny a mrtvé buňky a nastartuje hojení.',
      inGame:
        'Zánět je schopnost: na krátkou dobu zvýší veškeré poškození, které patogeny dostávají. Pak se musí nabít, než ho půjde použít znovu.',
      inReality:
        'Zánět nezesiluje každý útok, přivádí na místo víc obránců a zásob. Příliš silný nebo dlouhý zánět poškozuje i vlastní tkáň.',
      funFact: 'Zánět má pět klasických příznaků: zarudnutí, otok, teplo, bolest a omezenou funkci postižené části těla.',
    },
    vaccination: {
      title: 'Očkování',
      summary:
        'Vakcína ukáže imunitnímu systému neškodnou podobu nebo část patogenu, případně dá tělu návod, jak si takovou část samo vyrobit. Tělo na ni zareaguje a vytvoří paměťové buňky. Když pak přijde skutečný patogen, imunita odpoví mnohem rychleji a silněji.',
      inGame:
        'Očkování je schopnost, která hned sníží nejvyšší rezistenci všech patogenů. Pak se musí nabít, než ji půjde použít znovu.',
      inReality:
        'Vakcína patogen ani jeho odolnost neoslabí, předem trénuje imunitní paměť. Dostává se většinou před infekcí, ne uprostřed boje. Výjimkou je třeba vzteklina, proti které se očkuje i hned po kousnutí.',
      funFact:
        'Když je imunních dost lidí, nemoc se skoro nemá jak šířit, a to chrání i ty, kdo očkovaní být nemůžou. Říká se tomu kolektivní imunita.',
    },
    immunologicalMemory: {
      title: 'Imunologická paměť',
      summary:
        'Po prvním setkání s patogenem zůstanou v těle paměťové B- a T-lymfocyty. Když se stejný patogen vrátí, zareagují rychleji a silněji než poprvé. Proto některé nemoci člověk obvykle prodělá jen jednou.',
      inGame:
        'Paměť je měna, kterou získáš při každém konci runu podle nejvyšší dosažené vlny a poražených bossů. Utrácíš ji za adaptace ve stromu paměti, které posílí každý další run.',
      inReality:
        'Skutečná paměť je specifická: chrání proti patogenu, se kterým se setkala, někdy i proti jeho blízkým příbuzným, ale ne proti všemu. Ve hře paměť posiluje celou obranu najednou.',
      funFact:
        'Paměť někdy zabere i na blízkého příbuzného: kdo prodělal mírné kravské neštovice, byl chráněný i před pravými. Proti spalničkám mu to ale nepomohlo.',
    },
    apoptosis: {
      title: 'Apoptóza',
      summary:
        'Apoptóza je programovaná buněčná smrt, řízená „sebevražda“ buňky. Buňka se úhledně rozloží zevnitř, aniž by se její obsah vylil ven, a zbytky uklidí fagocyty. Cytotoxické T-lymfocyty a přirození zabíječi (NK buňky) ji používají ke zničení napadených buněk, a brání tak patogenům uvnitř v množení a šíření.',
      inGame:
        'Apoptóza na tvůj pokyn během runu odstraní imunitní buňku. Uvolní její pozici a vrátí část ATP do ní vložených, takže můžeš změnit sestavu, třeba po mutaci.',
      inReality:
        'Po skončení infekce většina lymfocytů, které bojovaly, opravdu zahyne apoptózou, protože už nejsou potřeba. Zůstanou hlavně paměťové buňky a část plazmatických buněk, které dál tvoří protilátky. Vrácení ATP je ale pravidlo hry.',
      funFact:
        'Apoptóza odstraňuje i nevhodné T-lymfocyty dřív, než dozrají: odhaduje se, že v brzlíku zanikne asi 95 % vyvíjejících se T-lymfocytů.',
    },
  },
  facts: {
    swollenLymphNodes:
      'Při nemoci můžou mízní uzliny na krku otéct. Množí se v nich totiž lymfocyty, které s infekcí bojují.',
    phagocytosisInStarfish:
      'Že buňky požírají vetřelce, a tím brání tělo, objevil v 80. letech 19. století Ilja Mečnikov. Všiml si toho u larev mořských hvězdic a v roce 1908 dostal Nobelovu cenu.',
    tissueMacrophageNames:
      'Makrofágy mají v různých orgánech různá jména: v mozku jsou to buňky mikroglie, v játrech Kupfferovy buňky a v plicích „prachové buňky“.',
    pusIsNeutrophils:
      'Hnis jsou hlavně pozůstatky bitvy: nahromaděné neutrofily, mrtvé buňky a tekutina v místě infekce.',
    vaccineNamedAfterCows:
      'Slovo vakcína pochází z latinského vacca, tedy „kráva“. Edward Jenner chránil lidi před pravými neštovicemi pomocí kravských neštovic, mírnější nemoci krav.',
    bacteriaDoubling:
      'Za ideálních podmínek zdvojnásobí bakterie E. coli svůj počet za pouhých 20 minut. Takovým tempem by se z jedné buňky za sedm hodin teoreticky stalo přes dva miliony.',
    feverThermostat:
      'Horečka není porucha řízení teploty: látky zvané pyrogeny posunou mozkový „termostat“ na vyšší hodnotu.',
    bacteriaInTheBody:
      'V tvém těle a na něm žije zhruba tolik bakterií, kolik máš lidských buněk. Starší odhady uváděly dokonce desetkrát víc.',
    smallpoxEradicated:
      'Pravé neštovice byly první infekční nemocí v dějinách, kterou se podařilo vymýtit, a to díky celosvětovému očkování. Poslední přirozený případ byl v roce 1977 a v roce 1980 je WHO prohlásila za vymýcené.',
    neutrophilNets:
      'Neutrofily umějí vymrštit síť z vlastní DNA posetou bílkovinami proti mikrobům, do které mikroby chytí a můžou je tam i zabít.',
    variolationInChina:
      'V Číně se lidé chránili před pravými neštovicemi úmyslnou nákazou materiálem ze strupů nemocných nejpozději v 16. století, dávno před první vakcínou.',
    secondaryResponse:
      'Když paměťové B-lymfocyty potkají patogen podruhé, jejich potomci vyrobí protilátky rychleji a mnohem víc než při první odpovědi.',
    fluVaccineEveryYear:
      'Očkování proti chřipce se doporučuje každý rok, protože viry chřipky se neustále mění a ochrana z vakcíny časem slábne.',
    candidaLivesInUs:
      'Kvasinku Candida nosí na kůži nebo v těle většina lidí. Většinou nezpůsobuje vůbec žádné potíže.',
    interferonWarning:
      'Buňka napadená virem vypouští interferony, poplašné signály, které sousedním buňkám říkají, ať se proti viru připraví.',
    penicillinResistance:
      'Bakterie odolné vůči penicilinu se objevily už ve 40. letech 20. století, jen pár let po jeho zavedení. Dnes mu odolává většina bakterií Staphylococcus aureus z nemocných.',
    schistosomaEggs:
      'Krevničky škodí hlavně svými vajíčky: příznaky nemoci způsobuje především reakce těla na ně.',
    helminthDisguise:
      'Někteří cizopasní červi si povrch pokrývají cukry, které vypadají jako vlastní molekuly těla, takže je imunitní systém hůř pozná.',
    strepStrains:
      'Rebecca Lancefieldová v roce 1933 rozdělila streptokoky do skupin podle cukrů v jejich buněčné stěně. Jen ve skupině A dnes podle povrchového M proteinu rozlišujeme přes 275 typů.',
    antibioticsAndGutBacteria:
      'Antibiotika můžou zahubit i užitečné střevní bakterie, které brání množení těch škodlivých. Odolná bakterie Clostridioides difficile se pak může přemnožit a způsobit těžký průjem.',
  },
};
