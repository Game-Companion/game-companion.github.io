import consoles from "../../format/consoles.json";
import { SimulatedHost } from "../../simulator/host.js";
import { pageOf } from "../../simulator/page.js";
import { Road } from "./road.js";

/* global GAME_JS, DEMO */
const NAMES = ["hearts", "coins", "item", "place"];
const CHANGED_FOR = 700;
const $ = (id) => document.getElementById(id);
const encoder = new TextEncoder();
const files = new Map(Object.entries(DEMO).map(([path, text]) => [path, encoder.encode(text)]));
const manifest = JSON.parse(DEMO["companion.json"]);
const { lang, dataset } = document.documentElement;
files.set("index.html", encoder.encode(DEMO["index.html"].replace('lang="en"', `lang="${lang}"`)));

const host = new SimulatedHost({
  manifest,
  consoleId: "supernintendo",
  console: consoles.supernintendo,
  crc: "00000000",
  rom: null,
  cheatsAllowed: () => $("demo-cheats").checked,
  onChange: () => {},
  onRefusal: () => {},
});
const memory = {};
for (const name of NAMES) {
  Object.defineProperty(memory, name, { get: () => host.getValue(name), set: (number) => host.setValue(name, number) });
}

const cells = NAMES.map((name) => ({ name, cell: $(`byte-${name}`), shown: null, until: 0 }));
function showBytes(now) {
  for (const one of cells) {
    const number = host.getValue(one.name);
    if (number !== one.shown) {
      one.until = one.shown === null || one.name === "place" ? 0 : now + CHANGED_FOR;
      one.shown = number;
      one.cell.textContent = number.toString(16).toUpperCase().padStart(2, "0");
    }
    one.cell.classList.toggle("changed", now < one.until);
  }
}

const road = new Road($("demo-game"), memory);
const page = $("demo-page"), pause = $("demo-pause");
page.onload = () => {
  host.connect(page.contentWindow);
  if (host.paused) host.setPaused(true);
};
page.srcdoc = pageOf(files, GAME_JS);

function setPaused(paused) {
  host.setPaused(paused);
  pause.textContent = paused ? dataset.play : dataset.pause;
}
pause.addEventListener("click", () => setPaused(!host.paused));

// A real console draws 60 pictures a second, whatever the screen of the visitor does.
const FRAME = 1000 / 60;
let before = performance.now(), late = 0;
function loop(now) {
  late = Math.min(late + now - before, 100);
  before = now;
  for (; late >= FRAME; late -= FRAME) if (!host.paused) road.step();
  road.draw();
  showBytes(now);
  host.tick(now);
  requestAnimationFrame(loop);
}
if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true);
requestAnimationFrame(loop);
