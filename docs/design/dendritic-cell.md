# Dendritic Cell – podrobná rozhodnutí

Podrobnosti o Dendritic Cell, Antigen Presentation, jejích Differentiated Types a zobrazení sousedství; přehled je v [DESIGN.md](../../DESIGN.md).

## Rozhodnutí M2c-3

Čísla jsou výchozí. Při balancování se smějí posunout nejvýš o ±30 %.

- **Role:** Dendritic Cell je čistě podpůrná. Neútočí a nemá Damage Type, takže v přehledu poškození ani v Mutation nefiguruje a nezapíná Mutation (ta dál vyžaduje dva ne-Neutral Immune Cell Types). Stojí 40 ATP.
- **Antigen Presentation** má dvě složky:
  - **Posílení sousedů:** Immune Cells ve Slotech, jejichž střed je nejvýš 130 od Slotu Dendritic Cell, mají vyšší poškození. Na Levelu 1 je to +30 % (po balancu, viz Výsledek).
    - Dosah 130 pokryje Sloty o 45° i 90° vedle. Pořadí odemykání Slotů začíná světovými stranami (S, J, V, Z), které jsou od sebe 90°. Při dosahu jen na sousední Slot o 45° by Dendritic Cell v prvních čtyřech Slotech neměla žádného souseda. S 8 Sloty posiluje až 4 Immune Cells.
    - Bonus násobí veškeré poškození posílené Immune Cell (včetně Degranulation, která se z poškození odvozuje) a také Tissue Repair. Prahy Engulf, Slow ani Opsonization nemění. S Opsonization a Resistance se násobí.
    - Víc Dendritic Cells se nesčítá: platí nejsilnější Antigen Presentation, stejně jako u Slow. Vyplatí se jen kvůli pokrytí jiných Slotů.
    - Poškození z bonusu se zapisuje pod posílenou Immune Cell (přehled poškození i Mutation).
  - **Zpomalení Mutation:** dokud je na bojišti Dendritic Cell, každý nárůst Resistance při Mutation se zmenší o 30 %. Pokles Resistance se nemění. Víc Dendritic Cells se nesčítá (platí nejsilnější).
    - Biologické zdůvodnění pro Entry: díky prezentaci antigenu imunitní systém rychleji pozná nové varianty Pathogenu, takže mutace mu tolik neuniknou. Jde o zjednodušení a Entry to přizná.
- **Levely:** Dendritic Cell kupuje Levely stejným vzorcem cen. Poškození nemá, roste jí síla posílení sousedů: `bonus(L) = základ × (1 + 0,12 × (L − 1) + 0,6 × ⌊L / 10⌋)`. Na Levelu 10 má Dendritic Cell +80 %, na Levelu 20 +134 %. Milestones tak i u ní skokově posílí. Zpomalení Mutation a dosah s Levelem nerostou.
  - Proč ne vzorec poškození (×2 za Milestone): bonus působí na 2–4 Immune Cells, které samy rostou. Při násobení by Level Dendritic Cell rychle přerostl hodnotu Levelu bojující Immune Cell.
- **Differentiation** (Level 5, volitelná jako u ostatních). Princip „víc síly“ proti „jinému užitku“ platí i tady, základní Dendritic Cell leží mezi oběma variantami:
  - **Conventional Dendritic Cell** (cDC, prezentuje): posílení sousedů +46 % místo +30 %, ale bez zpomalení Mutation (přeškrtnutá ikona).
  - **Plasmacytoid Dendritic Cell** (pDC, Interferon): posílení sousedů jen +13 %, ale zpomalení Mutation 70 % místo 30 %. Zdůvodnění pro Entry: interferon brzdí množení patogenů, a tím i vznik mutací.
- **Synergie:** Antigen Presentation posiluje sousední Immune Cells. Ukazuje se na všech třech druzích Dendritic Cell. Partnerem jsou všechny druhy Macrophage, Neutrophil a B Cell. Aktivní je, když je partner na bojišti (stejné pravidlo jako ostatní synergie).
- **Memory Tree:** Adaptation Dendritic Cell je v Innate, vyžaduje Neutrophil a stojí 120 Memory. Nepřidává Slot.
  - Headless bot si ji koupí zhruba v Runu 11–12, tedy až po cíli balancu v Runu 10. Proto `META_TABLE` porovná Run 10 i se sestavou, ve které Dendritic Cell nahradí B Cell ve 4. Slotu (Z, posiluje Macrophage na S a Neutrophil na J), a to pro všechny tři druhy Dendritic Cell.
