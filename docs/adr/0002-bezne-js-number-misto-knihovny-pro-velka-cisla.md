# Běžné JS `number` místo knihovny pro velká čísla

Všechny herní hodnoty (ATP, Memory, DNA, HP, poškození, ceny) jsou běžné JS `number` s rozsahem do ~1e308, ne break_infinity/break_eternity. Knihovny pro velká čísla zpomalují každou operaci a znepřehledňují kód. Dvě ekonomické vrstvy (ATP, Memory) se pod tímto stropem s rezervou udrží.

## Consequences

- Rozhodnutí přehodnotit, až návrh Evolution nebo DNA posune čísla nad ~1e300. Přechod znamená přepsat veškerou herní matematiku, proto by měla všechna čísla procházet malou sadou formátovacích a výpočetních funkcí.
