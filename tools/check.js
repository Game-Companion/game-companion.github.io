// node tools/check.js <folder>…: says what is wrong in companions, and packs the right ones into dist/.
import { mkdirSync, writeFileSync } from "node:fs";
import { companionProblems } from "../format/check.js";
import { fileNameOf, pack } from "../format/pack.js";
import { consoles, filesOf, fromRoot } from "./files.js";

const folders = process.argv.slice(2);
if (!folders.length) {
  console.error("Usage: npm run check -- <folder of a companion>…");
  process.exit(2);
}
for (const folder of folders) {
  const files = filesOf(folder);
  const { manifest, problems } = companionProblems(files, consoles);
  if (problems.length) {
    process.exitCode = 1;
    for (const problem of problems) console.error(`${folder}: ${problem}`);
    continue;
  }
  mkdirSync(fromRoot("dist"), { recursive: true });
  const target = fromRoot("dist", fileNameOf(manifest));
  writeFileSync(target, pack(files));
  console.log(`${folder}: right, packed in ${target}`);
}
