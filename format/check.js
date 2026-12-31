// What makes a companion valid. Used by the simulator in the browser and by the tools on the command line.

export const TYPE_SIZES = { u8: 1, s8: 1, u16: 2, s16: 2, u32: 4, s32: 4 };
export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_TOTAL_BYTES = 32 * 1024 * 1024;
const BYTE_ORDERS = ["big", "little"];
const ADDRESS = /^0x[0-9a-f]+$/i;
const VERSION = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

const isObject = (thing) => typeof thing === "object" && thing !== null && !Array.isArray(thing);

/** The consoles a companion is for, each once. Empty when it names no game. */
export function consolesOf(manifest) {
  return [...new Set((manifest.games || []).map((game) => game.console))];
}

function gameProblems(games, consoles) {
  if (!Array.isArray(games)) return ['"games" must be a list'];
  const problems = [];
  games.forEach((game, index) => {
    const where = `game ${index + 1}`;
    if (!isObject(game)) {
      problems.push(`${where}: must be an object`);
      return;
    }
    if (!Object.hasOwn(consoles, game.console)) {
      problems.push(`${where}: unknown console "${game.console}", known: ${Object.keys(consoles).join(", ")}`);
    }
    if (!/^[0-9a-f]{8}$/i.test(game.crc)) problems.push(`${where}: "crc" must be 8 hexadecimal digits`);
  });
  return problems;
}

function isInside(address, size, console) {
  return console.areas.some((area) => address >= Number(area.at) && address + size <= Number(area.at) + area.size);
}

function valueProblems(name, value, consoles) {
  if (!isObject(value)) return [`value "${name}": must be an object`];
  const problems = [];
  const size = Object.hasOwn(TYPE_SIZES, value.type) ? TYPE_SIZES[value.type] : 0;
  if (!size) problems.push(`value "${name}": unknown type "${value.type}", known: ${Object.keys(TYPE_SIZES).join(", ")}`);
  if (!ADDRESS.test(value.at)) problems.push(`value "${name}": "at" must look like "0x7E0010"`);
  if (value.byteOrder !== undefined && !BYTE_ORDERS.includes(value.byteOrder)) {
    problems.push(`value "${name}": "byteOrder" must be "big" or "little"`);
  }
  if (problems.length) return problems;
  for (const console of consoles) {
    if (!isInside(Number(value.at), size, console)) {
      problems.push(`value "${name}": ${value.at} is outside the memory of the ${console.name}`);
    }
  }
  return problems;
}

function changeProblems(name, change, values) {
  if (!isObject(change) || !Array.isArray(change.values) || !change.values.length) {
    return [`change "${name}": "values" must be a list of names`];
  }
  return change.values
    .filter((value) => !Object.hasOwn(values, value))
    .map((value) => `change "${name}": "${value}" is not in "values"`);
}

/** Any address is right: an emulator ignores the ones it cannot follow. */
function updateProblems({ version, updates }) {
  const problems = [];
  if (version !== undefined && !(typeof version === "string" && VERSION.test(version))) {
    problems.push('"version" must be three numbers, such as "1.0.2"');
  }
  if (updates === undefined) return problems;
  if (typeof updates !== "string" || !URL.canParse(updates)) problems.push('"updates" must be an address, such as "https://github.com/you/your-companion"');
  if (version === undefined) problems.push('"updates" needs a "version", to know what is newer');
  return problems;
}

/** Everything wrong in a companion.json, one sentence each. Empty when it is right. */
export function manifestProblems(manifest, consoles) {
  if (!isObject(manifest)) return ["companion.json must hold an object"];
  const problems = [];
  if (manifest.api !== 1) problems.push('"api" must be 1');
  if (typeof manifest.name !== "string" || !manifest.name) problems.push('"name" is missing');
  problems.push(...updateProblems(manifest));
  problems.push(...gameProblems(manifest.games, consoles));
  const values = manifest.values === undefined ? {} : manifest.values;
  if (!isObject(values)) return [...problems, '"values" must be an object'];
  const known = problems.length ? [] : consolesOf(manifest).map((id) => consoles[id]);
  for (const [name, value] of Object.entries(values)) problems.push(...valueProblems(name, value, known));
  const changes = manifest.changes === undefined ? {} : manifest.changes;
  if (!isObject(changes)) return [...problems, '"changes" must be an object'];
  for (const [name, change] of Object.entries(changes)) problems.push(...changeProblems(name, change, values));
  return problems;
}

/** What an emulator would refuse in a page: scripts written inside it. */
export function pageProblems(html) {
  const problems = [];
  if (!/<script[^>]*\ssrc=["']?game\.js/i.test(html)) problems.push('index.html does not include <script src="game.js"></script>');
  if (/<script(?![^>]*\ssrc=)[^>]*>/i.test(html)) problems.push("index.html holds a script: put it in a file of the companion");
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) problems.push('index.html holds an attribute such as onclick="…": use addEventListener');
  return problems;
}

/**
 * Everything wrong in the files of a companion, a Map of path to bytes. The manifest is null when it cannot be read.
 */
export function companionProblems(files, consoles) {
  const problems = [];
  let total = 0;
  for (const [path, bytes] of files) {
    total += bytes.length;
    if (bytes.length > MAX_FILE_BYTES) problems.push(`${path} is over 8 MB`);
  }
  if (total > MAX_TOTAL_BYTES) problems.push("the files are over 32 MB together");
  if (files.has("game.js")) problems.push("game.js is given by the emulator: take it out");
  if (files.has("index.html")) problems.push(...pageProblems(new TextDecoder().decode(files.get("index.html"))));
  else problems.push("index.html is missing at the top");
  if (!files.has("companion.json")) return { manifest: null, problems: [...problems, "companion.json is missing at the top"] };
  let manifest;
  try {
    manifest = JSON.parse(new TextDecoder().decode(files.get("companion.json")));
  } catch (error) {
    return { manifest: null, problems: [...problems, `companion.json: ${error.message}`] };
  }
  return { manifest, problems: [...problems, ...manifestProblems(manifest, consoles)] };
}
