// Маленькие постройки из кубиков для лаборатории: замок, арена, участок под
// заказ и лавка. Каждая — список блоков, рисует их IsoCanvas.

export type Block = { x: number; y: number; z: number; color: string; glow?: boolean };

const GRASS = "#7cc542";
const DIRT = "#94633c";
const STONE = "#9a9ca6";
const WALL = "#d6d3cb";
const ROOF = "#d8432f";
const WOOD = "#b9783f";
const DARK_WOOD = "#7a4a28";
const LEAF = "#3f9b46";
const SPRUCE = "#2b7a55";
const WATER = "#3fa9f0";
const GLOW = "#ffd45c";
const ORANGE = "#ff8a08";

/** Повторяемая «случайность»: одинаковая при каждой отрисовке. */
export const noise = (x: number, y: number, z = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

class Build {
  private cells = new Map<string, Block>();
  put(x: number, y: number, z: number, color: string, glow = false) {
    this.cells.set(`${x},${y},${z}`, { x, y, z, color, glow });
  }
  box(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, color: string) {
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) this.put(x, y, z, color);
  }
  /** Пирамидка-крыша: каждый слой на блок уже. */
  roof(x0: number, x1: number, y0: number, y1: number, z: number, color: string) {
    for (let i = 0; x0 + i <= x1 - i && y0 + i <= y1 - i; i++) this.box(x0 + i, x1 - i, y0 + i, y1 - i, z + i, z + i, color);
  }
  tree(x: number, y: number, z: number) {
    this.box(x, x, y, y, z, z + 1, DARK_WOOD);
    this.box(x - 1, x + 1, y - 1, y + 1, z + 2, z + 2, LEAF);
    this.put(x, y, z + 3, LEAF);
  }
  spruce(x: number, y: number, z: number, h: number) {
    this.box(x, x, y, y, z, z + h, SPRUCE);
    for (let k = 1; k < h; k += 2) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.put(x + dx, y + dy, z + k, SPRUCE);
  }
  /** Низ парящего острова. */
  under(radius: number, depth: number) {
    for (let z = 1; z <= depth; z++) {
      const r = radius - z * (radius / (depth + 1));
      this.disc(r, (x, y) => this.put(x, y, -z, z === 1 ? DIRT : STONE));
    }
  }
  disc(r: number, each: (x: number, y: number, d: number) => void) {
    for (let x = -Math.ceil(r); x <= r; x++)
      for (let y = -Math.ceil(r); y <= r; y++) {
        const d = Math.hypot(x, y);
        if (d <= r + noise(x, y) * 0.7 - 0.35) each(x, y, d);
      }
  }
  list() {
    const has = (x: number, y: number, z: number) => this.cells.has(`${x},${y},${z}`);
    return [...this.cells.values()]
      .filter((b) => !(has(b.x + 1, b.y, b.z) && has(b.x, b.y + 1, b.z) && has(b.x, b.y, b.z + 1)))
      .sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z);
  }
}

export function castle(): Block[] {
  const b = new Build();
  b.under(8, 4);
  const height = (d: number) => Math.max(0, Math.round(5 - Math.max(0, d - 3.4) * 1.1));
  b.disc(8, (x, y, d) => {
    const h = height(d);
    for (let z = 0; z <= h; z++) b.put(x, y, z, z === h ? GRASS : STONE);
  });
  b.box(-2, 2, -2, 2, 6, 10, WALL);
  for (const z of [7, 9]) for (const k of [-1, 1]) {
    b.put(2, k, z, GLOW, true);
    b.put(k, 2, z, GLOW, true);
  }
  b.box(0, 0, 2, 2, 6, 6, DARK_WOOD);
  b.roof(-3, 3, -3, 3, 11, ROOF);
  for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
    b.box(x, x, y, y, 5, 12, WALL);
    b.roof(x - 1, x + 1, y - 1, y + 1, 13, ROOF);
    b.box(x, x, y, y, 15, 15, DARK_WOOD);
    b.put(x, y, 16, ORANGE);
  }
  for (const [x, y] of [[6, 1], [0, 6]]) {
    b.box(x, x + 1, y, y + 1, 1, 4, WALL);
    b.put(x + 1, y, 3, GLOW, true);
    b.put(x, y + 1, 3, GLOW, true);
    b.roof(x - 1, x + 2, y - 1, y + 2, 5, ROOF);
  }
  b.tree(5, -4, 2);
  b.tree(-5, 4, 2);
  b.tree(5, 5, 1);
  return b.list();
}

