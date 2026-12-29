import assert from "node:assert/strict";
import { test } from "node:test";
import { companionProblems, manifestProblems } from "../format/check.js";
import { fileNameOf, pack, unpack } from "../format/pack.js";
import { consoles, filesOf, fromRoot, text } from "../tools/files.js";

const right = () => JSON.parse(text("template", "companion.json"));
const problemsOf = (edit) => {
  const manifest = right();
  edit(manifest);
  return manifestProblems(manifest, consoles);
};

test("the companions of this repository are right", () => {
  for (const folder of [["template"], ["tools", "address-finder"], ["site", "demo", "companion"]]) {
    assert.deepEqual(companionProblems(filesOf(fromRoot(...folder)), consoles).problems, []);
  }
});

test("names each mistake of companion.json", () => {
  const cases = [
    [(m) => { m.api = 2; }, /"api" must be 1/],
    [(m) => { delete m.name; }, /"name" is missing/],
    [(m) => { delete m.games; }, /"games" must be a list/],
    [(m) => { m.games[0].console = "toString"; }, /unknown console "toString"/],
    [(m) => { m.games[0].crc = "123"; }, /8 hexadecimal digits/],
    [(m) => { m.values.coins.type = "u12"; }, /unknown type "u12"/],
    [(m) => { m.values.coins.at = "7E0010"; }, /must look like/],
    [(m) => { m.values.coins.at = "0x7FFFFF"; }, /outside the memory of the Super Nintendo/],
    [(m) => { m.values.coins.byteOrder = "middle"; }, /"byteOrder" must be/],
    [(m) => { m.changes.heal.values = ["life"]; }, /"life" is not in "values"/],
    [(m) => { m.changes.heal.values = []; }, /must be a list of names/],
  ];
  for (const [edit, expected] of cases) assert.match(problemsOf(edit).join("\n"), expected);
});

test("a value of the Game Boy Color is in one of its two areas", () => {
  const problemsAt = (at, type = "u8", console = "gameboycolor") => problemsOf((m) => {
    m.games = [{ console, crc: "00000000" }];
    m.values = { coins: { at, type } };
    m.changes = {};
  });
  for (const at of ["0xC000", "0xDFFF", "0x10000", "0x15FFF"]) assert.deepEqual(problemsAt(at), []);
  for (const at of ["0xBFFF", "0xE000", "0xFFFF", "0x16000"]) assert.match(problemsAt(at).join(), /outside the memory of the Game Boy Color/);
  assert.match(problemsAt("0xDFFF", "u16").join(), /outside/);
  assert.match(problemsAt("0x10000", "u8", "gameboy").join(), /outside the memory of the Game Boy$/);
});

test("says when nothing can be read", () => {
  assert.match(companionProblems(new Map(), consoles).problems.join("\n"), /companion.json is missing/);
  const broken = new Map([["companion.json", new TextEncoder().encode("{")]]);
  assert.match(companionProblems(broken, consoles).problems.join("\n"), /companion.json: /);
});

test("finds what an emulator would not run in a page", () => {
  const files = filesOf(fromRoot("template"));
  files.set("index.html", new TextEncoder().encode('<script>1</script><b onclick="x()">'));
  files.set("game.js", new Uint8Array());
  const all = companionProblems(files, consoles).problems.join("\n");
  for (const expected of [/does not include/, /holds a script/, /onclick/, /game.js is given/]) assert.match(all, expected);
});

test("packs and unpacks the same files", () => {
  const files = filesOf(fromRoot("template"));
  assert.deepEqual(new Map([...unpack(pack(files))].sort()), new Map([...files].sort()));
  assert.throws(() => unpack(new Uint8Array([1, 2, 3])));
});

test("names a file after the companion", () => {
  assert.equal(fileNameOf({ name: "Pokémon: Édition Rouge!" }), "pokemon-edition-rouge.companion");
});

test("the documentation lists the consoles of consoles.json", () => {
  const rows = text("docs", "format.md").split("<!-- consoles -->")[1].split("## ")[0].split("\n").filter((line) => line.startsWith("| `"));
  const expected = Object.entries(consoles).map(([id, one]) => {
    const memory = one.areas.map((area) => `${area.name}, \`${area.at}\`, ${area.size / 1024} KB`).join("; ");
    return `| \`${id}\` | ${one.name} | ${one.byteOrder} | ${memory} |`;
  });
  assert.deepEqual(rows, expected);
});
