# Deterministická simulace oddělená od vykreslování

Herní logika (Run, Waves, Pathogens, Immune Cells, ekonomika) běží jako čistá deterministická simulace s pevným časovým krokem a nemá žádnou závislost na PixiJS ani DOM. Vykreslování stav simulace jen čte a zobrazuje. Je to víc práce, než mít logiku přímo v herní smyčce Pixi. Získáme tím ale headless simulaci pro balancování (odehrání tisíců Runů bez prohlížeče), spolehlivý výpočet Offline Gain a testovatelnost.

## Consequences

- Náhodnost jde přes seedovaný generátor, nikdy přes `Math.random()`.
- Zrychlení hry (2×, 3×) znamená víc kroků simulace na snímek, ne delší krok.
