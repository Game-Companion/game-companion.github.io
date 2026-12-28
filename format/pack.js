import { unzipSync, zipSync } from "fflate";

/** The bytes of a .companion file, from a Map of path to bytes. */
export const pack = (files) => zipSync(Object.fromEntries(files), { level: 9 });

/** The files of a .companion, a Map of path to bytes. Throws when it is not a zip. */
export function unpack(bytes) {
  const entries = Object.entries(unzipSync(bytes)).filter(([path]) => !path.endsWith("/"));
  return new Map(entries);
}

/** The name a companion gets when it is packed: "My Game!" gives my-game.companion. */
export function fileNameOf(manifest) {
  const plain = manifest.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const slug = plain.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${slug || "game"}.companion`;
}

