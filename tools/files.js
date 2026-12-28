import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = new URL("..", import.meta.url).pathname;
export const fromRoot = (...path) => join(root, ...path);
export const text = (...path) => readFileSync(fromRoot(...path), "utf8");
export const consoles = JSON.parse(text("format", "consoles.json"));

/** Every file of a folder, a Map of path to bytes. Hidden files are left out. */
export function filesOf(folder) {
  const entries = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
  const paths = entries.map((entry) => join(entry.parentPath, entry.name)).sort();
  const named = paths.map((path) => [relative(folder, path).split(sep).join("/"), new Uint8Array(readFileSync(path))]);
  return new Map(named.filter(([path]) => !path.split("/").some((part) => part.startsWith("."))));
}
