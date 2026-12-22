# Známé nedodělky

Drobné dluhy, které zatím nejsou naplánované. Řeší se průběžně nebo v polishi (M5). Hotové položky mazat.

## UI a ovládání

- Okno Poškození se skryje na obrazovce Run End.
- Okno Poškození je s hodně různými druhy buněk vysoké (až ~10 řádků).
- Přetažené okno může přiléhat k okraji bojiště.
- Když se překrývá najetí myší a fokus klávesnice na dvou variantách Differentiation, odchod z jedné ukončí náhled dosahu.

## Vizuál

- Pixi text na bojišti (číslo Levelu v buňce aj.) nemá hlídané minimum 12 px jako HTML UI (viz [design/accessibility.md](design/accessibility.md)).
- Vzor jádra Plasma Cell je malý. Růžové kapičky Degranulation méně vyniknou na poškozeném, narůžovělém Pathogenu.
- Vybraný Slot kreslí vlastní kroužek výběru, který se trochu podobá pulzu Differentiation.
- Po načtení uložené hry s otevřenou volbou Differentiation kroužek jednou zapulzuje (ponecháno jako připomínka).
- Jantarová barva Dendritic Cell je blízko Macrophage; rozlišení stojí na tvaru (při hraní nevadilo).

## Uložená hra a testy

- Uložená hra neořezává `maxLevel`.
- Poškozená uložená hra se hlásí jen přes `console.warn`.
- `FloatingWindow` a pozastavení hlášky nemají testy (repo nemá DOM testy).

## Boss

- Vykreslená Schistosoma je delší než její kolizní poloměr (26), takže při kontaktu hlava trochu zajede do Lymph Node.

## Zvuk

- `pathogenDestroyed` pořád nezní tak, jak si ho uživatel představuje. Vrátit se k němu po V1 (viz [docs/design/audio.md](design/audio.md)).