- **Headless bot:** od 4. Slotu střídá B Cell, Dendritic Cell, Macrophage, Neutrophil. Dendritic Cell se diferencuje na Conventional Dendritic Cell.
- **Balanc:** běžná progrese zůstává (Run 10 dojde do Wave 16–20). V porovnání Runu 10 má sestava s Dendritic Cell místo B Cell dojít nejvýš o 1 Wave méně než výchozí sestava. Rozdíl mezi cDC a pDC je nejvýš 1,5 Wave.
  - **Výsledek balancu:** posílení sousedů zvýšeno. Dendritic Cell +30 % (z 25), Conventional +46 % (ze 40), Plasmacytoid +13 % (z 10) a zpomalení Mutation u Plasmacytoid 70 % (z 60). Ostatní čísla beze změny: zpomalení 30 % u základní Dendritic Cell, dosah 130, růst 0,12 za Level a 0,6 za Milestone, cena 40 ATP.
    - Rekordní Wave v Runech 1–10 se nezměnily: 7, 9, 10, 12, 12, 13, 15, 15, 15, 16. Bot si Dendritic Cell v Runech 1–10 nekoupí.
    - Výchozí Run 10 má ve 4. Slotu Macrophage, ne B Cell, protože bot kupuje B Cell až po Runu 10 (viz M2c-2 v [differentiation.md](differentiation.md)). Porovnání proto nahrazuje Macrophage.
    - Jeden seed kolísá o 2–3 Waves. Porovnání se proto počítá jako průměr Runu 10 přes seedy 10–15 se stejnými Adaptations. Hlídá to test.
      - Macrophage (výchozí): 16,7
      - Dendritic Cell: 16,5
      - Conventional: 17,0
      - Plasmacytoid: 15,7
      - Pro srovnání B Cell (Plasma Cell): 17,5
    - S původními čísly vycházela Dendritic Cell průměrně o 1 Wave pod Macrophage, tedy horší než prostě další bojující Immune Cell.
    - Plasmacytoid je v Runu 10 nejslabší, protože Resistance tam dosahuje jen kolem 30 % a zpomalení Mutation se projeví až v delších Runech. Sledovat při hraní a s bossem (M2d).
    - Testy mechaniky a zobrazení používají připnutá výchozí čísla (`src/test/pinnedAntigenPresentation.ts`), takže je balanc nerozbije.
- **Dojmy z hraní (po M2c-3):** spojnice jsou dobře rozeznatelné a nepřekvapují (ani to, že vedou jen od nejsilnější Dendritic Cell). Všechny tři druhy Dendritic Cell jdou od sebe i od Macrophage rozeznat. Hráč došel do Wave 22, celkový dojem je dobrý. Beze změny.
- **UI (sim část):** hláška Mutation při aktivním zpomalení doplní, že Mutation zpomalila Antigen Presentation. Statistiky Dendritic Cell v nabídce Slotu a na kartě ukazují bonus poškození a zpomalení Mutation, ne poškození a rychlost útoku.
- **Vizuál** (schválil uživatel, ověří se hraním):
  - Dendritic Cell má malé tělo a 5–7 dlouhých, tenkých, větvených výběžků, které se pomalu vlní. Barva je teplá jantarová, odlišná od barev Damage Types.
  - Conventional Dendritic Cell má delší a víc rozvětvené výběžky. Plasmacytoid Dendritic Cell je kulatější, má kratší výběžky a kolem ní jsou jemné tečky (interferon).
- **Zobrazení sousedství:**
  - Od Dendritic Cell vedou k posíleným Immune Cells tenké poloprůhledné spojnice, podobné nataženým výběžkům. Jsou vidět stále, ale nenápadně.
  - Když hráč Dendritic Cell vybere nebo na ni najede, ukáže se navíc kruh dosahu Antigen Presentation.
  - Při najetí na Dendritic Cell v nabídce prázdného Slotu se zvýrazní Sloty, které by posílila. Funguje to stejně jako náhled dosahu u Differentiation.
  - Vizuální vrstvy mají `eventMode='none'`.
  - **Implementováno:**
    - Spojnice vede jen od Dendritic Cell, jejíž bonus se u cíle skutečně uplatní (nejsilnější). Při shodě vede od všech stejně silných. K jiným Dendritic Cells spojnice nevede.
    - Kruh dosahu je tečkovaný, jantarový a pomalu se otáčí, takže se liší od kruhu útočného dosahu i od náhledu Differentiation. Kruh útočného dosahu Dendritic Cell nemá.
    - Náhled při umisťování zvýrazní všechny bojové Immune Cells v dosahu, i ty, které už silněji posiluje jiná Dendritic Cell.
    - Posílená Immune Cell ukazuje poškození včetně bonusu a štítek „+30 % prezentace“. Na kartě je štítek pod poškozením, v nabídce Slotu v řádku Levelu.
