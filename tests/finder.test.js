import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { text } from "../tools/files.js";

const page = {};
vm.runInNewContext(`${text("tools", "address-finder", "search.js")}; found = narrow; address = addressOf;`, page);
const places = (kept) => [...kept].map(({ at, way }) => `${at} ${way.name}`);

test("keeps the places that follow the number of the game", () => {
  const first = page.found(null, [12, 11, 0x12, 96, 0, 12], 12, true);
  assert.deepEqual(places(first), ["0 u8", "5 u8", "1 u8, counted from 0", "2 u8, decimal digits", "3 u8, times 8", "4 u16"]);
  assert.deepEqual(places(page.found(first, [12, 11, 0x13, 96, 0, 13], 13, true)), ["5 u8", "2 u8, decimal digits", "4 u16"]);
});

test("gives the address of a place in each area of the console", () => {
  const areas = [{ at: 0xc000, size: 8 }, { at: 0x10000, size: 16 }];
  assert.deepEqual([0, 7, 8, 23].map((at) => page.address(areas, at)), [0xc000, 0xc007, 0x10000, 0x1000f]);
});

test("reads two bytes in the order of the console", () => {
  assert.deepEqual(places(page.found(null, [0x2c, 0x01], 300, false)), ["0 u16"]);
  assert.deepEqual(places(page.found(null, [0x2c, 0x01], 300, true)), []);
});
