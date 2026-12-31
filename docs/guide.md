# Make a companion

You need a text editor and a browser. You do not need an emulator until the end.

To see a finished one first, take [Miniplanets](https://github.com/Game-Companion/miniplanets). The game is free: get it from [its author's page](https://sik.itch.io/miniplanets), put the companion beside it and play. Then read its folder `companion/`: it is short, and it shows how to name the numbers, read a whole map from memory and draw it. Change a colour, pack it again and see it in the game.

## 1. Start from the template

Get the `template` folder ([template.zip](https://game-companion.github.io/template.zip) on the site). It holds four files:

| File | What it is for |
|---|---|
| `companion.json` | which game it is for, and where its numbers are in memory |
| `index.html` | the page |
| `style.css` | its look |
| `companion.js` | what it does |

## 2. Open it in the simulator

Open the [simulator](https://game-companion.github.io/simulator.html) and choose your folder. The page shows with a slider for each number: move one and the page follows, as if the game had changed it. After an edit, press **Reload**, or choose the folder again if your browser asks for it.

## 3. Say which game it is for

A game is recognised by the CRC32 of its file, not by its name. In the simulator, choose the file of your game: its CRC is shown, ready to copy. The file stays on your computer.

```json
"games": [{ "console": "supernintendo", "crc": "777AAC2F", "title": "A Link to the Past (USA)" }]
```

Versions of one game have different CRCs. List every one you have tried.

## 4. Find the numbers

First look for the work of others: search for the name of the game with "RAM map". Check the addresses yourself, since one source is often wrong. For the rank in F-Zero, three projects gave three different addresses.

When nobody has written it down, use the [address finder](https://game-companion.github.io/address-finder.companion):

1. Copy `address-finder.companion` beside your game and give it the same name (`My game.sfc`, `My game.companion`).
2. Start the game. Set the number you see on the screen and press Search.
3. Play until the number changes, set it again, press Search again.
4. Three or four times are usually enough to leave one address.

Then name it in `companion.json`:

```json
"values": { "rank": { "at": "0x7E0DC8", "type": "u8" } }
```

## 5. Show them

```js
game.watch(["rank"], (values) => {
  document.getElementById("rank").textContent = values.rank;
});
```

The function is called once at first, then only when something changed.

The page is wide and low under the picture, or narrow and tall beside it, and it changes when the phone turns. Try both with the corner of the page in the simulator.

## 6. Act on the game, if you want to

Declare what you change, then change it by name:

```json
"changes": {
  "item": { "values": ["cursor", "held"] },
  "heal": { "values": ["health"] }
}
```

```js
await game.change("item", { cursor: 2, held: 2 });
```

- A change can be a shortcut, such as swapping an item already owned, or a cheat, such as filling the hearts. Both work the same way, and nothing asks the player first: change the game only when the player touches something.
- Write only when the game is ready: not in a menu, a dialogue or a change of room. The Zelda example looks at the state of the game first.
- Prefer the way the game does it. To fill the hearts, the Zelda example writes in the counter a fairy uses, and the game does the rest.

## 7. Give it away

In the simulator, press **Pack**: you get a `.companion` file. The player puts it in the folder of the game and starts the game.

To let players know of your next versions, write a `version` and the address where you publish them, `updates`, in `companion.json`. Any address is allowed, and each emulator follows the ones it knows. On GitHub, give the address of the repository. Then, for each new version:

1. Raise `version`, for example from `1.0.0` to `1.0.1`.
2. Publish a release whose tag is `v` and that number, `v1.0.1`, with the `.companion` file attached.

The two must be the same, or players would be offered an update they already have. In a copy of this project, `npm run check -- --tag v1.0.1 my-folder` compares them and packs the file.

Never put pictures, sounds or text of a game in a companion. Draw your own, or read them from the player's own game with `game.rom`.
