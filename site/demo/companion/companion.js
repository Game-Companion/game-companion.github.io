const IN_FRENCH = /^fr/i.test(document.documentElement.lang);
const TEXT = IN_FRENCH
  ? { items: ["Épée", "Bouclier", "Lanterne"], heal: "Soigner", coins: "Pièces :", hearts: "cœurs", off: "Autorisez d'abord les triches." }
  : { items: ["Sword", "Shield", "Lantern"], heal: "Heal", coins: "Coins:", hearts: "hearts", off: "Allow the cheats first." };
const FULL = 5;
const $ = (id) => document.getElementById(id);

async function change(name, numbers) {
  try {
    await game.change(name, numbers);
    $("message").textContent = "";
  } catch (error) {
    $("message").textContent = error.code === "cheats-off" ? TEXT.off : error.message;
  }
}

const items = TEXT.items.map((name, item) => {
  const button = document.createElement("button");
  button.textContent = name;
  button.addEventListener("click", () => change("take", { item }));
  $("items").append(button);
  return button;
});
$("heal").textContent = TEXT.heal;
$("heal").addEventListener("click", () => change("heal", { hearts: FULL }));

game.watch(["hearts", "coins", "item", "place"], (values) => {
  $("hearts").textContent = "♥".repeat(values.hearts) + "♡".repeat(FULL - values.hearts);
  $("hearts").setAttribute("aria-label", `${values.hearts} ${TEXT.hearts}`);
  $("coins").textContent = `${TEXT.coins} ${values.coins}`;
  $("road").firstElementChild.style.left = `calc(${(values.place * 100) / 256}% - 6px)`;
  items.forEach((button, item) => {
    button.classList.toggle("held", item === values.item);
    button.setAttribute("aria-pressed", item === values.item);
  });
}, { rate: 30 });
game.on("pause", () => document.body.classList.add("asleep"));
game.on("resume", () => document.body.classList.remove("asleep"));
