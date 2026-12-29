// Makes dist/: the site, with the simulator, which also works alone from the disk.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { marked } from "marked";
import { companionProblems } from "../format/check.js";
import { fileNameOf, pack } from "../format/pack.js";
import { consoles, filesOf, fromRoot, text } from "./files.js";

const ORGANISATION = "https://github.com/Game-Companion";
const SITE = "https://game-companion.github.io/";
const FONTS = [
  ["Bricolage Grotesque", "bricolage-grotesque", 700], ["Bricolage Grotesque", "bricolage-grotesque", 800],
  ["Atkinson Hyperlegible", "atkinson-hyperlegible", 400], ["Atkinson Hyperlegible", "atkinson-hyperlegible", 700],
  ["Martian Mono", "martian-mono", 400], ["Martian Mono", "martian-mono", 700],
];
const PAGES = [["guide", "guide"], ["format", "format"], ["emulators", "emulators"], ["simulator", "simulator"]];
const english = JSON.parse(text("site", "text", "en.json"));
const gameJs = text("api", "game.js");

const out = (name) => fromRoot("dist", name);
const write = (name, content) => writeFileSync(out(name), content);
const fontFile = (family, weight) => fromRoot("node_modules", "@fontsource", family, "files", `${family}-latin-${weight}-normal.woff2`);

function fontRules(urlOf) {
  return FONTS.map(([name, family, weight]) => `@font-face{font-family:"${name}";font-weight:${weight};font-display:swap;src:url(${urlOf(family, weight)}) format("woff2")}`).join("\n");
}

async function bundle(entry, define) {
  const result = await build({ entryPoints: [fromRoot(...entry)], bundle: true, format: "esm", minify: true, write: false, define, legalComments: "eof" });
  return result.outputFiles[0].text;
}

function packed(folder) {
  const files = filesOf(folder);
  const { manifest, problems } = companionProblems(files, consoles);
  if (problems.length) throw new Error(`${folder}: ${problems.join("; ")}`);
  return { manifest, bytes: pack(files) };
}

function header(words, current) {
  const links = PAGES.map(([page, key]) => {
    const mark = page === current ? ' aria-current="page"' : "";
    const label = page === "guide" ? "Guide" : words[key].replace(/^(Open the |Ouvrir le )s/, "S");
    return `<a href="${words.root}${page}.html"${mark}>${label}</a>`;
  });
  const other = current ? "" : `<a href="${words.other}" hreflang="${words.otherLang}" lang="${words.otherLang}">${words.otherName}</a>`;
  return `<header><nav class="top"><a class="name" href="./">Game Companion</a>${links.join("")}${other}</nav></header>`;
}

function home(words) {
  const companions = JSON.parse(text("site", "companions.json")).map((one) => (
    `<li><a href="${ORGANISATION}/${one.repository}">${one.name}</a><span>${consoles[one.console].name}. ${one[words.lang]}.</span></li>`));
  const filled = text("site", "home.html").replace(/\{\{(\w+)\}\}/g, (whole, key) => {
    if (!(key in words)) throw new Error(`site/text/${words.lang}.json has no "${key}"`);
    return words[key];
  });
  return filled.replace("<!--header-->", header(words)).replace("<!--companions-->", companions.join("\n"));
}

function documentation(name) {
  const body = marked.parse(text("docs", `${name}.md`)).replaceAll(`href="${SITE}`, 'href="').replace(/href="(\w+)\.md"/g, 'href="$1.html"')
    .replaceAll("<table>", '<div class="table"><table>').replaceAll("</table>", "</table></div>");
  const title = /<h1>(.*?)<\/h1>/.exec(body)[1];
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title} – Game Companion</title><link rel="stylesheet" href="site.css"></head><body>${header(english, name)}<main class="doc">${body}</main></body></html>`;
}

rmSync(fromRoot("dist"), { recursive: true, force: true });
mkdirSync(out("fr"), { recursive: true });
mkdirSync(out("fonts"));

const demo = packed(fromRoot("site", "demo", "companion"));
const finder = packed(fromRoot("tools", "address-finder"));
write(fileNameOf(finder.manifest), finder.bytes);
write("template.zip", pack(filesOf(fromRoot("template"))));

const examples = [demo, finder].map(({ manifest, bytes }) => ({ name: manifest.name, packed: Buffer.from(bytes).toString("base64") }));
const script = await bundle(["simulator", "simulator.js"], { GAME_JS: JSON.stringify(gameJs), EXAMPLES: JSON.stringify(examples) });
const inlineFont = (family, weight) => `data:font/woff2;base64,${readFileSync(fontFile(family, weight)).toString("base64")}`;
const parts = {
  "/*fonts*/": fontRules(inlineFont), "/*theme*/": text("site", "theme.css"), "/*simulator*/": text("simulator", "simulator.css"),
  "<!--header-->": header(english, "simulator"), "/*script*/": script.replaceAll("</script", "<\\/script"),
};
let simulator = text("simulator", "simulator.html");
for (const [mark, content] of Object.entries(parts)) simulator = simulator.replace(mark, () => content);
write("simulator.html", simulator);

const demoFiles = Object.fromEntries([...filesOf(fromRoot("site", "demo", "companion"))].map(([path, bytes]) => [path, new TextDecoder().decode(bytes)]));
write("demo.js", await bundle(["site", "demo", "demo.js"], { GAME_JS: JSON.stringify(gameJs), DEMO: JSON.stringify(demoFiles) }));
write("index.html", home(english));
write("fr/index.html", home(JSON.parse(text("site", "text", "fr.json"))));
for (const name of ["guide", "format", "emulators"]) write(`${name}.html`, documentation(name));
for (const picture of ["how-it-works.svg", "change.svg"]) cpSync(fromRoot("docs", picture), out(picture));
for (const picture of ["miniplanets.webp", "ucity.webp"]) cpSync(fromRoot("site", picture), out(picture));
for (const [, family, weight] of FONTS) cpSync(fontFile(family, weight), out(`fonts/${family}-${weight}.woff2`));
for (const family of new Set(FONTS.map(([, one]) => one))) cpSync(fromRoot("node_modules", "@fontsource", family, "LICENSE"), out(`fonts/${family}-LICENSE.txt`));
write("site.css", [fontRules((family, weight) => `fonts/${family}-${weight}.woff2`), text("site", "theme.css"), text("site", "site.css")].join("\n"));
console.log("dist/ is ready");
