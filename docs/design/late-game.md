# Pozdní hra – sonda a rozhodnutí (M5-3)

Sonda 2026-12-22: headless bot, 5 seedů × 40 Runů, strop Runu 60 minut místo 10 (headless test končí kolem Wave 25 kvůli 10min stropu). Varianty: dnešní greedy bot, brzký nákup Abilities, seslání podle tlaku a obojí.

## Zjištění

- **Abilities hru nezlehčují.** Greedy bot je už sesílá, jakmile jsou připravené a užitečné, jen je kupuje později. V pozdní hře přidají +2–4 Waves. Seslání „ve správnou chvíli“ nepřekoná seslání hned po nabití, rozhoduje doba účinku. Brzký nákup stojí v Runech 5–10 jednu až dvě Waves.
- **Skok z Wave ~25 na ~31 (Run 18 → 19) dělá milník Levelu 30** (`milestoneDamageMultiplier` 2). Buňky získají asi 1,3 Levelu za Wave, Level 30 mají kolem Wave 27 a poškození za Wave vyskočí asi 2,2×. Hráčův skok z Rekordní Wave 22 na 31 odpovídá tomuto schodu, ne Abilities.
- **Strop kolem Wave 33** od Runu ~22 (asi 3 h herního času na 1×), pak +3 Waves za dalších 18 Runů. Příjem Memory se zastaví na ~800 za Run, otevřené Adaptations zdražují 1,45–1,6× za úroveň. Wave 40 (třetí boss) nikdo nedosáhne.
- Všechny Adaptations se stropem jsou koupené kolem Runu 21.
- Od Runu 14 končí Runy vždy rojem (200–1100 Pathogenů na bojišti), ne bossem.
- Každý Run znovu prochází Waves 1–30 (asi 12 min na 1×, 6 min na 2×).

## Rozhodnutí

- **Čísla se před playtestem nemění.** Hlavní rizika (konec obsahu kolem Wave 33, opakování začátku Runu, náhlý schod milníku) se týkají hráčů po 2–3 hodinách hraní. Playtest ukáže, kolik hráčů tam vůbec dojde a co jim vadí víc.
- Připravené páky, kdyby playtest potvrdil problém:
  1. schod milníku: `milestoneDamageMultiplier` 2 → 1,7 (Run 10 Wave 17,7, Wave 30 až kolem Runu 24, strop o ~3 Waves níž),
  2. strop: `costGrowth` u strongerLymphNode, resilience a healing 1,45 → 1,35 (strop o ~0,7 Wave výš). Skutečné řešení je obsah za Wave 30 (po MVP),
  3. Abilities páka nejsou (Inflammation 12 → 9 s nezmění skoro nic).
- Odmítnuto: `waves.hpGrowth` 1,22 a `spawnRateGrowth` 1,13 posunou Run 10 na Wave 21, mimo cíl 16–20.
- **Výkon:** 500–1000 Pathogenů na bojišti od Wave ~33 se ověří v M5-5 (snímková frekvence při vykreslování).
- Po MVP zvážit: start Runu od pozdější Wave (zkrátí opakování), obsah za Wave 30.
