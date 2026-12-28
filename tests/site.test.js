import assert from "node:assert/strict";
import { test } from "node:test";
import { Road } from "../site/demo/road.js";
import { consoles, text } from "../tools/files.js";

const pen = new Proxy({}, { get: () => () => {}, set: () => true });
const playing = () => {
  const memory = {};
  return { memory, road: new Road({ getContext: () => pen }, memory) };
};
const run = (road, frames) => { for (let frame = 0; frame < frames; frame++) road.step(); };

test("the two languages have the same texts", () => {
  const [en, fr] = ["en", "fr"].map((lang) => JSON.parse(text("site", "text", `${lang}.json`)));
  assert.deepEqual(Object.keys(fr), Object.keys(en));
});

test("every listed companion is for a known console, in both languages", () => {
  for (const one of JSON.parse(text("site", "companions.json"))) assert.ok(consoles[one.console] && one.en && one.fr, one.name);
});

test("the game of the page picks up coins, and slimes hurt only with the lantern", () => {
  const { memory, road } = playing();
  run(road, 800);
  assert.equal(memory.hearts, 4);
  assert.ok(memory.coins > 0);
  memory.item = 2;
  run(road, 1800);
  assert.notEqual(memory.hearts, 4);
});

test("the game of the page goes round the road", () => {
  const { memory, road } = playing();
  run(road, 20000);
  assert.ok(memory.place >= 0 && memory.place < 256 && memory.coins <= 99);
});
