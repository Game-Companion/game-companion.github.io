import consoles from "../format/consoles.json";
import { TYPE_SIZES, companionProblems, consolesOf } from "../format/check.js";
import { fileNameOf, pack, unpack } from "../format/pack.js";
import { SimulatedHost } from "./host.js";
import { pageOf } from "./page.js";

/* global GAME_JS, EXAMPLES */
const LOGGED = 200;
const $ = (id) => document.getElementById(id);
let files = null, manifest = null, host = null, rom = null, crc = null;
let sliders = [];

function log(text, isProblem = false) {
  const line = document.createElement("li");
  line.textContent = text;
  line.classList.toggle("problem", isProblem);
  $("log").prepend(line);
  if ($("log").children.length > LOGGED) $("log").lastChild.remove();
}

function crcOf(bytes) {
  let rest = 0xffffffff;
  for (const byte of bytes) {
    rest ^= byte;
    for (let bit = 0; bit < 8; bit++) rest = rest & 1 ? (rest >>> 1) ^ 0xedb88320 : rest >>> 1;
  }
  return ((rest ^ 0xffffffff) >>> 0).toString(16).toUpperCase().padStart(8, "0");
}

/** The largest number a slider gives when the companion does not say. */
function largestOf(value) {
  const bits = 8 * TYPE_SIZES[value.type] - (value.type[0] === "s" ? 1 : 0);
  return Math.min(65535, (2 ** bits - 1) / 2 ** (value.shift || 0));
}

function titleOf({ name, version }) {
  if (version === undefined) return name;
  return `${name} ${version}`;
}

function addSlider(name, value) {
  const label = document.createElement("label"), input = document.createElement("input");
  const max = value.max ?? largestOf(value);
  Object.assign(input, { type: "range", min: 0, max, step: max < 10 && value.shift ? "any" : 1, value: Math.round(max * 0.6) });
  const caption = document.createElement("span");
  const show = () => { caption.textContent = `${name} = ${host.getValue(name)}  (${value.at}, ${value.type})`; };
  const write = () => {
    host.setValue(name, Number(input.value));
    show();
  };
  input.addEventListener("input", write);
  label.append(caption, input);
  $("values").append(label);
  write();
  const refresh = () => {
    input.value = host.getValue(name);
    show();
  };
  return { input, max, write, refresh };
}

function chooseConsole() {
  const named = consolesOf(manifest);
  const offered = named.length ? named : Object.keys(consoles);
  const before = $("console").value;
  $("console").replaceChildren(...offered.map((id) => new Option(consoles[id].name, id)));
  if (offered.includes(before)) $("console").value = before;
  $("console-choice").hidden = offered.length < 2;
}

function start() {
  const consoleId = $("console").value;
  const firstGame = manifest.games.find((game) => game.console === consoleId);
  host = new SimulatedHost({
    manifest,
    consoleId,
    console: consoles[consoleId],
    crc: crc || (firstGame ? firstGame.crc : "00000000"),
    rom,
    onChange: (name) => {
      log(`Change done: ${name}`);
      for (const slider of sliders) slider.refresh();
    },
    onRefusal: (text) => log(`Refused: ${text}`, true),
  });
  $("values").textContent = "";
  sliders = Object.entries(manifest.values || {}).map(([name, value]) => addSlider(name, value));
  $("pause").textContent = "Pause";
  const page = $("page"), current = host;
  page.onload = () => current.connect(page.contentWindow);
  page.srcdoc = pageOf(files, GAME_JS);
}

function open(given) {
  $("log").textContent = "";
  const checked = companionProblems(given, consoles);
  const { problems } = checked;
  for (const problem of problems) log(problem, true);
  const isRight = !problems.length;
  for (const id of ["pack", "pause", "reload"]) $(id).disabled = !isRight;
  if (!isRight) {
    $("title").textContent = "This companion has problems";
    return;
  }
  ({ manifest } = checked);
  files = given;
  $("title").textContent = titleOf(manifest);
  chooseConsole();
  start();
  log("Right: an emulator would take it.");
}

async function bytesOf(file) {
  return new Uint8Array(await file.arrayBuffer());
}

/** The files of the chosen folder, by their path in it. Hidden files are left out. */
async function readFolder() {
  const chosen = [...$("folder").files].filter((file) => !file.webkitRelativePath.split("/").some((part) => part.startsWith(".")));
  if (!chosen.length) return;
  const entries = chosen.map(async (file) => [file.webkitRelativePath.split("/").slice(1).join("/"), await bytesOf(file)]);
  open(new Map(await Promise.all(entries)));
}

async function guarded(action) {
  try {
    await action();
  } catch (error) {
    log(error.message, true);
  }
}

let source = async () => {};
function load(reader) {
  source = reader;
  return guarded(reader);
}

$("folder").addEventListener("change", () => load(readFolder));
$("packed").addEventListener("change", () => load(async () => open(unpack(await bytesOf($("packed").files[0])))));
$("reload").addEventListener("click", () => guarded(source));
$("console").addEventListener("change", start);
$("rom").addEventListener("change", () => guarded(async () => {
  rom = await bytesOf($("rom").files[0]);
  crc = crcOf(rom);
  $("crc").textContent = `CRC of this file: ${crc}`;
  if (manifest) start();
}));
$("pause").addEventListener("click", () => {
  host.setPaused(!host.paused);
  $("pause").textContent = host.paused ? "Resume" : "Pause";
});
$("pack").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([pack(files)], { type: "application/zip" }));
  link.download = fileNameOf(manifest);
  link.click();
  URL.revokeObjectURL(link.href);
});
for (const { name, packed } of EXAMPLES) {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", () => load(async () => open(unpack(Uint8Array.from(atob(packed), (letter) => letter.charCodeAt(0))))));
  $("examples").append(button);
}

setInterval(() => {
  if (!host) return;
  const now = performance.now();
  if ($("moving").checked && !host.paused) {
    sliders.forEach((slider, index) => {
      slider.input.value = slider.max * (0.5 + 0.5 * Math.sin(now / 1500 + index));
      slider.write();
    });
  }
  host.tick(now);
}, 1000 / 60);
