// Макеты миниатюр, пока нет построек владельца. Настоящая постройка приходит
// файлом .schem (schem.mjs), эти сцены тогда не нужны.
import { Grid, hash, smooth } from "./grid.mjs";

const pick = (list, ...at) => list[Math.floor(hash(...at) * list.length)];
const { round, floor, hypot, abs, max, min, PI, cos, sin } = Math;

// Каждая миниатюра — свой биом: материалы держатся одной гаммы с фоном карточки.
const BIOMES = {
  autumn: {
    grass: ["#d39a40", "#c98a35", "#dba84c"], dirt: ["#a4562f", "#964b28"], rock: ["#b5683f", "#c4774a", "#a85c38"], dark: ["#7a3d28", "#6d3524"],
    wall: ["#f6e6c8", "#efdab6"], stone: ["#f1e0c8", "#e8d4b8", "#f6e8d4"], roof: ["#d9551f", "#cc4c1a", "#e5652b"], trim: ["#8a2f14", "#7d2911"],
    leaf: ["#e8741e", "#f08a2b", "#d95f17"], leaf2: ["#f4b233", "#eea227", "#f9c04a"], pine: ["#a8451c", "#983c17", "#b85023"], path: ["#f0d6a2", "#e6c78e"], water: "#4aa3c9", flag: ["#ffc83a"],
  },
  lagoon: {
    grass: ["#3d88d0", "#347cc4", "#4b96dc"], dirt: ["#3c68a8", "#345c98"], rock: ["#4f7fc0", "#4673b2", "#5d8dcc"], dark: ["#26468a", "#203c78"],
    wall: ["#eaf5f5", "#dcedf0"], stone: ["#a5cdd8", "#97c2cf", "#b4d8e1"], roof: ["#2263c9", "#1d57b5", "#2e74da"], trim: ["#153d80", "#113470"],
    leaf: ["#3f8fe8", "#3582da", "#4d9cf2"], leaf2: ["#a4d0ff", "#92c4fb", "#b6daff"], pine: ["#2560bc", "#1f55aa", "#2e6ccb"], path: ["#e6ecd6", "#d8e0c8"], water: "#1c8fe0", flag: ["#ff8a1f"],
  },
  forest: {
    grass: ["#6fae2b", "#64a125", "#7aba33"], dirt: ["#7d6334", "#70582d"], rock: ["#8b9a6e", "#7e8d62", "#98a77b"], dark: ["#55663c", "#4a5a34"],
    wall: ["#f4f2d8", "#e9e6c6"], stone: ["#c7d0a4", "#bac496", "#d4dcb4"], roof: ["#4f9a24", "#458c1e", "#5ba92b"], trim: ["#2f6315", "#285711"],
    leaf: ["#7ec92a", "#70bb22", "#8dd637"], leaf2: ["#b9ec4d", "#aae03e", "#c8f562"], pine: ["#3f8f2f", "#368228", "#4a9c38"], path: ["#e9e2ae", "#ddd59c"], water: "#35b8a6", flag: ["#ff8a1f"],
  },
};

function setup(biome, sx, sy, sz) {
  const g = new Grid(sx, sy, sz);
  const p = Object.fromEntries(Object.entries(BIOMES[biome]).map(([key, v]) => [key, Array.isArray(v) ? v.map((h) => g.mat(h)) : g.mat(v, { gloss: 0.3 })]));
  p.wood = [g.mat("#b07a45"), g.mat("#a36f3c")];
  p.log = [g.mat("#65412a"), g.mat("#5a3923")];
  p.foam = [g.mat("#f7fbfb"), g.mat("#e6f4f7")];
  p.lamp = g.mat("#ffbe5c", { glow: 8 });
  p.window = g.mat("#ffb347", { glow: 3.6 });
  p.iron = [g.mat("#4b4a52")];
  /** Заливка с разбросом оттенков. only — не трогать занятое. */
  const fill = (m, x0, x1, y0, y1, z0, z1, only = false) => {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!only || !g.get(x, y, z)) g.put(x, y, z, Array.isArray(m) ? pick(m, x, y, z) : m);
  };
  return { g, p, fill };
}

