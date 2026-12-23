import type { ImmunopediaTexts } from './types';

/** English Immunopedia texts (source of truth). Sources are in `src/data/immunopedia.ts`. */
export const en: ImmunopediaTexts = {
  entries: {
    lymphNode: {
      title: 'Lymph Node',
      summary:
        'Lymph nodes are small, bean-shaped organs spread throughout the body. Fluid from the tissues, called lymph, flows through them like through a filter. Inside wait lymphocytes, macrophages and dendritic cells, which catch and destroy pathogens carried in the lymph.',
      inGame:
        'The Lymph Node stands in the middle of the battlefield and fires at Pathogens with its own Neutral damage. Immune Cells in the Slots around it defend it, and if it falls, the Run ends in Collapse.',
      inReality:
        'A real lymph node does not shoot at anything: it is a meeting place where exactly those lymphocytes that can recognise a given pathogen are found and multiply. Pathogens also do not crawl towards it across open space; they arrive carried by the lymph.',
      funFact:
        'The spleen does for blood something similar to what lymph nodes do for lymph: it filters it and captures pathogens.',
    },
    macrophage: {
      title: 'Macrophage',
      summary:
        'A macrophage is a large white blood cell that eats pathogens. It wraps itself around a microbe, pulls it inside a bubble and digests it with enzymes. Many macrophages have lived in the tissues since before birth. Others develop from monocytes that leave the blood, for example during an infection.',
      inGame:
        'The Macrophage deals Phagocytosis damage at short range. A weakened Pathogen it Engulfs whole, then spends a moment on Digestion before it attacks again.',
      inReality:
        'A real macrophage does not wear a pathogen down first; it swallows the whole microbe, and digesting it inside a bubble called a phagolysosome takes time. The game turns that into damage followed by Engulf and Digestion.',
      funFact:
        'Macrophages also clean up after a battle: a few days after an infection, they help clear away the pus made of dead neutrophils and cells.',
    },
    neutrophil: {
      title: 'Neutrophil',
      summary:
        'Neutrophils are white blood cells that rush quickly to an infection, mainly against bacteria. They swallow microbes and kill them with toxic forms of oxygen produced in a so-called oxidative burst. Their granules hold further antimicrobial substances.',
      inGame:
        'The Neutrophil deals Chemical damage with an Oxidative Burst: it hits its target and all Pathogens in a small area around it, and briefly Slows them.',
      inReality:
        'A real oxidative burst happens mostly inside the neutrophil, in the bubble with the swallowed microbe, not as an explosion in the surroundings. Pathogens are not slowed by it; the game adds the Slow and the area damage for gameplay.',
      funFact:
        'A neutrophil’s nucleus is split into three to five lobes linked by thin strands, which makes it easy to recognise under a microscope.',
    },
    bCell: {
      title: 'B Cell',
      summary:
        'A B cell is a lymphocyte that recognises one specific foreign molecule, an antigen. Once activated, it multiplies and its descendants produce antibodies, Y-shaped proteins that stick to that antigen. Antibodies coated on a pathogen make it easier for phagocytes to grab and eat it; this is called opsonization.',
      inGame:
        'The B Cell fires antibodies as projectiles at long range and deals Targeted damage. A hit Pathogen becomes Opsonized for a while and takes more damage from all sources, including the Lymph Node.',
      inReality:
        'A B cell does not fire antibodies itself: its descendants, plasma cells, release them into the blood and lymph. Antibodies usually do not kill a pathogen on their own; they keep it from entering cells, mark it for phagocytes and activate other defences.',
      funFact:
        'Phagocytes grab an opsonized pathogen by the trunk of the antibody’s Y, while its two arms hold on to the pathogen.',
    },
    dendriticCell: {
      title: 'Dendritic Cell',
      summary:
        'Dendritic cells keep watch in the skin and mucous membranes, where many pathogens enter. They swallow pathogens, travel with the lymph to a lymph node and show pieces of them to T cells there. This antigen presentation activates T cells against that particular pathogen, and some of these then help activate B cells.',
      inGame:
        'The Dendritic Cell does not attack. Its Antigen Presentation increases the damage of Immune Cells in nearby Slots and makes Resistance grow less at each Mutation.',
      inReality:
        'Dendritic cells mainly activate T cells, not the neighbouring macrophages or neutrophils. They do so in lymph nodes, where they bring pieces of pathogens from the site of infection. They do not affect how pathogens mutate; that part of the game is invented.',
      funFact:
        'Almost every cell in the body shows pieces of proteins on its surface. But there are only three professionals at antigen presentation: dendritic cells, macrophages and B cells.',
    },
    macrophageDifferentiation: {
      title: 'Macrophage Differentiation',
      summary:
        'Signals from their surroundings push macrophages into different roles. M1 macrophages are inflammatory: they kill microbes and clean dead tissue out of a wound. M2 macrophages calm inflammation and help tissue heal.',
      inGame:
        'The M1 Macrophage Engulfs sooner, Opsonized Pathogens sooner still, and digests faster. The M2 Macrophage deals less damage and cannot Engulf, but its Tissue Repair heals the Lymph Node.',
      inReality:
        'M1 and M2 are not two fixed types but the ends of a spectrum, and most macrophages sit somewhere in between. Nobody chooses once and for all: signals from the tissue keep shifting the cell’s role.',
      funFact:
        'Macrophages can switch roles: in a healing wound, M1-like cells dominate early on, and many later turn M2-like and help rebuild the tissue.',
    },
    neutrophilDifferentiation: {
      title: 'Neutrophil Differentiation',
      summary:
        'Neutrophils have more weapons than swallowing microbes. In degranulation, they release toxic substances from their granules into the surrounding tissue. In NETosis, they throw out a net of their own DNA studded with antimicrobial proteins: a neutrophil extracellular trap, or NET.',
      inGame:
        'The NETotic Neutrophil attacks more slowly, but each attack lays a NET that strongly Slows Pathogens and deals no damage. Hits from the Degranulating Neutrophil cause Degranulation, Chemical damage over time, but no longer Slow.',
      inReality:
        'These are not two separate kinds of neutrophil: depending on the situation, neutrophils can swallow, degranulate or cast a NET, and they often die casting it. A real NET traps microbes, and its proteins can also kill them.',
      funFact:
        'NETs and the toxins from degranulation can also harm the body’s own cells. The body usually repairs the damage, but too many NETs can contribute to blood clots and autoimmune diseases.',
    },
    bCellDifferentiation: {
      title: 'B Cell Differentiation',
      summary:
        'An activated B cell multiplies, and its descendants take on one of two roles. Plasma cells are antibody factories that release huge numbers of antibodies. Memory B cells wait quietly and react fast if the same pathogen ever returns.',
      inGame:
        'The Plasma Cell fires several weak antibodies at different Pathogens with each attack, so it Opsonizes many more of them. The Memory B Cell fires strong antibodies at the Pathogen with the most HP, and its Opsonization is stronger and lasts longer.',
      inReality:
        'Both kinds arise from the same multiplying B cells, and the body makes both at once, without a choice. Memory B cells do not fight in the first battle; their advantage shows on reinfection, when they turn into plasma cells and make antibodies that bind more strongly.',
      funFact:
        'Plasma cells made during a repeated infection usually live longer than those from the first one, so antibody levels stay high for longer.',
    },
    dendriticCellDifferentiation: {
      title: 'Dendritic Cell Differentiation',
      summary:
        'There are several kinds of dendritic cells. Conventional dendritic cells specialise in antigen presentation, which activates T cells. Plasmacytoid dendritic cells specialise in raising the alarm against viruses: in a short time, they release huge amounts of interferon.',
      inGame:
        'The Conventional Dendritic Cell boosts its neighbours more strongly but no longer slows Mutation. The Plasmacytoid Dendritic Cell boosts its neighbours only a little, but strongly slows Mutation.',
      inReality:
        'Plasmacytoid dendritic cells leave the bone marrow already fully formed; a dendritic cell does not pick its kind in the middle of a fight. Interferon makes nearby cells resist viruses and slows virus multiplication; the game exaggerates this into slowing the Mutation of all Pathogens.',
      funFact:
        'Plasmacytoid means “plasma-cell-like”: under a microscope, these dendritic cells look like antibody-producing plasma cells.',
    },
    streptococcus: {
      title: 'Streptococcus',
      summary:
        'Streptococci are round bacteria that often stick together in chains. Some species live harmlessly in the throat and on the skin; others cause disease. Streptococcus pyogenes is the most common bacterial cause of a sore throat, known as strep throat, and also causes skin infections.',
      inGame:
        'Streptococcus is the basic Pathogen with average speed and health. The first Waves are made only of Streptococci, and later they make up the rest of every Wave.',
      inReality:
        'Real streptococci do not march on a lymph node; they multiply in the throat, on the skin or in a wound. Some defend themselves against phagocytes with a sticky capsule or with surface M proteins.',
      funFact:
        'The name Streptococcus comes from Greek: streptos means “twisted” and kokkos “grain”, because its round cells line up in twisted chains.',
    },
    influenza: {
      title: 'Influenza',
      summary:
        'Influenza is a virus that causes flu, a contagious disease of the nose, throat and sometimes lungs. A virus is not a cell: to multiply, it has to get inside a host cell and make it build new viruses. The flu virus enters cells lining the airways.',
      inGame:
        'Influenza comes in swarms: it is fast and weak and arrives in groups. Area damage helps against it.',
      inReality:
        'A virus is far smaller than any immune cell, and it multiplies inside the body’s cells, where it hides from phagocytes. The immune system fights it mainly with antibodies, interferon and by killing infected cells.',
      funFact:
        'Influenza A viruses infect not only people but also pigs, horses, and even whales. Their main natural home, though, is wild water birds.',
    },
    candida: {
      title: 'Candida',
      summary:
        'Candida is a yeast, a single-celled fungus. It lives harmlessly on the skin and in the mouth, gut and other parts of most people. It causes infections such as oral thrush only when it grows out of control, for example after antibiotics or when the immune system is weakened.',
      inGame:
        'Candida is a tank: slow, large and tough. When destroyed, it breaks into several small, fast Candida Spores.',
      inReality:
        'A dead Candida does not burst into spores. Yeasts multiply by budding: a smaller daughter cell grows out of the mother cell. These budding cells are called blastoconidia, and they are what the game’s Candida Spores are based on.',
      funFact:
        'Candida albicans can change shape: besides single round cells, it can also grow as chains of elongated cells or as long filaments.',
    },
    schistosoma: {
      title: 'Schistosoma',
      summary:
        'Schistosoma is a parasitic worm, a blood fluke. Its larvae swim in fresh water, bore through the skin and travel through the bloodstream. Adult worms live in blood vessels, and most of the harm is caused by the body’s reaction to their eggs.',
      inGame:
        'Schistosoma is the boss of every Boss Wave: huge, slow and regenerating. Opsonization stops its regeneration, and it cannot be Engulfed. Once it reaches the Lymph Node, it destroys it quickly.',
      inReality:
        'Schistosoma is not a microbe but a multicellular animal, far larger than any immune cell, so phagocytes cannot swallow it. It hides from the immune system by covering itself with molecules that look like the body’s own. It can renew its damaged surface with the help of stem cells; that antibodies stop this renewal is the game’s invention.',
      funFact:
        'Schistosoma infects people by boring through the skin. Other flukes that harm people get into the body mainly with food, such as raw fish, crab or water plants.',
    },
    resistanceMutation: {
      title: 'Resistance and Mutation',
      summary:
        'A mutation is a random change in a microbe’s genes. Most do nothing, but some help the microbe survive a medicine or the immune system. Microbes with a useful mutation survive and multiply, so over time resistant strains spread. The flu virus, for example, slowly changes its surface proteins, so older antibodies recognise it less well.',
      inGame:
        'At the start of each Wave, Mutation raises Resistance against the Damage Types you used most, and lowers it slightly for those you used little. Resistance applies to all Pathogens in the Run and reduces the damage they take of that Damage Type.',
      inReality:
        'Real mutations are random and not aimed at the damage you dealt; resistance arises through natural selection, separately in each strain, and cannot jump between, say, a virus and a fungus. Also, antibiotic resistance does not mean your body is resistant; it is the microbes that are.',
      funFact:
        'Bacteria can pass resistance genes to each other on small rings of DNA called plasmids, not only to their own offspring.',
    },
    fever: {
      title: 'Fever',
      summary:
        'Body temperature is controlled by the hypothalamus, a part of the brain. During an infection, substances called pyrogens turn up its “thermostat” and the body heats up. Fever spurs white blood cells to kill pathogens and can slow the growth of many microbes.',
      inGame:
        'Fever is an Ability: for a short time, all Pathogens on the battlefield move slower. Then it needs a Cooldown before it can be used again.',
      inReality:
        'Fever does not slow pathogens down as they move; it makes life harder for them in other ways, for example by slowing their growth. Very high fever is dangerous, and at around 42 °C it is already life-threatening.',
      funFact:
        'Most microbes that infect people grow best at around normal body temperature, which is why a few extra degrees can hold some of them back.',
    },
    inflammation: {
      title: 'Inflammation',
      summary:
        'Inflammation is the body’s reaction to injury or infection. Blood vessels widen and become leakier, so more fluid and white blood cells reach the spot. It helps remove pathogens and dead cells and starts healing.',
      inGame:
        'Inflammation is an Ability: for a short time, all damage to Pathogens is higher. Then it needs a Cooldown before it can be used again.',
      inReality:
        'Inflammation does not make every attack stronger; it brings more defenders and supplies to the spot. Too much or long-lasting inflammation damages the body’s own tissue.',
      funFact:
        'Inflammation has five classic signs: redness, swelling, heat, pain and impaired function of the affected part.',
    },
    vaccination: {
      title: 'Vaccination',
      summary:
        'A vaccine shows the immune system a harmless version or part of a pathogen, or gives the body instructions to make such a part itself. The body responds to it and makes memory cells. If the real pathogen comes, the immune system responds much faster and more strongly.',
      inGame:
        'Vaccination is an Ability that at once lowers the highest Resistance of all Pathogens. Then it needs a Cooldown before it can be used again.',
      inReality:
        'A vaccine does not weaken the pathogen or its resistance; it trains the immune memory in advance. It is usually given before an infection, not in the middle of a fight. One exception is rabies, where people are also vaccinated right after a bite.',
      funFact:
        'When enough people are immune, a disease can hardly spread, which also protects those who cannot be vaccinated. This is called herd immunity.',
    },
    immunologicalMemory: {
      title: 'Immunological Memory',
      summary:
        'After the first encounter with a pathogen, memory B cells and memory T cells stay in the body. If the same pathogen returns, they respond faster and more strongly than the first time. This is why you usually catch some diseases only once.',
      inGame:
        'Memory is the currency you earn at each Run End based on the highest Wave reached and the bosses defeated. You spend it on Adaptations in the Memory Tree, which make every following Run stronger.',
      inReality:
        'Real memory is specific: it protects against the pathogen it met, sometimes also against its close relatives, but not against everything. In the game, Memory strengthens the whole defence at once.',
      funFact:
        'Memory sometimes works against a close relative too: people who had had mild cowpox were also protected against smallpox. It did not help them against measles, though.',
    },
    apoptosis: {
      title: 'Apoptosis',
      summary:
        'Apoptosis is programmed cell death, a controlled “cell suicide”. The cell breaks down neatly from the inside, without spilling its contents, and phagocytes clean up the remains. Killer T cells and natural killer cells use it to destroy infected cells, which keeps the pathogens inside from multiplying and spreading.',
      inGame:
        'Apoptosis removes an Immune Cell during a Run on your command. Its Slot is freed and you get part of the ATP you put into it back, so you can change your lineup, for example after a Mutation.',
      inReality:
        'Once an infection is over, most of the lymphocytes that fought it really do die by apoptosis, because they are no longer needed. What remains is mainly memory cells and some plasma cells, which keep making antibodies. Getting ATP back is a game rule, though.',
      funFact:
        'Apoptosis also removes unsuitable T cells before they mature: it is estimated that about 95 % of developing T cells in the thymus are eliminated.',
    },
  },
  facts: {
    swollenLymphNodes:
      'When you are ill, the lymph nodes in your neck can swell up. That is because lymphocytes multiply inside them to fight the infection.',
    phagocytosisInStarfish:
      'That cells eat invaders and so defend the body was discovered in the 1880s by Ilya Metchnikoff. He noticed it in starfish larvae, and won a Nobel Prize in 1908.',
    tissueMacrophageNames:
      'Macrophages have different names in different organs: in the brain they are microglial cells, in the liver Kupffer cells and in the lungs “dust cells”.',
    pusIsNeutrophils:
      'Pus is mostly the remains of a battle: piled-up neutrophils, dead cells and fluid at the site of an infection.',
    vaccineNamedAfterCows:
      'The word vaccine comes from the Latin vacca, meaning “cow”. Edward Jenner protected people against smallpox with cowpox, a milder disease of cows.',
    bacteriaDoubling:
      'Under ideal conditions, the bacterium E. coli can double its numbers in just 20 minutes. At that pace, one cell could in theory become over two million in seven hours.',
    feverThermostat:
      'Fever is not a breakdown of temperature control: substances called pyrogens turn up the brain’s “thermostat” to a higher setting.',
    bacteriaInTheBody:
      'There are roughly as many bacteria in and on your body as there are human cells. Older estimates even said ten times as many.',
    smallpoxEradicated:
      'Smallpox was the first infectious disease in history to be wiped out, thanks to worldwide vaccination. The last natural case was in 1977, and in 1980 the WHO declared it eradicated.',
    neutrophilNets:
      'Neutrophils can throw out a net made of their own DNA, studded with antimicrobial proteins, which traps microbes and can also kill them.',
    variolationInChina:
      'In China, people protected themselves against smallpox by deliberate infection with material from smallpox scabs by the 16th century at the latest, long before the first vaccine.',
    secondaryResponse:
      'When memory B cells meet a pathogen for the second time, their descendants make antibodies faster and in much larger amounts than in the first response.',
    fluVaccineEveryYear:
      'A flu vaccine is recommended every year, because flu viruses keep changing and protection from the vaccine fades over time.',
    candidaLivesInUs:
      'Most people carry the yeast Candida on their skin or in their body. Most of the time, it causes no trouble at all.',
    interferonWarning:
      'A cell infected with a virus releases interferons, alarm signals that tell neighbouring cells to prepare their defences against the virus.',
    penicillinResistance:
      'Bacteria resistant to penicillin appeared as early as the 1940s, only a few years after it was introduced. Today, most Staphylococcus aureus bacteria from patients resist it.',
    schistosomaEggs:
      'Schistosoma worms do most of their harm through their eggs: the symptoms are caused mainly by the body’s reaction to them.',
    helminthDisguise:
      'Some parasitic worms cover their surface with sugars that look like the body’s own molecules, so the immune system finds them harder to recognise.',
    strepStrains:
      'In 1933, Rebecca Lancefield sorted streptococci into groups by the sugars in their cell walls. In group A alone, more than 275 types are now told apart by their surface M protein.',
    antibioticsAndGutBacteria:
      'Antibiotics can also wipe out helpful gut bacteria that keep harmful ones in check. The resistant bacterium Clostridioides difficile can then overgrow and cause severe diarrhoea.',
  },
};
