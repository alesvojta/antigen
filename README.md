# Antigen

**Your immune system as an incremental tower defense, playable in the browser.** Place Immune Cells around a Lymph Node, hold off waves of Pathogens, and come back stronger after every Collapse. If you are curious, you also learn how the real thing works.

### [▶ Play Antigen](https://alesvojta.github.io/antigen/)

Free, no account, no download. In English and Czech.

![A Run in Wave 13: five Immune Cells around the Lymph Node fight chains of Streptococcus](docs/images/battlefield.png)

## How it plays

- **Build a defense.** Four types of Immune Cells with different jobs: the Macrophage swallows weakened Pathogens, the Neutrophil hits and slows groups, the B Cell marks targets with antibodies, and the Dendritic Cell makes its neighbours stronger.
- **Specialise it.** At Level 5, each Immune Cell differentiates into one of two forms. Should a Neutrophil cast sticky NETs, or poison whatever it hits?
- **Keep adapting.** Pathogens mutate and grow resistant to the damage you use most, so one trick will not carry a whole Run.
- **Survive the bosses.** Every tenth Wave brings Schistosoma, a huge worm that regenerates until antibodies stop it.
- **Remember.** Each Run earns Memory, which buys permanent Adaptations: new Immune Cells, more Slots and the Abilities Fever, Inflammation and Vaccination.

| Boss Wave | Memory Tree | Immunopedia |
|---|---|---|
| [![Schistosoma, the boss, approaches the Lymph Node](docs/images/boss-wave.png)](docs/images/boss-wave.png) | [![Memory Tree with permanent Adaptations](docs/images/memory-tree.png)](docs/images/memory-tree.png) | [![Immunopedia Entry about the Lymph Node, the other Entries still hidden](docs/images/immunopedia.png)](docs/images/immunopedia.png) |

## What is real

The game takes its mechanics from real immunology where it can, and admits where it cannot. The Immunopedia has 19 Entries that unlock as you play. Each one explains how something works, how the game models it, and what is different **in reality**, with links to its sources.

The texts are written for players aged 12 and up. They were written and checked with AI against the cited sources (mostly OpenStax). No human expert has reviewed them, so if you find a mistake, please [open an issue](https://github.com/alesvojta/antigen/issues).

## Good to know

- Best on a computer; it also runs on a tablet.
- Progress is saved in your browser. The Memory Tree screen can export and import a backup.
- Keys: `Space` pauses, `1`–`3` use Abilities, `I` opens the Immunopedia.

## Vibe coded

This project was entirely vibe coded. All of the code was written by an AI ([Claude Code](https://claude.com/claude-code)). The human author directed the game design, played and tested it, and decided on its look and feel.

## Development

Requires Node.js and pnpm.

```sh
pnpm install
pnpm dev        # dev server
pnpm test       # tests
pnpm build      # typecheck + production build into dist/
```

Design notes (in Czech) are in [DESIGN.md](DESIGN.md) and [docs/](docs/). The project vocabulary is in [GLOSSARY.md](GLOSSARY.md).

## License

[MIT](LICENSE)