/** Парящий остров: сверху рельеф top(x, y), снизу скала сосульками. */
function island({ g, p }, cx, cy, radius, base, depth, top) {
  for (let x = 0; x < g.sx; x++)
    for (let y = 0; y < g.sy; y++) {
      const d = hypot(x - cx, y - cy) + (smooth(x / 8 + 3, y / 8) - 0.5) * 9;
      if (d > radius) continue;
      const h = top(x, y);
      const under = (1 - (d / radius) ** 2.2) * depth * (0.55 + smooth(x / 4, y / 4 + 50) * 0.9) + smooth(x / 2.2, y / 2.2) * 5;
      for (let z = max(0, round(base - under - 2)); z <= h; z++) {
        const deep = h - z;
        const layer = floor(z + smooth(x / 6, y / 6) * 3) % 8;
        g.put(x, y, z, pick(deep === 0 ? p.grass : deep < 3 ? p.dirt : layer < 2 ? p.dark : p.rock, x, y, z));
      }
      // Трава свисает с кромки.
      if (d > radius - 1.6) for (let k = 1; k < 1 + hash(x, y, 4) * 5; k++) g.put(x, y, h - k, pick(p.grass, x, y, k));
    }
}

const ball = ({ g }, m, cx, cy, cz, r, flat = 1) => {
  const q = Math.ceil(r + 1);
  for (let x = -q; x <= q; x++) for (let y = -q; y <= q; y++) for (let z = -q; z <= q; z++) if (hypot(x, y, z / flat) <= r + (hash(cx + x, cy + y, cz + z) - 0.5) * 1.1 && !g.get(cx + x, cy + y, cz + z)) g.put(cx + x, cy + y, cz + z, pick(m, cx + x, cy + y, cz + z));
};

/** Дерево из нескольких шапок листвы. */
function tree(s, x, y, z, size = 2.4, leaf = s.p.leaf) {
  const h = round(size * 1.8) + 1;
  s.fill(s.p.log, x, x, y, y, z, z + h);
  ball(s, leaf, x, y, z + h + round(size * 0.6), size, 0.85);
  ball(s, leaf, x + round(size * 0.8), y - 1, z + h, size * 0.65);
  ball(s, leaf, x - 1, y + round(size * 0.8), z + h - 1, size * 0.65);
}

function pine({ g, p, fill }, x, y, z, h) {
  fill(p.log, x, x, y, y, z, z + 2);
  for (let c = 0; c < h; c++) {
    const r = ((h - c) / h) ** 0.9 * (h * 0.24) * [1, 0.72, 0.45][c % 3];
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (hypot(a, b) <= r + 0.2) g.put(x + a, y + b, z + 2 + c, pick(p.pine, x + a, y + b, z + c));
  }
}

const lamp = ({ g, p, fill }, x, y, z, h = 2) => {
  fill(p.log, x, x, y, y, z, z + h - 1);
  g.put(x, y, z + h, p.lamp);
};

/** Круглая башня: цоколь, окна, балкон на кронштейнах, острая крыша, флаг. */
function tower({ g, p, fill }, cx, cy, r, z, h, { roof = p.roof, flag = true } = {}) {
  const ring = (radius, row, m, hole = -1) => {
    for (let a = -r - 3; a <= r + 3; a++)
      for (let b = -r - 3; b <= r + 3; b++) {
        const d = hypot(a, b);
        if (d <= radius && d > hole) g.put(cx + a, cy + b, row, Array.isArray(m) ? pick(m, cx + a, cy + b, row) : m);
      }
  };
  for (let c = 0; c < h; c++) {
    ring(r + (c < 2 ? 0.9 : 0.35), z + c, c < 2 ? p.rock : p.stone);
    if (c > 3 && c < h - 4 && c % 6 === 0) for (const [a, b] of [[r, 0], [0, r]]) fill(p.window, cx + a, cx + a, cy + b, cy + b, z + c, z + c + 1);
  }
  ring(r + 1.4, z + h - 3, p.trim);
  ring(r + 1.4, z + h - 2, p.stone);
  ring(r + 1.4, z + h - 1, p.stone, r + 0.4);
  for (let a = -r - 1; a <= r + 1; a++) for (const [x, y] of [[a, r + 1], [r + 1, a]]) if (abs(a) % 2 && g.get(cx + x, cy + y, z + h - 1)) g.put(cx + x, cy + y, z + h - 1, 0);
  ring(r - 0.2, z + h - 1, p.wall);
  ring(r - 0.2, z + h, p.window);
  ring(r - 0.2, z + h + 1, p.wall);
  const tall = round(r * 3.6) + 3;
  for (let c = 0; c < tall; c++) ring((r + 1.5) * (1 - c / tall) ** 1.25 + 0.05, z + h + 2 + c, c === 0 ? p.trim : roof);
  const tip = z + h + 2 + tall;
  fill(p.log, cx, cx, cy, cy, tip, tip + 4);
  if (flag) for (let k = 1; k <= 4; k++) fill(p.flag, cx + k, cx + k, cy, cy, tip + 2 + (k > 2 ? 0 : 0), tip + 4 - (k === 4 ? 1 : 0));
}

