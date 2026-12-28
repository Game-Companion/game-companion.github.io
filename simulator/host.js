// The emulator's side of the API, with a memory that anyone can write in: no game runs.
import { TYPE_SIZES } from "../format/check.js";

const MAX_RATE = 60;
const MAX_ROM_READ = 1024 * 1024;

class Refusal extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function toBase64(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

const fromBase64 = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

export class SimulatedHost {
  /** `cheatsAllowed` is asked at each cheat; `onChange` is told each change done; `onRefusal` each refusal. */
  constructor({ manifest, consoleId, console, crc, rom, cheatsAllowed, onChange, onRefusal }) {
    Object.assign(this, { manifest, consoleId, console, crc, rom, cheatsAllowed, onChange, onRefusal });
    this.areas = console.areas.map(({ name, at, size }) => ({ name, at: Number(at), size, bytes: new Uint8Array(size) }));
    this.watches = new Map();
    this.paused = false;
    this.frame = 0;
    this.port = null;
  }

  /** Gives the page in `target` its end of the channel. */
  connect(target) {
    const channel = new MessageChannel();
    this.port = channel.port1;
    this.port.onmessage = (event) => this.receive(JSON.parse(event.data));
    const areas = this.areas.map(({ name, at, size }) => ({ name, at, size }));
    const { manifest, consoleId, crc } = this;
    const hello = { api: 1, manifest, console: consoleId, crc, byteOrder: this.console.byteOrder, areas, host: "Simulator" };
    target.postMessage(JSON.stringify(hello), "*", [channel.port2]);
  }

  send(message) {
    if (this.port) this.port.postMessage(JSON.stringify(message));
  }

  setPaused(paused) {
    this.paused = paused;
    this.send({ event: paused ? "pause" : "resume" });
  }

  /** The bytes of the console at `address`, writable. */
  at(address, size) {
    const area = this.areas.find((one) => address >= one.at && address + size <= one.at + one.size);
    if (!area || !Number.isInteger(address) || !Number.isInteger(size) || size < 1) {
      throw new Refusal("invalid", `outside the memory: 0x${Number(address).toString(16).toUpperCase()}`);
    }
    return area.bytes.subarray(address - area.at, address - area.at + size);
  }

  gather(ranges) {
    const parts = ranges.map(([address, size]) => this.at(address, size));
    const all = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
    let to = 0;
    for (const part of parts) {
      all.set(part, to);
      to += part.length;
    }
    return all;
  }

  place(name) {
    const { at, type, byteOrder, shift } = this.manifest.values[name];
    const bytes = this.at(Number(at), TYPE_SIZES[type]);
    return { bytes, isBig: (byteOrder || this.console.byteOrder) === "big", units: 2 ** (shift || 0), type };
  }

  /** What the game itself would write: the number a named value holds. */
  setValue(name, number) {
    const { bytes, isBig, units } = this.place(name);
    let rest = Math.round(number * units) >>> 0;
    for (let index = 0; index < bytes.length; index++) {
      bytes[isBig ? bytes.length - 1 - index : index] = rest & 255;
      rest >>>= 8;
    }
  }

  getValue(name) {
    const { bytes, isBig, units, type } = this.place(name);
    const ordered = isBig ? [...bytes] : [...bytes].reverse();
    const whole = ordered.reduce((sum, byte) => sum * 256 + byte, 0);
    const count = 256 ** bytes.length;
    const isNegative = type[0] === "s" && whole >= count / 2;
    return (isNegative ? whole - count : whole) / units;
  }

  receive(message) {
    try {
      const data = this.answerTo(message);
      if (message.id) this.send({ answer: message.id, data: toBase64(data) });
    } catch (error) {
      const code = error.code || "invalid";
      this.onRefusal(`${message.call}: ${error.message}`);
      this.send({ answer: message.id, error: { code, message: error.message } });
    }
  }

  answerTo(message) {
    switch (message.call) {
      case "watch": {
        this.gather(message.ranges);
        const rate = Math.min(MAX_RATE, Math.max(1, message.rate));
        this.watches.set(message.watch, { ranges: message.ranges, every: 1000 / rate, nextAt: 0, last: null });
        return [];
      }
      case "unwatch":
        this.watches.delete(message.watch);
        return [];
      case "read":
        return this.gather(message.ranges);
      case "rom":
        return this.romBytes(message.start, message.size);
      case "change":
        this.change(message.name, message.writes);
        return [];
      default:
        throw new Refusal("invalid", `unknown call "${message.call}"`);
    }
  }

  romBytes(start, size) {
    if (!this.rom) throw new Refusal("unavailable", "choose the file of the game first");
    if (!(start >= 0 && size >= 0 && size <= MAX_ROM_READ)) throw new Refusal("invalid", "1 MB of the game at most");
    return this.rom.subarray(start, start + size);
  }

  change(name, writes) {
    const changes = this.manifest.changes || {};
    if (!Object.hasOwn(changes, name)) throw new Refusal("not-declared", `"${name}" is not in the changes of companion.json`);
    if (this.paused) throw new Refusal("paused", "the game is paused");
    const { values, cheat } = changes[name];
    const allowed = values.map((value) => this.manifest.values[value]);
    const decoded = writes.map(([address, data]) => {
      const bytes = fromBase64(data);
      const isAllowed = allowed.some((value) => Number(value.at) === address && TYPE_SIZES[value.type] === bytes.length);
      if (!isAllowed) throw new Refusal("not-declared", `"${name}" does not name 0x${address.toString(16).toUpperCase()}`);
      return [address, bytes];
    });
    if (cheat && !this.cheatsAllowed()) throw new Refusal("cheats-off", "cheats are off");
    for (const [address, bytes] of decoded) this.at(address, bytes.length).set(bytes);
    this.onChange(name);
  }

  /** One frame of the game: sends what changed to the watches whose time has come. `now` is in milliseconds. */
  tick(now) {
    if (this.paused || !this.port) return;
    this.frame++;
    for (const [id, watch] of this.watches) {
      if (now < watch.nextAt) continue;
      watch.nextAt = now + watch.every;
      const data = toBase64(this.gather(watch.ranges));
      if (data === watch.last) continue;
      watch.last = data;
      this.send({ watch: id, frame: this.frame, data });
    }
  }
}
