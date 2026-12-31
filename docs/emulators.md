# For emulators

What an emulator does to run companions. `simulator/host.js` is a small working host to read beside this page.

## Show the page

1. Look for the companion beside the game: the same file name first, then the CRC.
2. Read the zip in memory. Refuse a `companion.json` whose `api` is not 1.
3. Show `index.html` in a web view that only gets the files of the zip, and `api/game.js` under the name `game.js`.
4. When the page has loaded, post it one message, with the port of a message channel. The rest goes through that port.

```json
{
  "api": 1,
  "manifest": { "…": "the content of companion.json" },
  "console": "supernintendo",
  "crc": "777AAC2F",
  "byteOrder": "little",
  "areas": [{ "name": "work RAM", "at": 8257536, "size": 131072 }],
  "host": "Name of the emulator"
}
```

## Look for a newer version

A companion may give its `version` and, in `updates`, the address where newer ones are found. You do not have to use them.

- Follow the addresses you know, and ignore the others without a word: an author may write any address.
- For a GitHub repository, `https://github.com/owner/name`: take the latest release. Its tag is `v` and the version, and the companion is its `.companion` file.
- Compare the three numbers one by one: 1.0.10 is newer than 1.0.9.
- A downloaded companion is a file from a stranger, like the first one: check it the same way.

## Answer it

Every message is JSON text, and bytes are base64 text: it works in web views too old to pass binary data. Addresses are numbers, on the console. Bytes are in the order the console has them, whatever the core does inside: some cores swap them two by two.

| The page sends | The emulator does |
|---|---|
| `{ call: "watch", id, watch, ranges, rate }` | sends the ranges at once, then when a byte changed, `rate` times a second at most |
| `{ call: "unwatch", watch }` | stops. No answer |
| `{ call: "read", id, ranges }` | answers with the bytes |
| `{ call: "rom", id, start, size }` | answers with bytes of the file, 1 MB at most, counted after the header that `crc` leaves out |
| `{ call: "change", id, name, writes }` | writes `[address, bytes]` pairs, or refuses |

`ranges` is a list of `[address, size]`. Their bytes are sent one after the other, and all belong to the same frame.

| The emulator sends | When |
|---|---|
| `{ answer: id, data }` | a call succeeded. `data` may be empty |
| `{ answer: id, error: { code, message } }` | a call failed. The codes are in [the format](format.md) |
| `{ watch, frame, data }` | something watched changed |
| `{ event: "pause" }`, `{ event: "resume" }` | the game stops or goes on |

## Before you write anything

![A change goes through three questions before the memory is written](change.svg)

- Compare each write with `companion.json` **in the emulator**: both its address and its size must be those of a value the change names. The page cannot be trusted to do it.
- Ask the player for no permission: a cheat is a change like another. `companion.json` files made before may carry a field `cheat`: ignore it.
- Keep the state of the game before the first change, and let the player go back to it.
- Apply all the writes of a change between the same two frames, or none.

## Keep the page in

A companion is code written by a stranger. These are needed together:

- Serve every file with this header:

```
Content-Security-Policy: sandbox allow-scripts; default-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'
```

- Add `X-Content-Type-Options: nosniff`, `X-DNS-Prefetch-Control: off` and `Access-Control-Allow-Origin: *`. In the sandbox a page has no origin, and could not load its own files without the last one.
- Refuse every request that is not a file of the zip, and every change of page.
- Remove WebRTC: this policy does not cover it, and it reaches the network. Have the web view run this line before any script of any page or frame. On Android, that is `WebViewCompat.addDocumentStartJavaScript` with `"*"` as origin:

```js
for(const n of['RTCPeerConnection','webkitRTCPeerConnection'])Object.defineProperty(globalThis,n,{value:undefined});
```

Do not put that line at the start of the scripts you serve instead: a page can undo it. When the web view has no way to run it first (`DOCUMENT_START_SCRIPT` is not supported), show no companion and tell the player why. Tried in Android web views 83, which does not support it, and 143.
