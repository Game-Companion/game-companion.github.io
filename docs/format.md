# The format

Version 1, draft.

## The file

A `.companion` file is a zip. At its top:

- `companion.json`, described below.
- `index.html`, the page. It includes the API with `<script src="game.js"></script>`. The emulator gives this file: do not put it in the zip.
- Any script, style, picture or font the page uses. 8 MB a file at most, 32 MB in all.

The emulator looks beside the game: first the file with the same name (`My game.sfc`, `My game.companion`), then any companion that names the CRC of the game.

## companion.json

| Field | What it holds |
|---|---|
| `api` | `1` |
| `name` | the name of the companion |
| `version` | optional: three numbers, such as `"1.0.2"`. The highest is the newest |
| `updates` | optional: the address where newer versions are found. Any address: each emulator follows the ones it knows and ignores the others. It needs a `version` |
| `author`, `license`, `credits` | text, free |
| `games` | the games it is for. Empty for a tool that works with any game: it is then found only by its file name |
| `values` | the numbers of the game, by the name you give them |
| `changes` | what the companion may change, by name |

### A game

| Field | What it holds |
|---|---|
| `console` | an id of the table below |
| `crc` | the CRC32 of the file of the game, 8 hexadecimal digits, without the 512-byte header some old Super Nintendo files have |
| `title` | text, for people |

### A value

| Field | What it holds |
|---|---|
| `at` | the address **on the console**, such as `"0x7E0010"`. Never the one of an emulator |
| `type` | `u8`, `s8`, `u16`, `s16`, `u32` or `s32`. `s` can be negative |
| `byteOrder` | `"big"` or `"little"`, only when it is not the one of the console |
| `shift` | for a number with binary decimals, how many bits they take |
| `max` | the end of its slider in the simulator. An emulator ignores it |

### A change

| Field | What it holds |
|---|---|
| `values` | the names of the values it may write. Nothing else can be written |

### Consoles

<!-- consoles -->

| Id | Console | Byte order | Memory |
|---|---|---|---|
| `megadrive` | Mega Drive / Genesis | big | work RAM, `0xFF0000`, 64 KB |
| `supernintendo` | Super Nintendo | little | work RAM, `0x7E0000`, 128 KB |
| `gameboy` | Game Boy | little | work RAM, `0xC000`, 8 KB |
| `gameboycolor` | Game Boy Color | little | work RAM, banks 0 and 1, `0xC000`, 8 KB; work RAM, banks 2 to 7, `0x10000`, 24 KB |

The Game Boy Color shows its banks 1 to 7 one at a time at `0xD000`. Here each has its own place, whichever the game uses now: bank 1 stays at `0xD000`, bank 2 is at `0x10000`, bank 3 at `0x11000`, and so on up to bank 7 at `0x15000`. RetroAchievements numbers them the same way.

## The API

| Call | What it gives |
|---|---|
| `await game.info()` | `{ api, console, crc, byteOrder, areas, host }` |
| `await game.watch(names, callback, { rate })` | `callback(values, frame)` at first, then each time one changed. Resolves to a function that stops it |
| `await game.watchMemory(ranges, callback, { rate })` | the same with the raw bytes of `[address, size]` ranges, all of the same frame |
| `await game.read(ranges)` | the bytes of the ranges, once |
| `await game.rom(start, size)` | bytes of the file of the game, 1 MB at most; `start` counts after the 512-byte header some old Super Nintendo files have |
| `await game.change(name, { value: number })` | writes the numbers, all between the same two frames |
| `game.on("pause", callback)`, `game.on("resume", callback)` | what happens to the game |

`rate` is how many times a second at most: 10 unless you say otherwise, 60 at most.

### When a call fails

The error has a `code`, to test, and a `message`, to read.

| Code | Why |
|---|---|
| `invalid` | an address outside the memory, a number too big, a wrong name |
| `not-declared` | the change, or one of its values, is not in `companion.json` |
| `paused` | the game is paused |
| `unavailable` | the game cannot answer now |

## What a page cannot do

- Reach the network, open another page, or read a file outside its zip.
- Run a script written inside the page, an `onclick="…"` attribute or `eval`. Scripts are files.
- Keep anything: no `localStorage`, no cookies. It starts afresh with each game.

To read the pixels of one of its pictures, a page loads it with `crossorigin`: `<img src="tiles.png" crossorigin>`.
