// The API and the simulated emulator, talking through a real channel, without a browser.
import vm from "node:vm";
import { SimulatedHost } from "../simulator/host.js";
import { consoles, text } from "../tools/files.js";

/** Starts game.js in a page of its own, connected to a host. Give what the host needs beyond its console. */
export function connected(consoleId, manifest, options = {}) {
  let listener = null;
  const page = { addEventListener: (type, callback) => { listener = callback; }, atob, btoa, TextDecoder };
  page.window = page;
  vm.runInNewContext(text("api", "game.js"), page);
  const done = [], refused = [];
  const host = new SimulatedHost({
    manifest, consoleId, console: consoles[consoleId], crc: "12345678", rom: null, cheatsAllowed: () => false,
    onChange: (name) => done.push(name), onRefusal: (reason) => refused.push(reason), ...options,
  });
  host.connect({ postMessage: (data, origin, ports) => listener({ data, ports }) });
  return { game: page.game, host, done, refused, close: () => host.port.close() };
}

/** Resolves when messages already sent have arrived. */
export const arrived = () => new Promise((resolve) => { setTimeout(resolve, 20); });