/** Фахверковый дом: каменный цоколь, балки, двускатная крыша с тёмной кромкой. */
function house({ g, p, fill }, x, y, w, d, z, h, along, { roof = p.roof, chimney = true } = {}) {
  const [x1, y1] = [x + w - 1, y + d - 1];
  for (let c = 0; c < h; c++)
    for (let a = x; a <= x1; a++)
      for (let b = y; b <= y1; b++) {
        const [ex, ey] = [a === x || a === x1, b === y || b === y1];
        if (!ex && !ey) continue;
        const side = ex ? b - y : a - x;
        const beam = (ex && ey) || c === h - 1;
        const glow = !beam && (c === 2 || c === 3) && side % 3 === 2;
        g.put(a, b, z + c, glow ? p.window : c === 0 ? pick(p.stone, a, b, c) : beam ? pick(p.log, a, b, c) : pick(p.wall, a, b, c));
      }
  const span = along ? d : w;
  const last = floor((span - 1) / 2);
  for (let k = -1; k <= last; k++) {
    const row = z + h + k;
    const [lo, hi] = along ? [y + k, y1 - k] : [x + k, x1 - k];
    for (const line of [lo, hi])
      for (let e = -1; e <= (along ? w : d); e++) {
        const rim = e === -1 || e === (along ? w : d);
        const [a, b] = along ? [x + e, line] : [line, y + e];
        fill(rim ? p.trim : roof, a, a, b, b, row, row + (rim ? 0 : k < last ? 1 : 0));
      }
    if (k >= 0) for (let q = lo + 1; q < hi; q++) for (const e of [0, (along ? w : d) - 1]) {
      const [a, b] = along ? [x + e, q] : [q, y + e];
      g.put(a, b, row, k === 1 && q === floor((lo + hi) / 2) ? p.window : pick(p.wall, a, b, row));
    }
  }
  if (chimney) fill(p.dark, x + 1, x + 1, y + 1, y + 1, z + h, z + h + last + 3);
}

/** Водопад: в чашу с пеной внизу, с острова — рваными струями в пустоту. */
function falls({ g, p, fill }, x, y, wide, alongX, from, to, open = false) {
  for (let q = 0; q < wide; q++) {
    const [a, b] = alongX ? [x + q, y] : [x, y + q];
    for (let z = to + (open ? floor(hash(a, b) * 12) : 0); z <= from; z++) g.put(a, b, z, hash(a, b, floor(z / 3)) > 0.72 ? p.foam[0] : p.water);
    if (!open) fill(p.foam, a - 1, a + 1, b - 1, b + 1, to - 1, to, true);
  }
}

