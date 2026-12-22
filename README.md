# Antigen

A browser incremental tower defense game: Immune Cells defend a Lymph Node against Pathogens. Under the game sits an educational layer. The in-game Immunopedia explains how the real immune system works and where the game departs from it. Available in English and Czech.

**Play it in your browser: https://alesvojta.github.io/antigen/**

## Vibe coded

This project was entirely vibe coded. All of the code was written by an AI ([Claude Code](https://claude.com/claude-code)). The human author directed the game design, played and tested it, and decided on its look and feel. The Immunopedia texts are also AI-written. Each Entry cites its sources (mostly OpenStax).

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
