const show = (id, text) => { document.getElementById(id).textContent = text; };

// Called with every value at first, then each time one of them changes.
game.watch(["health", "coins"], (values) => {
  show("health", values.health);
  show("coins", values.coins);
});

document.getElementById("heal").addEventListener("click", async () => {
  try {
    await game.change("heal", { health: 20 });
    show("message", "");
  } catch (error) {
    show("message", error.code === "cheats-off" ? "Turn the cheats on first." : error.message);
  }
});