function crownhill() {
  const n = 80;
  const s = setup("autumn", n, n, 118);
  const { g, p, fill } = s;
  const c = 38;
  const base = 26;
  const top = (x, y) => {
    const d = hypot(x - c, y - c) + (smooth(x / 7, y / 7) - 0.5) * 6;
    return base + (d < 13 ? 14 : d < 19 ? 10 : d < 25 ? 6 : d < 31 ? 3 : 0);
  };
  const on = (x, y) => top(x, y) + 1;
  island(s, c, c, 38, base, 24, top);

  // Дорога серпантином к воротам.
  for (let t = 0; t <= 1; t += 0.0012) {
    const a = -0.35 + t * 1.75;
    const r = 35 - t * 21;
    const [x, y] = [round(c + cos(a) * r), round(c + sin(a) * r)];
    for (let q = 0; q < 9; q++) {
      const [u, v] = [x + (q % 3) - 1, y + floor(q / 3) - 1];
      if (g.get(u, v, top(u, v))) g.put(u, v, top(u, v), pick(p.path, u, v));
    }
  }

  // Замок: двор на стене, донжон, четыре разные башни, ворота.
  const z = base + 14;
  for (let x = c - 11; x <= c + 11; x++)
    for (let y = c - 11; y <= c + 11; y++) {
      const edge = max(abs(x - c), abs(y - c));
      fill(p.stone, x, x, y, y, base + 8, z);
      if (edge >= 10) fill(p.stone, x, x, y, y, z, z + 6);
      if (edge === 11 && (x + y) % 2) fill(p.stone, x, x, y, y, z + 7, z + 7);
      if (edge === 11) g.put(x, y, z + 5, pick(p.trim, x, y));
    }
  fill(p.stone, c - 6, c + 5, c - 7, c + 4, z + 1, z + 20);
  for (const row of [6, 13]) {
    fill(p.trim, c - 6, c + 5, c - 7, c + 4, z + row + 5, z + row + 5);
    for (const k of [-4, -1, 2]) {
      fill(p.window, c + 5, c + 5, c + k - 1, c + k - 1, z + row, z + row + 2);
      fill(p.window, c + k, c + k, c + 4, c + 4, z + row, z + row + 2);
    }
  }
  for (let k = -1; k <= 6; k++) {
    fill(k < 0 ? p.trim : p.roof, c - 6 + k, c + 5 - k, c - 7 + k, c + 4 - k, z + 20 + (k + 1) * 2, z + 21 + (k + 1) * 2);
  }
  tower(s, c - 7, c - 8, 3, z, 34);
  tower(s, c + 7, c - 8, 3, z, 22);
  tower(s, c - 8, c + 7, 3, z, 18);
  tower(s, c + 10, c + 10, 2, base + 8, 19);
  // Ворота с ближней стороны.
  fill(p.stone, c - 1, c + 5, c + 11, c + 12, base + 10, z + 8);
  fill(p.log, c + 1, c + 3, c + 13, c + 13, base + 11, z + 1);
  fill(p.window, c + 2, c + 2, c + 13, c + 13, z + 4, z + 5);
  for (let k = 0; k < 4; k++) fill(p.roof, c - 2 + k, c + 6 - k, c + 10, c + 13, z + 9 + k, z + 9 + k);

  // Город террасами.
  const homes = [[58, 34, 7, 8, 5, false], [59, 46, 8, 6, 5, true], [52, 56, 7, 7, 6, false], [40, 59, 8, 6, 5, true], [29, 57, 7, 7, 5, false], [18, 50, 8, 6, 5, true], [60, 24, 6, 7, 5, false], [42, 68, 7, 5, 4, true], [66, 38, 5, 6, 4, false], [16, 38, 6, 7, 5, false]];
  for (const [x, y, w, d, h, along] of homes) {
    const floorZ = max(on(x, y), on(x + w - 1, y + d - 1), on(x, y + d - 1), on(x + w - 1, y));
    fill(p.rock, x, x + w - 1, y, y + d - 1, base, floorZ - 1);
    house(s, x, y, w, d, floorZ, h, along);
  }
  // Мельница у обрыва.
  const mill = [27, 68];
  tower(s, ...mill, 2, on(...mill), 11, { flag: false });
  for (let k = -7; k <= 7; k++) for (const [dx, dz] of [[k, k], [k, -k]]) if (k) {
    g.put(mill[0] + dx, mill[1] + 5, on(...mill) + 10 + dz, p.log[0]);
    if (abs(k) > 2) g.put(mill[0] + dx, mill[1] + 5, on(...mill) + 10 + dz + 1, pick(p.foam, k, dz));
  }
  fill(p.log, mill[0], mill[0], mill[1] + 3, mill[1] + 5, on(...mill) + 10, on(...mill) + 10);

  // Ручей от стены и водопад с края.
  for (let y = 40; y < 80; y++) {
    const x = 70 + round(sin(y / 4) * 1.2) - floor((y - 40) / 3);
    for (let q = 0; q < 3; q++) if (g.get(x + q, y, top(x + q, y)) && y > 52) g.put(x + q, y, top(x + q, y), p.water);
  }
  falls(s, 62, 63, 4, true, base, 4, true);

  for (const [x, y, size, kind] of [[68, 30, 3, 1], [71, 46, 2.4, 0], [50, 66, 3.2, 1], [36, 70, 2.6, 0], [20, 60, 3, 1], [12, 46, 3.2, 0], [10, 32, 3, 1], [66, 56, 2.6, 0], [55, 28, 2.2, 0], [24, 44, 2.2, 1], [70, 22, 3, 0], [36, 54, 2, 1], [49, 52, 2, 1], [58, 14, 3.2, 1], [14, 22, 3.2, 0], [30, 8, 3, 0]]) if (g.get(x, y, top(x, y))) tree(s, x, y, on(x, y), size, kind ? p.leaf2 : p.leaf);
  for (const [x, y, h] of [[8, 38, 14], [20, 20, 17], [44, 6, 15], [66, 14, 13], [24, 12, 15]]) if (g.get(x, y, top(x, y))) pine(s, x, y, on(x, y), h);
  for (const [x, y] of [[65, 44], [57, 53], [48, 63], [37, 66], [57, 43], [38, 56], [26, 55], [72, 36]]) if (g.get(x, y, top(x, y))) lamp(s, x, y, on(x, y), 3);
  // Поле с урожаем.
  for (let x = 56; x < 64; x++) for (let y = 66; y < 74; y++) if (g.get(x, y, top(x, y)) && x % 2) g.put(x, y, on(x, y), pick(p.leaf2, x, y));
  return { grid: g, look: "warm" };
}

