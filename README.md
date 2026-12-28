# Game Companion

A companion is a small web page shown beside a retro game: a map, a health gauge, an inventory to touch. It reads the memory of the game while it runs, and knows neither the emulator nor the phone.

This project holds the format of these pages, so that one companion works in every emulator that follows it.

**Draft.** Version 1 may still change. [OmniRetro](https://neolao.github.io/OmniRetro/), an Android frontend, shows companions since its version 0.26.0, on two consoles.

![The emulator hands the memory of the game to the companion, and refuses every change the companion did not declare](docs/how-it-works.svg)

## Where to go

| You want to | Read |
|---|---|
| make a companion | [Make a companion](docs/guide.md) |
| look up a field or a call | [The format](docs/format.md) |
| run companions in your emulator | [For emulators](docs/emulators.md) |

## What is here

- `template/`: the smallest companion, to copy.
- `tools/address-finder/`: a companion that finds where a game keeps a number.
- `simulator/`: runs a companion in a browser, without a game.
- `api/game.js`: the API, given to the page by the emulator.
- `format/`: the known consoles and the rules a companion must follow.
- `site/`: the public site, with a small home-made game to show a companion live.

Each companion has a repository of its own: `ecco-the-dolphin`, `f-zero`, `zelda-a-link-to-the-past`. The site lists them from `site/companions.json`.

## Work on it

Needs Node 22.

```sh
npm install
npm test
npm run build                  # dist/: the site and simulator.html, which also works offline
npm run check -- template      # checks a companion and packs it
```

## Licence

MIT. Each companion has its own licence and credits. The fonts of the site are under the SIL Open Font License.
