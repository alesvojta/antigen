# Antigen

Browser incremental tower defense: Immune Cells defend a Lymph Node against Pathogens.

## Read before working

- **GLOSSARY.md** is mandatory vocabulary for code, UI text and commits. Identifiers use the English canonical term in camelCase (`lymphNode`, `immuneCell`, `pathogen`, `runUpgrade`); each term's _Avoid_ list names the words to keep out (bare `node`/`cell`, "tower", "enemy"…). Reach for it whenever you name something.
- **DESIGN.md** (Czech): overview of the agreed game design, MVP scope and milestones, with a system → file index. Check it before implementing a mechanic.
- **docs/design/** (Czech): detailed decisions per system. Read only the file of the system you work on. Record a new decision in that system's file (a new system gets a new file) and add a short summary with a link to DESIGN.md.
- **docs/adr/** (Czech): architecture decisions. Check them before changing architecture, numbers or randomness.

## Commands

`pnpm dev` · `pnpm test` · `pnpm test:watch` · `pnpm typecheck` · `pnpm build` (typecheck + Vite build). Run `pnpm typecheck && pnpm test` before reporting work done.

## Architecture rules

- `src/sim/` is a pure, deterministic, fixed-step simulation (ADR 0001): plain TypeScript, randomness only from the seeded RNG in `src/sim/rng.ts`, time only from the simulation step. `src/sim/purity.test.ts` enforces this. Rendering (`src/render/`, PixiJS) and UI (`src/ui/`, Preact) read sim state; they own no game logic.
- Every balancing number (HP, damage, costs, growth rates, wave scaling) lives in `src/data/`; sim code reads it from there.
- Every user-facing string goes through `t()` from `src/i18n/`, with the key added to both `en.ts` (source of truth) and `cs.ts`. Czech plurals need `one`/`few`/`many`/`other`. Display numbers with `formatNumber`, and stats (damage, attack speed, range, HP…) with `formatStat`.