function wharf() {
  const n = 82;
  const s = setup("lagoon", n, n, 96);
  const { g, p, fill } = s;
  const c = 40;
  const base = 28;
  const pool = 23;
  const top = (x, y) => {
    const near = (x - c + (y - c)) / 1.42;
    const lip = max(0, min(1, (near + 14) / 30));
    return round(base + 20 - lip * 17 + (smooth(x / 6, y / 6) - 0.5) * 8);
  };
  const on = (x, y) => top(x, y) + 1;
  island(s, c, c, 39, base, 26, top);
  // Чаша лагуны.
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const d = hypot(x - c, y - c) + (smooth(x / 5 + 20, y / 5) - 0.5) * 4;
      if (d > pool) continue;
      for (let z = base - 1; z < 80; z++) g.put(x, y, z, z <= base + 1 ? p.water : 0);
      if (d > pool - 1.6) g.put(x, y, base + 1, pick(p.foam, x, y));
      if (d > pool - 1.6 && hash(x, y) > 0.5) fill(p.rock, x, x, y, y, base + 1, base + 1 + floor(hash(x, y, 2) * 3));
    }

  // Помост полукольцом на сваях.
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const d = hypot(x - c, y - c);
      if (d < 16 || d > 20.5 || x + y < 62) continue;
      g.put(x, y, base + 4, pick(p.wood, floor((x - y) / 2), 3));
      if (d < 17 && (x + y) % 4 === 0) fill(p.log, x, x, y, y, base, base + 6);
      if (d > 19.8 && (x * 3 + y) % 6 === 0) fill(p.log, x, x, y, y, base, base + 4);
    }

  // Корабль носом к зрителю-слева: корпус, палуба, три мачты.
  const [sx, sy] = [c, c - 1];
  const half = (t) => (t > 7 ? max(0, 5.2 - (t - 7) * 0.72) : t < -11 ? 4 : 5);
  for (let t = -14; t <= 14; t++)
    for (let q = -6; q <= 6; q++)
      for (let k = 0; k < 8; k++) {
        const rise = (abs(t) / 14) ** 3 * 2.5;
        const w = half(t) - (7 - k) * 0.35;
        if (abs(q) > w || k < rise - 0.5) continue;
        const shell = abs(q) > w - 1.2 || k < rise + 0.8;
        const deck = k === 5;
        if (!shell && !deck) continue;
        g.put(sx + q, sy + t, base + 1 + k, k === 7 ? pick(p.roof, q, t) : k === 4 && shell ? pick(p.foam, q, t) : deck && !shell ? pick(p.wood, q, 1) : pick(p.log, q, t, k));
      }
  fill(p.log, sx - 4, sx + 4, sy - 14, sy - 9, base + 8, base + 12);
  fill(p.wood, sx - 4, sx + 4, sy - 14, sy - 9, base + 13, base + 13);
  for (const k of [-2, 0, 2]) fill(p.window, sx + k, sx + k, sy - 9, sy - 9, base + 10, base + 11);
  for (const k of [-13, -11]) fill(p.window, sx + 4, sx + 4, sy + k, sy + k, base + 10, base + 11);
  lamp(s, sx + 4, sy - 14, base + 14, 2);
  for (let k = 0; k < 7; k++) fill(p.log, sx, sx, sy + 14 + k, sy + 14 + k, base + 8 + floor(k / 2), base + 8 + floor(k / 2));
  for (const [at, height, wide] of [[7, 28, 7], [-1, 35, 8], [-8, 27, 6]]) {
    fill(p.log, sx, sx, sy + at, sy + at, base + 6, base + 6 + height);
    let z = base + 13;
    for (const [w, h] of [[wide, 10], [wide - 2, 7]]) {
      if (z + h > base + 5 + height) break;
      fill(p.log, sx - w, sx + w, sy + at, sy + at, z + h, z + h);
      // Парус надут: середина ушла вперёд.
      for (let k = 0; k < h; k++) for (let q = -w + 1; q <= w - 1; q++) {
        const puff = round(sin((k / (h - 1)) * PI) * cos((q / w) * 1.3) * 2.6);
        fill(floor((q + 20) / 3) % 2 ? p.roof : p.foam, sx + q, sx + q, sy + at + 1, sy + at + puff + 1, z + k, z + k);
      }
      z += h + 1;
    }
    for (let k = 1; k <= 4; k++) fill(p.flag, sx + k, sx + k, sy + at, sy + at, base + 4 + height, base + 6 + height);
  }
  fill(p.wood, sx - 1, sx + 1, sy - 2, sy, base + 37, base + 37);

  // Маяк на скале.
  const light = [18, 26];
  const lz = on(...light) - 2;
  for (let k = 0; k < 24; k++) for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) if (hypot(a, b) <= 3.6 - k * 0.055) g.put(light[0] + a, light[1] + b, lz + k, pick(floor(k / 5) % 2 ? p.roof : p.foam, a, b, k));
  for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
    const d = hypot(a, b);
    if (d <= 3.7) g.put(light[0] + a, light[1] + b, lz + 24, pick(p.trim, a, b));
    if (d <= 1.6) fill(p.lamp, light[0] + a, light[0] + a, light[1] + b, light[1] + b, lz + 25, lz + 27);
    for (let k = 0; k < 4; k++) if (d <= 3 - k * 0.8) g.put(light[0] + a, light[1] + b, lz + 28 + k, pick(p.trim, a, b, k));
  }

  // Домики на краю и лестницы к помосту.
  for (const [x, y, w, d, h, along] of [[28, 9, 8, 7, 6, true], [41, 8, 7, 6, 5, false], [8, 36, 7, 8, 6, false], [66, 30, 6, 7, 5, false], [32, 67, 7, 6, 5, true]]) {
    const z = max(on(x, y), on(x + w - 1, y + d - 1), on(x + w - 1, y), on(x, y + d - 1));
    fill(p.rock, x, x + w - 1, y, y + d - 1, base + 1, z - 1);
    house(s, x, y, w, d, z, h, along);
  }
  for (const [x, y, wide, alongX] of [[27, 23, 4, true], [21, 31, 4, false], [50, 19, 3, true]]) falls(s, x, y, wide, alongX, top(x, y), base + 2);
  falls(s, 57, 73, 5, true, top(57, 72), 6, true);
  falls(s, 76, 47, 4, false, top(75, 48), 8, true);
  for (let k = 0; k < 9; k++) {
    for (let q = 0; q < 5; q++) if (g.get(57 + q, 73 - k, top(57 + q, 73 - k))) g.put(57 + q, 73 - k, top(57 + q, 73 - k), p.water);
    for (let q = 0; q < 4; q++) if (g.get(76 - k, 47 + q, top(76 - k, 47 + q))) g.put(76 - k, 47 + q, top(76 - k, 47 + q), p.water);
  }
  for (const [x, y, h] of [[22, 14, 20], [12, 28, 18], [36, 5, 17], [50, 9, 19], [56, 12, 15], [6, 46, 16], [10, 52, 18], [16, 58, 14], [62, 18, 16], [24, 7, 15], [68, 24, 12], [22, 64, 13], [72, 40, 9], [14, 20, 16]]) if (g.get(x, y, top(x, y))) pine(s, x, y, on(x, y), h);
  for (const [x, y, size, kind] of [[69, 44, 2.4, 1], [66, 58, 3, 0], [48, 71, 2.8, 1], [40, 74, 2.2, 0], [70, 52, 2, 0], [60, 65, 2, 1]]) if (g.get(x, y, top(x, y))) tree(s, x, y, on(x, y), size, kind ? p.leaf2 : p.leaf);
  for (const [x, y] of [[58, 43], [55, 52], [46, 57], [38, 59], [59, 34], [30, 57]]) lamp(s, x, y, base + 5, 3);
  for (const [x, y, h] of [[57, 47, 3], [58, 48, 2], [50, 55, 3], [52, 55, 2], [51, 57, 1], [59, 39, 2]]) fill(p.wood, x, x + 1, y, y + 1, base + 5, base + 4 + h);
  return { grid: g, look: "sea" };
}

