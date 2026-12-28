// A companion as one page, without any address to load a file from: every file it names is put inside.
const TYPES = {
  css: "text/css", gif: "image/gif", html: "text/html", jpeg: "image/jpeg", jpg: "image/jpeg", js: "text/javascript",
  json: "application/json", mjs: "text/javascript", png: "image/png", svg: "image/svg+xml", webp: "image/webp", woff2: "font/woff2",
};
// The same bans as in an emulator: no script written in the page, no network.
const POLICY = "default-src data: blob:; script-src data:; style-src data: 'unsafe-inline'; connect-src data: blob:; form-action 'none'";

function dataUrl(path, bytes) {
  const extension = path.split(".").pop().toLowerCase();
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return `data:${TYPES[extension] || "application/octet-stream"};base64,${btoa(text)}`;
}

/** The HTML to show in a sandboxed frame. `files` is a Map of path to bytes, `gameJs` the text of the API. */
export function pageOf(files, gameJs) {
  const urls = new Map([["game.js", dataUrl("game.js", new TextEncoder().encode(gameJs))]]);
  const decoder = new TextDecoder(), encoder = new TextEncoder();
  const inStyle = (css) => css.replace(/url\(\s*["']?([^"')]+)["']?\s*\)/g, (whole, path) => (urls.has(path) ? `url(${urls.get(path)})` : whole));
  const entries = [...files].sort(([a], [b]) => a.endsWith(".css") - b.endsWith(".css"));
  for (const [path, bytes] of entries) {
    const content = path.endsWith(".css") ? encoder.encode(inStyle(decoder.decode(bytes))) : bytes;
    urls.set(path, dataUrl(path, content));
  }
  const page = new DOMParser().parseFromString(decoder.decode(files.get("index.html")), "text/html");
  for (const attribute of ["src", "href"]) {
    for (const element of page.querySelectorAll(`[${attribute}]`)) {
      const url = urls.get(element.getAttribute(attribute));
      if (url) element.setAttribute(attribute, url);
    }
  }
  for (const style of page.querySelectorAll("style")) style.textContent = inStyle(style.textContent);
  const policy = page.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = POLICY;
  page.head.prepend(policy);
  return `<!DOCTYPE html>${page.documentElement.outerHTML}`;
}
