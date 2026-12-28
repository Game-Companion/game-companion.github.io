// Lantern Road, a tiny game made for this page. All it knows is in the four bytes of its memory, like a real game:
// what the companion writes there changes what happens on the road.
const WIDTH = 160, HEIGHT = 112, GROUND = 88, HERO_X = 44, LENGTH = 1024, SPEED = 0.55;
export const SWORD = 0, SHIELD = 1, LANTERN = 2;
const FULL_HEARTS = 5, MAX_COINS = 99, NIGHT_FROM = 300, NIGHT_TO = 760;
const SLIMES = [230, 420, 700, 860], COINS = [120, 150, 330, 360, 520, 620, 650, 780, 940, 970];
const HERO = ["..rrrr..", ".rrrrrr.", ".hssss..", ".hsksk..", "..ssss..", ".bbbbbb.", "bbbbbbbb", "s.bbbb.s", "..bbbb..", "..n..n..", ".nn..nn."];
const STEP = ["..rrrr..", ".rrrrrr.", ".hssss..", ".hsksk..", "..ssss..", ".bbbbbb.", "bbbbbbbb", "s.bbbb.s", "..bbbb..", "...nn...", "..nnnn.."];
const SLIME = ["...ee...", "..eeee..", ".eeeeee.", "eekeekee", "eeeeeeee", "eeeeeeee"];
const COLOURS = { r: "#c8401f", h: "#6b3e1d", s: "#f2c9a0", k: "#14213d", b: "#2f6fb0", n: "#4a2f1a", e: "#4c9a4a" };

export class Road {
  /** `memory` reads and writes { hearts, coins, item, place }. */
  constructor(canvas, memory) {
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    this.pen = canvas.getContext("2d");
    this.memory = memory;
    this.x = 0;
    this.time = 0;
    this.gone = new Set();
    this.flash = 0;
    memory.hearts = 4;
    memory.coins = 0;
    memory.item = SWORD;
    memory.place = 0;
  }

  /** One frame of the game. */
  step() {
    this.time++;
    if (this.flash) this.flash--;
    this.x += SPEED;
    if (this.x >= LENGTH) {
      this.x -= LENGTH;
      this.gone.clear();
    }
    const hero = (this.x + HERO_X) % LENGTH;
    this.memory.place = Math.floor((hero * 256) / LENGTH);
    for (const at of COINS) if (Math.abs(at - hero) < 5) this.meet(at, () => this.takeCoin());
    for (const at of SLIMES) if (Math.abs(at - hero) < 11) this.meet(at, () => this.meetSlime());
  }

  meet(at, action) {
    if (this.gone.has(at)) return;
    this.gone.add(at);
    action();
  }

  takeCoin() {
    this.memory.coins = this.memory.coins >= MAX_COINS ? 0 : this.memory.coins + 1;
  }

  meetSlime() {
    if (this.memory.item !== LANTERN) return; // The sword and the shield both keep the slime away.
    this.flash = 30;
    this.memory.hearts = this.memory.hearts > 1 ? this.memory.hearts - 1 : FULL_HEARTS;
  }

  sprite(rows, x, y) {
    rows.forEach((row, dy) => [...row].forEach((letter, dx) => {
      if (letter === ".") return;
      this.pen.fillStyle = COLOURS[letter];
      this.pen.fillRect(Math.round(x) + dx, Math.round(y) + dy, 1, 1);
    }));
  }

  /** Where something of the road is on the picture, for a road that goes round. */
  onPicture(at) {
    const x = (((at - this.x) % LENGTH) + LENGTH) % LENGTH;
    return x > LENGTH - 60 ? x - LENGTH : x;
  }

  hills(colour, height, stretch, speed) {
    this.pen.fillStyle = colour;
    for (let x = 0; x < WIDTH; x++) {
      const far = ((x + this.x * speed) * 2 * Math.PI) / stretch;
      const top = Math.round(GROUND - height - Math.sin(far) * 8 - Math.sin(far * 2.3) * 4);
      this.pen.fillRect(x, top, 1, GROUND - top);
    }
  }

  draw() {
    const { pen } = this;
    pen.fillStyle = "#a9d5e8";
    pen.fillRect(0, 0, WIDTH, HEIGHT);
    this.hills("#7fb3c0", 26, 128, 0.25);
    this.hills("#5c9a86", 10, 64, 0.5);
    pen.fillStyle = "#7a9a4e";
    pen.fillRect(0, GROUND, WIDTH, HEIGHT - GROUND);
    pen.fillStyle = "#d8bd84";
    pen.fillRect(0, GROUND + 3, WIDTH, 9);
    pen.fillStyle = "#b99a62";
    for (let at = 0; at < LENGTH; at += 16) pen.fillRect(Math.round(this.onPicture(at)), GROUND + 5 + (at % 5), 4, 1);
    for (const at of COINS) {
      if (this.gone.has(at)) continue;
      const wide = Math.floor(this.time / 10) % 4 === 0 ? 2 : 5;
      pen.fillStyle = "#f5c518";
      pen.fillRect(Math.round(this.onPicture(at) - wide / 2), GROUND - 8, wide, 6);
    }
    for (const at of SLIMES) {
      if (this.gone.has(at)) continue;
      this.sprite(SLIME, this.onPicture(at) - 4, GROUND - 3 - (Math.floor(this.time / 16) % 2));
    }
    this.night();
    this.hero();
  }

  hero() {
    if (this.flash && Math.floor(this.flash / 3) % 2) return;
    this.sprite(Math.floor(this.time / 9) % 2 ? HERO : STEP, HERO_X - 4, GROUND - 8);
    const { pen } = this, x = HERO_X + 4, y = GROUND - 4;
    if (this.memory.item === SWORD) {
      pen.fillStyle = "#f7f9fb";
      pen.fillRect(x + 1, y, 8, 2);
      pen.fillStyle = "#4a2f1a";
      pen.fillRect(x, y - 1, 1, 4);
    } else if (this.memory.item === SHIELD) {
      pen.fillStyle = "#f7f9fb";
      pen.fillRect(x, y - 3, 4, 7);
      pen.fillStyle = "#c8401f";
      pen.fillRect(x + 1, y - 2, 2, 5);
    } else {
      pen.fillStyle = "#4a2f1a";
      pen.fillRect(x, y - 1, 4, 1);
      pen.fillStyle = "#f5c518";
      pen.fillRect(x, y, 4, 4);
    }
  }

  night() {
    const hero = (this.x + HERO_X) % LENGTH;
    const depth = Math.min(1, (hero - NIGHT_FROM) / 60, (NIGHT_TO - hero) / 60);
    if (depth <= 0) return;
    const { pen } = this, isLit = this.memory.item === LANTERN;
    for (let y = 0; y < HEIGHT; y += 2) {
      for (let x = 0; x < WIDTH; x += 2) {
        const far = Math.hypot(x - HERO_X - 6, y - GROUND);
        let dark = 0.86;
        if (isLit && far < 62) dark = far < 42 ? 0.05 : 0.45;
        pen.fillStyle = `rgba(14, 22, 48, ${dark * depth})`;
        pen.fillRect(x, y, 2, 2);
      }
    }
  }
}