/** «Твой мир»: слева готов, справа край ещё слетается из блоков по чертежу. */
function plot() {
  const n = 80;
  const s = setup("forest", n, n, 112);
  const { g, p, fill } = s;
  const c = 38;
  const base = 28;
  const line = g.mat("#7fb325", { glow: 0.12 });
  const top = (x, y) => base + round(max(0, 9 - hypot(x - 34, y - 34) * 0.36) + smooth(x / 9, y / 9) * 3);
  const on = (x, y) => top(x, y) + 1;
  island(s, c, c, 37, base, 25, top);
  const wood = p.log;

  // Ствол с корнями, немного закручен.
  const [tx, ty] = [32, 32];
  for (let k = -3; k < 42; k++) {
    const r = 4.4 + max(0, 4 - k) * 0.6 - k * 0.05;
    const [ox, oy] = [round(sin(k / 13) * 2.5), round(cos(k / 11) * 1.8)];
    for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) {
      const lobes = k < 5 ? sin(Math.atan2(b, a) * 5) * (5 - k) * 0.4 : 0;
      if (hypot(a, b) <= r + lobes) g.put(tx + a + ox, ty + b + oy, base + 9 + k, pick(wood, a, floor(k / 3), b));
    }
  }
  // Крона: много шапок двух оттенков, светлые сверху.
  const crown = base + 50;
  for (const [a, b, z, r, light] of [[0, 0, 6, 11, 0], [12, 2, 0, 8, 0], [2, 13, -1, 8.5, 0], [-12, 4, 1, 8, 0], [3, -13, 2, 8, 0], [9, 10, -6, 6, 0], [-8, 12, -4, 6, 0], [14, -8, -3, 6, 0], [1, 1, 14, 7.5, 1], [9, 5, 8, 5.5, 1], [-6, 8, 8, 5.5, 1], [15, 4, 6, 4, 1], [4, 16, 5, 4, 1]]) ball(s, light ? p.leaf2 : p.leaf, tx + a, ty + b, crown + z, r, 0.72);
  // Ветви к шапкам и фонари на верёвках.
  for (const [a, b, z] of [[12, 2, -4], [2, 13, -5], [9, 10, -9]]) for (let t = 0; t <= 1; t += 0.04) fill(wood, round(tx + a * t), round(tx + a * t) + 1, round(ty + b * t), round(ty + b * t) + 1, round(crown - 16 + (z + 14) * t), round(crown - 16 + (z + 14) * t) + 1);
  for (const [a, b, len] of [[14, 6, 7], [7, 15, 8], [11, 12, 6], [18, 0, 6], [0, 19, 6], [17, -7, 7]]) {
    let z = crown + 4;
    while (z > base && !g.get(tx + a, ty + b, z)) z--;
    while (z > base && g.get(tx + a, ty + b, z)) z--;
    if (z < base + 25) continue;
    fill(p.iron, tx + a, tx + a, ty + b, ty + b, z - len + 1, z);
    g.box(tx + a, tx + a, ty + b, ty + b, z - len - 1, z - len, p.lamp);
  }
  // Домики на дереве с площадками, лестница спиралью.
  for (const [x, y, z, w, d, along] of [[36, 30, 23, 8, 8, false], [28, 37, 33, 8, 7, true]]) {
    fill(p.wood, x - 2, x + w + 1, y - 2, y + d + 1, base + z, base + z);
    for (let a = x - 2; a <= x + w + 1; a++) for (let b = y - 2; b <= y + d + 1; b++) if ((a === x - 2 || a === x + w + 1 || b === y - 2 || b === y + d + 1) && (a + b) % 2) g.put(a, b, base + z + 1, p.log[0]);
    for (const [a, b] of [[x + w, y + d], [x + w, y], [x, y + d]]) for (let k = 1; k < 6; k++) fill(p.log, a - k, a - k, b - (b > ty + 4 ? k : 0), b - (b > ty + 4 ? k : 0), base + z - k, base + z - k, true);
    house(s, x, y, w, d, base + z + 1, 6, along, { chimney: false });
    lamp(s, x + w + 1, y + d + 1, base + z + 1, 3);
  }
  for (let t = 0; t < 1; t += 0.004) {
    const a = 0.2 + t * 5.2;
    const [x, y, z] = [tx + round(cos(a) * 7), ty + round(sin(a) * 7), base + 9 + round(t * 15)];
    fill(p.wood, x, x + 1, y, y + 1, z, z, true);
  }

  // Готовая сторона: домик, пруд, лес.
  for (const [x, y, w, d, h, along] of [[20, 58, 9, 7, 5, true], [12, 44, 7, 8, 5, false]]) {
    const z = max(on(x, y), on(x + w - 1, y + d - 1), on(x, y + d - 1), on(x + w - 1, y));
    fill(p.rock, x, x + w - 1, y, y + d - 1, base - 2, z - 1);
    house(s, x, y, w, d, z, h, along);
  }
  for (const [x, y, h] of [[8, 34, 15], [12, 24, 18], [20, 14, 17], [30, 7, 15], [42, 6, 13], [12, 54, 12], [14, 62, 11]]) if (g.get(x, y, top(x, y))) pine(s, x, y, on(x, y), h);
  for (const [x, y, size, kind] of [[32, 68, 2.6, 1], [52, 10, 3, 0], [40, 62, 2, 0], [60, 18, 2.6, 1], [34, 58, 1.8, 1]]) if (g.get(x, y, top(x, y))) tree(s, x, y, on(x, y), size, kind ? p.leaf2 : p.leaf);
  for (const [x, y] of [[30, 64], [40, 56], [50, 40], [18, 54]]) lamp(s, x, y, on(x, y), 3);
  for (let t = 0; t <= 1; t += 0.004) {
    const [x, y] = [round(26 + t * 26), round(66 - t * 24 - sin(t * PI) * 4)];
    for (let q = 0; q < 4; q++) if (g.get(x + (q % 2), y + (q >> 1), top(x + (q % 2), y + (q >> 1)))) g.put(x + (q % 2), y + (q >> 1), top(x + (q % 2), y + (q >> 1)), pick(p.path, x, y, q));
  }

  // Цветы и кусты, чтобы поляна не пустовала.
  for (let k = 0; k < 150; k++) {
    const [x, y] = [6 + floor(hash(k, 31) * 68), 6 + floor(hash(k, 32) * 68)];
    if (!g.get(x, y, top(x, y)) || g.get(x, y, on(x, y)) || hypot(x - tx, y - ty) < 9) continue;
    if (k % 6 === 0) ball(s, p.leaf, x, y, on(x, y), 1.5);
    else g.put(x, y, on(x, y), pick([...p.flag, ...p.wall, ...p.leaf2], x, y, 6));
  }

  // Правый ближний угол: вместо земли светящийся чертёж, над ним летят блоки.
  const loose = [];
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const edge = (x - c) * 1.05 + (y - c) * 0.45 + (smooth(x / 5, y / 5 + 70) - 0.5) * 12;
      if (edge < 21) continue;
      const far = min(1, (edge - 21) / 20);
      for (let z = 0; z < base + 24; z++) {
        const m = g.get(x, y, z);
        if (!m || hash(floor(x / 3), floor(y / 3), floor(z / 3) + 7) > far * 1.7 + 0.1) continue;
        g.put(x, y, z, 0);
      }
      const h = top(x, y);
      if (g.get(x, y, h) || !g.inside(x, y, h)) continue;
      if (hypot(x - c, y - c) < 38 && (x % 6 === 0 || y % 6 === 0) && (x + y) % 4) g.put(x, y, base - 2, line);
      if (hypot(x - c, y - c) < 35 && hash(x, y, 77) > 0.965) loose.push([x, y, h + 3 + floor(hash(x, y, 5) * 16 * far)]);
    }
  for (const [x, y, z] of loose) {
    const big = floor(hash(x, y, 9) * 3);
    fill(pick([p.grass, p.grass, p.leaf2, p.stone, p.wood, p.dirt], x, y, 11), x, x + big, y, y + big, z, z + big, true);
  }
  return { grid: g, look: "forest" };
}

export const SCENES = { crownhill, wharf, plot };
