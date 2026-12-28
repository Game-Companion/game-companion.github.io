import assert from "node:assert/strict";
import { test } from "node:test";
import { arrived, connected } from "./together.js";

const manifest = {
  values: {
    coins: { at: "0x7E0010", type: "u16" },
    speed: { at: "0x7E0012", type: "s16", shift: 4 },
    score: { at: "0x7E0014", type: "u32", byteOrder: "big" },
    hearts: { at: "0x7E0018", type: "u8" },
  },
  changes: { buy: { values: ["coins", "speed", "score"] }, heal: { values: ["hearts"], cheat: true } },
};

function open(t, options, consoleId = "supernintendo", given = manifest) {
  const all = connected(consoleId, given, options);
  t.after(all.close);
  return all;
}

test("says what runs", async (t) => {
  const { game } = open(t);
  const { console, crc, byteOrder, areas } = await game.info();
  assert.deepEqual([console, crc, byteOrder, areas[0].at], ["supernintendo", "12345678", "little", 0x7e0000]);
});

test("reads named values in the byte order of the console, or their own", async (t) => {
  const { game, host } = open(t);
  host.at(0x7e0010, 8).set([0x2c, 0x01, 0xf0, 0xff, 0x00, 0x01, 0x00, 0x02]);
  const seen = [];
  await game.watch(["coins", "speed", "score"], (values) => seen.push({ ...values }));
  host.tick(0);
  await arrived();
  assert.deepEqual(seen, [{ coins: 300, speed: -1, score: 65538 }]);
});

test("reads a big-endian console", async (t) => {
  const given = { values: { air: { at: "0xFFB636", type: "u16" } } };
  const { game, host } = open(t, {}, "megadrive", given);
  host.at(0xffb636, 2).set([0x03, 0x80]);
  let air = null;
  await game.watch(["air"], (values) => { ({ air } = values); });
  host.tick(0);
  await arrived();
  assert.equal(air, 0x380);
});

test("tells only what changed, no faster than asked, until it is stopped", async (t) => {
  const { game, host } = open(t);
  const seen = [];
  const stop = await game.watchMemory([["0x7E0018", 1]], ([bytes]) => seen.push(bytes[0]), { rate: 10 });
  const step = async (now, hearts) => {
    host.at(0x7e0018, 1)[0] = hearts;
    host.tick(now);
    await arrived();
  };
  await step(0, 3);
  await step(50, 4);
  assert.deepEqual(seen, [3]);
  await step(100, 4);
  await step(200, 4);
  assert.deepEqual(seen, [3, 4]);
  stop();
  await arrived();
  await step(300, 5);
  assert.deepEqual(seen, [3, 4]);
});

test("writes every number of a declared change", async (t) => {
  const { game, host, done } = open(t);
  await game.change("buy", { coins: 300, speed: -1, score: 65538 });
  assert.deepEqual([...host.at(0x7e0010, 8)], [0x2c, 0x01, 0xf0, 0xff, 0x00, 0x01, 0x00, 0x02]);
  assert.deepEqual(done, ["buy"]);
});

test("refuses what was not declared, and writes nothing of it", async (t) => {
  const { game, host } = open(t);
  await assert.rejects(game.change("rob", { coins: 9 }), { code: "not-declared" });
  await assert.rejects(game.change("buy", { coins: 9, hearts: 9 }), { code: "not-declared" });
  await assert.rejects(game.change("buy", { lives: 9 }), { code: "invalid" });
  await assert.rejects(game.change("buy", { coins: 65536 }), { code: "invalid" });
  assert.equal(host.getValue("coins"), 0);
});

test("refuses a cheat until it is allowed, and any change during a pause", async (t) => {
  let isAllowed = false;
  const { game, host } = open(t, { cheatsAllowed: () => isAllowed });
  await assert.rejects(game.change("heal", { hearts: 5 }), { code: "cheats-off" });
  isAllowed = true;
  await game.change("heal", { hearts: 5 });
  assert.equal(host.getValue("hearts"), 5);
  host.setPaused(true);
  await assert.rejects(game.change("heal", { hearts: 1 }), { code: "paused" });
});

test("refuses an address outside the memory", async (t) => {
  const { game } = open(t);
  await assert.rejects(game.read([["0x7FFFFF", 2]]), { code: "invalid" });
  await assert.rejects(game.watchMemory([[0, 1]], () => {}), { code: "invalid" });
});

test("reads the file of the game when there is one", async (t) => {
  const { game } = open(t, { rom: new Uint8Array([1, 2, 3, 4]) });
  assert.deepEqual([...(await game.rom(1, 2))], [2, 3]);
  const without = open(t);
  await assert.rejects(without.game.rom(0, 1), { code: "unavailable" });
});

test("tells a pause and its end", async (t) => {
  const { game, host } = open(t);
  const seen = [];
  await game.info();
  game.on("pause", () => seen.push("pause"));
  game.on("resume", () => seen.push("resume"));
  host.setPaused(true);
  host.setPaused(false);
  await arrived();
  assert.deepEqual(seen, ["pause", "resume"]);
});
