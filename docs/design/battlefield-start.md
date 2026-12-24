# Spuštění a obnova bojiště

Ohlášeno 2026-12-24: hra uložená na ploše iPadu běžela (čas, ATP), ale bojiště bylo prázdné; v Safari se vykreslilo. Vykreslování je oddělené od simulace (ADR 0001), takže když selže, Run běží dál. Po opravě ověřeno na iPadu (2026-12-24), přesná příčina ale potvrzená není. Stejný příznak v Chromiu vyvolají dvě chyby, obě jsou ošetřené:

- **Chybějící soubor po nasazení:** Pixi si renderer načítalo ze samostatného souboru, jehož jméno se s každým nasazením mění a starý zmizí. Stránka z mezipaměti ho pak nenašla. **Rozhodnutí:** build dává jeden soubor se skriptem (`codeSplitting: false` ve `vite.config.ts`).
- **Odmítnuté WebGL při startu:** Pixi `Application` si jedno odmítnutí pamatuje natrvalo. **Rozhodnutí:** bojiště používá přímo `WebGLRenderer` a `hostBattlefield` (`src/render/battlefieldHost.ts`) start několikrát zopakuje.

Další pravidla:

- **Ztracený WebGL kontext:** renderer se nahradí novým, protože textury předkreslených tvarů ztrátu nepřežijí. Run pokračuje.
- **Velikost** se řídí kontejnerem (`ResizeObserver`), ne oknem: hra spuštěná z plochy může rozměry dostat až po startu.
- **Když nepomůže opakování**, je na bojišti hláška s chybou prohlížeče a tlačítko „Zkusit znovu“. Zkusí se to i po návratu do hry.