export function arena(): Block[] {
  const b = new Build();
  b.under(8, 5);
  b.disc(8, (x, y, d) => {
    if (d < 4.6) return b.put(x, y, 0, WATER);
    // Ближний к зрителю край ниже, иначе арены не видно.
    const h = d < 5.6 ? 1 : x + y > 3 ? 1 : 3 + Math.round(noise(x, y, 3) * 2);
    for (let z = 0; z <= h; z++) b.put(x, y, z, d < 5.6 ? WOOD : z === h ? GRASS : STONE);
  });
  b.box(-1, 1, -1, 1, 1, 1, WOOD);
  b.box(-4, 4, 0, 0, 1, 1, WOOD);
  b.box(0, 0, -4, 4, 1, 1, WOOD);
  b.box(0, 0, 0, 0, 2, 6, DARK_WOOD);
  b.box(0, 0, 1, 3, 4, 6, "#fbfbff");
  b.put(0, 0, 7, ORANGE);
  for (const [x, y] of [[-5, 1], [1, -5], [5, 1], [1, 5]]) {
    b.put(x, y, 2, DARK_WOOD);
    b.put(x, y, 3, GLOW, true);
  }
  for (const [x, y, h] of [[-6, -3, 8], [-3, -6, 7], [-7, 2, 6], [3, -7, 9], [7, -2, 5], [-2, 7, 4]]) b.spruce(x, y, 2, h);
  return b.list();
}

/** Пустой участок со знаком вопроса: карта, которой ещё нет. */
export function plot(): Block[] {
  const b = new Build();
  b.under(5, 3);
  b.box(-4, 4, -4, 4, 0, 0, GRASS);
  b.box(-3, 3, -3, 3, 0, 0, "#e9d8a6");
  for (const [x, y] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) {
    b.box(x, x, y, y, 1, 2, DARK_WOOD);
    b.put(x, y, 3, GLOW, true);
  }
  const glyph = [".###.", "#...#", "....#", "...#.", "..#..", ".....", "..#.."];
  glyph.forEach((row, r) => [...row].forEach((c, i) => c === "#" && b.put(i - 2, 0, 8 - r, ORANGE)));
  b.box(2, 3, 2, 3, 1, 1, WOOD);
  return b.list();
}

/** Рыночная лавка: полосатый навес, лис за прилавком, на прилавке карты. */
export function stall(): Block[] {
  const b = new Build();
  b.under(9, 3);
  b.disc(9, (x, y) => b.put(x, y, 0, GRASS));
  b.box(-6, 6, -4, 6, 0, 0, WOOD);
  for (const x of [-6, 6]) for (const y of [-3, 1]) b.box(x, x, y, y, 1, 12, DARK_WOOD);
  b.box(-6, 6, -3, -3, 1, 6, WOOD);
  b.box(-5, 5, 5, 6, 1, 3, WOOD);
  b.box(-5, 5, 5, 6, 3, 3, DARK_WOOD);
  // Навес полосами, к покупателю ниже.
  for (let x = -7; x <= 7; x++) for (let y = -4; y <= 1; y++) b.put(x, y, 15 - Math.floor((y + 4) / 2), Math.floor((x + 7) / 3) % 2 ? "#fbfbff" : ORANGE);
  for (let x = -7; x <= 7; x++) b.put(x, 2, 12, Math.floor((x + 7) / 3) % 2 ? "#fbfbff" : ORANGE);
  // Лис.
  b.box(-1, 1, 3, 3, 1, 5, "#2c2f45");
  b.box(-1, 1, 2, 3, 6, 8, "#e87522");
  b.box(-1, 1, 3, 3, 6, 6, "#fbfbff");
  b.put(0, 4, 6, "#fbfbff");
  b.put(-1, 3, 7, "#1a1a1f");
  b.put(1, 3, 7, "#1a1a1f");
  b.put(-1, 2, 9, "#e87522");
  b.put(1, 2, 9, "#e87522");
  // Товар: замок, остров, сундук золота.
  b.box(-5, -4, 5, 6, 4, 5, WALL);
  b.box(-5, -4, 5, 6, 6, 6, ROOF);
  b.box(3, 4, 5, 6, 4, 4, WATER);
  b.put(3, 6, 5, LEAF);
  b.put(4, 5, 5, SPRUCE);
  b.put(4, 5, 6, SPRUCE);
  for (const x of [-6, 6]) b.put(x, 2, 9, GLOW, true);
  b.box(7, 8, 1, 2, 1, 2, WOOD);
  b.put(8, 2, 3, "#8fd900");
  b.box(-8, -7, 2, 3, 1, 1, DARK_WOOD);
  b.put(-7, 3, 2, GLOW, true);
  return b.list();
}
