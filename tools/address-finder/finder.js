const LISTED = 40;
const $ = (id) => document.getElementById(id);
let number = 0, kept = null;
const given = [];

function showFound(areaStart) {
  const lines = kept.slice(0, LISTED).map(({ at, way }) => `0x${(areaStart + at).toString(16).toUpperCase()}  ${way.name}`);
  $("found").textContent = [`Numbers given: ${given.join(", ")}`, `${kept.length} places left`, ...lines].join("\n");
}

for (const button of document.querySelectorAll("[data-step]")) {
  button.addEventListener("click", () => {
    number = Math.min(65535, Math.max(0, number + Number(button.dataset.step)));
    $("shown").textContent = number;
  });
}

$("search").addEventListener("click", async () => {
  const asked = number;
  try {
    const { areas, byteOrder } = await game.info();
    const [bytes] = await game.read([[areas[0].at, areas[0].size]]);
    kept = narrow(kept, bytes, asked, byteOrder === "big");
    given.push(asked);
    showFound(areas[0].at);
  } catch (error) {
    $("found").textContent = `The memory could not be read: ${error.message}`;
  }
});

$("restart").addEventListener("click", () => {
  kept = null;
  given.length = 0;
  $("found").textContent = "";
});
