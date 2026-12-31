// node tools/check.js [--tag v1.0.0] <folder>…: says what is wrong in companions, and packs the right ones into dist/.
import { mkdirSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { companionProblems } from "../format/check.js";
import { fileNameOf, pack } from "../format/pack.js";
import { consoles, filesOf, fromRoot } from "./files.js";

const { values: { tag }, positionals: folders } = parseArgs({ allowPositionals: true, options: { tag: { type: "string" } } });
if (!folders.length) {
  console.error("Usage: npm run check -- [--tag v1.0.0] <folder of a companion>…");
  process.exit(2);
}
for (const folder of folders) {
  const files = filesOf(folder);
  const { manifest, problems } = companionProblems(files, consoles);
  if (tag && manifest && tag !== `v${manifest.version}`) problems.push(`the tag ${tag} is not the version of companion.json, ${manifest.version}`);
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
