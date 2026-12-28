// Макеты миниатюр, пока нет построек владельца. Настоящая постройка приходит
// файлом .schem (schem.mjs), эти сцены тогда не нужны.
import { Grid, hash, smooth } from "./grid.mjs";

const pick = (list, ...at) => list[Math.floor(hash(...at) * list.length)];

// Каждая миниатюра — свой биом: материалы держатся одной гаммы с фоном карточки.
const BIOMES = {
  autumn: {
    grass: ["#c98a35", "#bd7d2e", "#d39a40"], dirt: ["#a4562f", "#964b28"], rock: ["#b5683f", "#c4774a", "#a85c38"], dark: ["#6d3524", "#5f2c1e"],
    wall: ["#f3ddb8", "#ecd2a8"], stone: ["#dcb48a", "#d1a679", "#e4c19a"], roof: ["#d9551f", "#c94a19", "#e5652b"], leaf: ["#e8741e", "#d95f17", "#f29130"], spruce: ["#b8431a", "#a53a16", "#c95322"],
    sand: ["#eec98b", "#e6bd7a"], bloom: ["#f7b733", "#ee9f22"], water: "#d9773a",
  },
  lagoon: {
    grass: ["#3fa98c", "#379c82", "#4bb698"], dirt: ["#3a7087", "#33647a"], rock: ["#4f86a3", "#447996", "#5b94b0"], dark: ["#274a6b", "#213f5e"],
    wall: ["#e4f1f2", "#d6e8ec"], stone: ["#8fc1cf", "#82b5c5", "#9dcdd8"], roof: ["#1f5fc4", "#1a53b0", "#2a6ed3"], leaf: ["#2ea58f", "#279783", "#38b39c"], spruce: ["#1c7a80", "#176c73", "#23888c"],
    sand: ["#dfe6cf", "#d2dcc4"], bloom: ["#7fe3e0", "#68d5d6"], water: "#1c8fe0",
  },
  amethyst: {
    grass: ["#8a5fc4", "#7e53b8", "#966dcf"], dirt: ["#5a3d86", "#503577"], rock: ["#6a4e96", "#5f4489", "#7659a4"], dark: ["#38265c", "#30204f"],
    wall: ["#efe2f7", "#e4d3f0"], stone: ["#c0a2df", "#b394d5", "#ccb1e8"], roof: ["#a24be0", "#9340d0", "#b15bec"], leaf: ["#e58ad6", "#da79ca", "#ef9de1"], spruce: ["#7d3fc0", "#7036b0", "#8a4bcd"],
    sand: ["#e3cdf2", "#d8bfea"], bloom: ["#f3a5de", "#ea92d3"], water: "#7a4be0",
  },
};

function palette(g, biome) {
  const tone = BIOMES[biome];
  const set = (...hexes) => hexes.map((h) => g.mat(h));
  return {
    grass: set(...tone.grass),
    dirt: set(...tone.dirt),
    rock: set(...tone.rock),
    dark: set(...tone.dark),
    wall: set(...tone.wall),
    stone: set(...tone.stone),
    red: set(...tone.roof),
    wood: set("#a8713f", "#9a6536"),
    log: set("#5f3d22", "#563619"),
    leaf: set(...tone.leaf),
    spruce: set(...tone.spruce),
    sand: set(...tone.sand),
    pink: set(...tone.bloom),
    sail: set("#f6f3ea", "#ece8dc"),
    orange: g.mat("#ff7a10"),
    gold: g.mat("#ffc83a", { gloss: 0.15 }),
    water: g.mat(tone.water, { gloss: 0.35 }),
    crystal: [g.mat("#9a2ff0", { glow: 0.45, gloss: 0.25 }), g.mat("#b85cff", { glow: 0.6, gloss: 0.25 })],
    lamp: g.mat("#ffbe5c", { glow: 9 }),
    window: g.mat("#ffb347", { glow: 4.5 }),
  };
}

const fill = (g, mats, x0, x1, y0, y1, z0, z1) => {
  for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) g.put(x, y, z, Array.isArray(mats) ? pick(mats, x, y, z) : mats);
};

function tree(g, p, x, y, z, leaves = p.leaf, size = 2) {
  fill(g, p.log, x, x, y, y, z, z + 3);
  for (let a = -size - 1; a <= size + 1; a++)
    for (let b = -size - 1; b <= size + 1; b++)
      for (let c = -2; c <= size + 1; c++) if (a * a + b * b + c * c * 1.3 < size * size + 1.5 + hash(x + a, y + b, c) * 2) g.put(x + a, y + b, z + 4 + size + c - 1, pick(leaves, x + a, y + b, z + c));
}

function spruce(g, p, x, y, z, h) {
  fill(g, p.log, x, x, y, y, z, z + 2);
  for (let c = 0; c < h; c++) {
    const r = ((h - c) / h) * 3.1 * (c % 3 === 0 ? 1 : c % 3 === 1 ? 0.76 : 0.5);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (Math.hypot(a, b) <= r + 0.15) g.put(x + a, y + b, z + 2 + c, pick(p.spruce, x + a, y + b, z + c));
  }
}

/** Круглая башня с острой крышей и флагом. */
function tower(g, p, cx, cy, r, z, h, roof = p.red) {
  for (let c = 0; c < h; c++)
    for (let a = -r - 1; a <= r + 1; a++)
      for (let b = -r - 1; b <= r + 1; b++) {
        const d = Math.hypot(a, b);
        if (d > r + (c === h - 1 ? 1.35 : 0.35)) continue;
        const slit = c % 6 === 4 && c > 2 && (a === 0 || b === 0) && d > r - 0.7;
        g.put(cx + a, cy + b, z + c, slit ? p.window : pick(p.stone, cx + a, cy + b, z + c));
      }
  const top = Math.round(r * 3.4) + 2;
  for (let c = 0; c < top; c++) {
    const q = (r + 1.6) * (1 - c / top) ** 1.15;
    for (let a = -r - 2; a <= r + 2; a++) for (let b = -r - 2; b <= r + 2; b++) if (Math.hypot(a, b) <= q) g.put(cx + a, cy + b, z + h + c, pick(roof, cx + a, cy + b, z + c));
  }
  fill(g, p.log, cx, cx, cy, cy, z + h + top, z + h + top + 3);
  fill(g, p.orange, cx + 1, cx + 3, cy, cy, z + h + top + 2, z + h + top + 3);
}

/** Фахверковый дом с двускатной крышей. along — конёк идёт вдоль x. */
function house(g, p, x, y, w, d, z, h, along, roof = p.red) {
  const [x1, y1] = [x + w - 1, y + d - 1];
  for (let c = 0; c < h; c++)
    for (let a = x; a <= x1; a++)
      for (let b = y; b <= y1; b++) {
        const ex = a === x || a === x1;
        const ey = b === y || b === y1;
        if (!ex && !ey) continue;
        const beam = (ex && ey) || c === h - 1;
        const light = !beam && c === 2 && (ex ? (b - y) % 3 === 1 : (a - x) % 3 === 1);
        g.put(a, b, z + c, light ? p.window : beam ? p.log[0] : c === 0 ? pick(p.rock, a, b, c) : pick(p.wall, a, b, c));
      }
  const span = along ? d : w;
  for (let k = -1; k <= Math.floor(span / 2); k++) {
    const row = z + h + k;
    if (along) {
      fill(g, roof, x - 1, x1 + 1, y + k, y + k, row, row);
      fill(g, roof, x - 1, x1 + 1, y1 - k, y1 - k, row, row);
      if (k >= 0 && y + k <= y1 - k) for (const a of [x, x1]) fill(g, p.wall, a, a, y + k + 1, y1 - k - 1, row, row);
    } else {
      fill(g, roof, x + k, x + k, y - 1, y1 + 1, row, row);
      fill(g, roof, x1 - k, x1 - k, y - 1, y1 + 1, row, row);
      if (k >= 0 && x + k <= x1 - k) for (const b of [y, y1]) fill(g, p.wall, x + k + 1, x1 - k - 1, b, b, row, row);
    }
  }
  g.box(x1 - 1, x1 - 1, y + 1, y + 1, z + h, z + h + Math.floor(span / 2) + 2, p.dark[0]);
}

const lampPost = (g, p, x, y, z) => {
  fill(g, p.log, x, x, y, y, z, z + 1);
  g.put(x, y, z + 2, p.lamp);
};

function crownhill() {
  const n = 58;
  const g = new Grid(n, n, 84);
  const p = palette(g, "autumn");
  const c = 26;
  const sea = 7;
  const high = (x, y) => {
    const d = Math.hypot(x - c, y - c) + (smooth(x / 7, y / 7) - 0.5) * 7;
    const steps = [[8.5, 21], [14, 17], [19, 13], [24, 10], [28.5, 8]];
    return steps.find(([r]) => d < r)?.[1] ?? sea - 3;
  };
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const h = high(x, y);
      for (let z = 0; z <= h; z++) g.put(x, y, z, z === h ? pick(h < sea ? p.sand : h === 8 ? p.sand : p.grass, x, y) : z > h - 2 && h > sea ? pick(p.dirt, x, y, z) : pick(z < 3 ? p.dark : p.rock, x, y, z));
      for (let z = h + 1; z <= sea; z++) g.put(x, y, z, p.water);
    }
  const ground = (x, y) => high(x, y) + 1;
  // Дорога от берега к воротам, спиралью вверх.
  for (let t = 0; t <= 1; t += 0.002) {
    const a = 0.75 + t * 2.6;
    const r = 27 - t * 17;
    const [x, y] = [Math.round(c + Math.cos(a) * r), Math.round(c + Math.sin(a) * r)];
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.put(x + dx, y + dy, high(x + dx, y + dy), pick(p.sand, x + dx, y + dy));
  }
  // Крепость.
  fill(g, p.stone, c - 5, c + 5, c - 5, c + 5, 22, 34);
  for (const z of [26, 30]) for (const k of [-3, 0, 3]) {
    fill(g, p.window, c + 5, c + 5, c + k, c + k, z, z + 1);
    fill(g, p.window, c + k, c + k, c + 5, c + 5, z, z + 1);
  }
  fill(g, p.log, c - 1, c + 1, c + 5, c + 5, 22, 24);
  for (let k = 0; k <= 6; k++) fill(g, p.red, c - 6 + k, c + 6 - k, c - 6 + k, c + 6 - k, 35 + k, 35 + k);
  for (const [a, b, h] of [[-6, -6, 25], [6, -6, 19], [-6, 6, 17], [6, 6, 14]]) tower(g, p, c + a, c + b, 2, 21, h);
  // Стена вокруг площади с огнями.
  for (let a = 0; a < Math.PI * 2; a += 0.012) {
    const [x, y] = [Math.round(c + Math.cos(a) * 13), Math.round(c + Math.sin(a) * 13)];
    if (a > 0.95 && a < 1.25) continue;
    fill(g, p.stone, x, x, y, y, 14, 20 + ((x + y) % 2));
  }
  const homes = [[41, 24, 6, 6, 5, false], [24, 41, 7, 5, 5, true], [40, 33, 5, 5, 4, true], [34, 42, 5, 5, 4, false], [9, 38, 6, 5, 5, true], [38, 9, 5, 6, 5, false], [46, 30, 5, 5, 4, false], [30, 48, 5, 4, 4, true]];
  for (const [x, y, w, d, h, along] of homes) {
    const z = Math.max(ground(x, y), ground(x + w - 1, y + d - 1), ground(x, y + d - 1), ground(x + w - 1, y));
    fill(g, p.rock, x, x + w - 1, y, y + d - 1, 6, z - 1);
    house(g, p, x, y, w, d, z, h, along);
  }
  for (const [x, y, s] of [[44, 40, 2], [39, 43, 1], [50, 22, 2], [18, 50, 2], [48, 15, 2], [12, 46, 2], [6, 30, 2], [30, 6, 2], [36, 38, 1], [22, 48, 1]]) if (high(x, y) > sea) tree(g, p, x, y, ground(x, y), p.leaf, s);
  for (const [x, y, h] of [[8, 22, 11], [22, 7, 12], [14, 12, 13], [50, 38, 8], [43, 46, 9]]) if (high(x, y) > sea) spruce(g, p, x, y, ground(x, y), h);
  for (const [x, y] of [[45, 36], [37, 46], [38, 30], [30, 39], [47, 27], [27, 47]]) if (high(x, y) > sea) lampPost(g, p, x, y, ground(x, y));
  // Причал с лодкой.
  fill(g, p.wood, 52, 53, 40, 55, 8, 8);
  lampPost(g, p, 53, 55, 9);
  fill(g, p.log, 47, 50, 53, 55, 8, 8);
  fill(g, p.log, 46, 51, 53, 53, 9, 9);
  fill(g, p.log, 46, 51, 55, 55, 9, 9);
  fill(g, p.log, 49, 49, 54, 54, 9, 15);
  fill(g, p.sail, 46, 48, 54, 54, 11, 14);
  return { grid: g, look: "warm" };
}

function wharf() {
  const n = 58;
  const g = new Grid(n, n, 60);
  const p = palette(g, "lagoon");
  const c = 28.5;
  const near = (x, y) => (x - c + (y - c)) / 1.42;
  const rim = (x, y) => {
    const lip = Math.max(0, Math.min(1, (near(x, y) + 6) / 20));
    return Math.round(27 - lip * 15 + (smooth(x / 5, y / 5) - 0.5) * 7);
  };
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const d = Math.hypot(x - c, y - c) + (smooth(x / 6 + 9, y / 6) - 0.5) * 5;
      if (d > 28) continue;
      const bottom = Math.max(0, Math.round((d / 28) ** 3 * 9 + smooth(x / 3, y / 3) * 3 - 2));
      const top = d < 17 ? 8 : rim(x, y);
      for (let z = bottom; z <= top; z++) g.put(x, y, z, z === top && d >= 17 ? pick(p.grass, x, y) : z > top - 3 && d >= 17 ? pick(p.dirt, x, y, z) : pick(z % 7 < 2 ? p.dark : p.rock, x, y, z));
      if (d < 17) for (let z = 7; z <= 9; z++) g.put(x, y, z, p.water);
    }
  // Помост по кругу и мостки крестом.
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const d = Math.hypot(x - c, y - c);
      const cross = d < 17 && (Math.abs(x - c) < 1.6 || Math.abs(y - c) < 1.6);
      if ((d > 13.5 && d < 17.5) || cross || d < 5) g.put(x, y, 11, pick(p.wood, x, Math.floor(y / 2)));
      if (d > 13.5 && d < 14.3 && (x + y) % 3 === 0) fill(g, p.log, x, x, y, y, 7, 13);
    }
  // Корабль-арена: мачта, паруса, вороньё гнездо.
  fill(g, p.log, 28, 28, 28, 28, 11, 41);
  for (const [z, w, h] of [[16, 8, 9], [28, 6, 7]]) {
    fill(g, p.log, 28 - w, 28 + w, 28, 28, z + h, z + h);
    for (let k = 0; k < h; k++) fill(g, k % 4 < 2 ? p.sail : p.red, 28 - w + 1, 28 + w - 1, 29 + (k > 1 && k < h - 2 ? 1 : 0), 29 + (k > 1 && k < h - 2 ? 1 : 0), z + k, z + k);
  }
  fill(g, p.wood, 26, 30, 26, 30, 37, 37);
  fill(g, p.orange, 29, 33, 28, 28, 39, 41);
  // Домики на скале, вход на арену.
  for (const [x, y, w, d, h, along] of [[8, 20, 6, 6, 5, false], [20, 7, 7, 6, 5, true]]) {
    const z = rim(x + 3, y + 3) + 1;
    fill(g, p.rock, x, x + w - 1, y, y + d - 1, z - 6, z - 1);
    house(g, p, x, y, w, d, z, h, along, p.wood);
  }
  for (const [x, y, h] of [[6, 30, 14], [30, 5, 15], [12, 13, 17], [16, 9, 13], [9, 15, 12], [5, 36, 11], [38, 6, 12], [44, 10, 14], [9, 43, 13], [15, 48, 10], [49, 16, 10], [52, 24, 8], [22, 53, 8], [46, 45, 6]]) spruce(g, p, x, y, rim(x, y) + 1, h);
  for (const [x, y] of [[14, 28], [28, 14], [43, 28], [28, 43], [18, 18], [39, 39], [39, 18], [18, 39]]) lampPost(g, p, x, y, 12);
  for (const [x, y] of [[50, 36], [36, 50], [42, 48]]) lampPost(g, p, x, y, rim(x, y) + 1);
  // Ящики и бочки на помосте.
  for (const [x, y, h] of [[41, 23, 2], [42, 24, 1], [24, 41, 2], [23, 42, 1], [40, 34, 1]]) fill(g, p.wood, x, x, y, y, 12, 11 + h);
  g.put(41, 23, 14, p.gold);
  // Водопады: внутрь арены и наружу, с пеной внизу.
  for (const [x, y] of [[15, 17], [20, 13], [12, 24]]) {
    const top = rim(x, y);
    g.box(x, x + 2, y, y + 1, 9, top, p.water);
    fill(g, p.sail, x, x + 2, y + 2, y + 2, 10, 10);
  }
  for (const [x, y, dx, dy] of [[55, 30, 1, 0], [30, 55, 0, 1], [47, 47, 1, 1]]) {
    for (let q = -1; q <= 1; q++) {
      const [a, b] = [x + (dy && !dx ? q : dx && dy ? q : 0), y + (dx && !dy ? q : dx && dy ? -q : 0)];
      for (let w = 0; w < 8; w++) {
        const [cx, cy] = [a - dx * w, b - dy * w];
        const h = rim(cx, cy);
        if (g.get(cx, cy, h)) g.put(cx, cy, h, p.water);
      }
      for (let z = 1; z <= 12; z++) if (!g.get(a, b, z) || z > 6) g.put(a, b, z, p.water);
    }
  }
  return { grid: g, look: "sea" };
}

/** Стройка: твоя карта, которой ещё нет. Кран, чертёж на земле, леса. */
function plot() {
  const n = 46;
  const g = new Grid(n, n, 62);
  const p = palette(g, "amethyst");
  const line = g.mat("#e9a8ff", { glow: 1.8 });
  const blue = [g.mat("#5a2bb0"), g.mat("#50259f")];
  for (let x = 0; x < n; x++)
    for (let y = 0; y < n; y++) {
      const edge = Math.max(Math.abs(x - 22.5), Math.abs(y - 22.5));
      if (edge > 22 + hash(x, y) * 1.2) continue;
      for (let z = 0; z < 6; z++) g.put(x, y, z, z < 3 ? pick(p.dark, x, y, z) : pick(p.dirt, x, y, z));
      g.put(x, y, 6, edge < 15 ? ((x - 8) % 5 === 0 || (y - 8) % 5 === 0 ? line : pick(blue, x, y)) : pick(p.grass, x, y));
    }
  // Начатая башня: этажи обрываются, как недостроенные.
  for (let z = 7; z < 34; z++)
    for (let x = 14; x <= 27; x++)
      for (let y = 14; y <= 27; y++) {
        const wall = x === 14 || x === 27 || y === 14 || y === 27;
        const floor = z % 9 === 7;
        if (!wall && !floor) continue;
        if (z > 33 - (x + y - 28) * 0.8 + hash(x, y) * 4) continue;
        const beam = z % 9 === 7 || ((x === 14 || x === 27) && (y === 14 || y === 27));
        const open = wall && !beam && z % 9 > 1 && z % 9 < 6 && ((x + y) % 5 === 1 || (x + y) % 5 === 2);
        if (!open) g.put(x, y, z, beam ? pick(p.red, x, y, z) : pick(p.stone, x, y, z));
        else if (hash(x, y, Math.floor(z / 9)) > 0.45) g.put(x, y, z, p.window);
      }
  // Леса с ближней стороны.
  for (let z = 7; z < 27; z++) for (const [x, y] of [[30, 14], [30, 20], [30, 27], [14, 30], [20, 30], [27, 30]]) g.put(x, y, z, p.wood[0]);
  for (const z of [13, 20, 26]) {
    fill(g, p.wood, 28, 30, 14, 27, z, z);
    fill(g, p.wood, 14, 27, 28, 30, z, z);
  }
  // Башенный кран несёт следующий блок.
  for (let z = 7; z < 52; z++) for (const [x, y] of [[7, 7], [9, 7], [7, 9], [9, 9]]) g.put(x, y, z, p.gold);
  for (let z = 9; z < 52; z += 4) fill(g, p.gold, 7, 9, 7, 9, z, z);
  for (let k = -5; k < 31; k++) {
    const at = 8 + k;
    g.box(at, at, 8, 8, 52, 52, p.gold);
    if (k % 2 === 0) g.box(at, at, 8, 8, 53, 53, p.gold);
    g.box(at, at, 8, 8, 54, 54, p.gold);
  }
  fill(g, p.dark, 3, 6, 7, 9, 49, 52);
  fill(g, p.gold, 8, 8, 8, 8, 52, 58);
  fill(g, p.dark, 34, 34, 8, 8, 42, 51);
  fill(g, p.crystal, 32, 36, 6, 10, 37, 41);
  // Склад блоков и вагончик.
  for (const [x, y, s, m] of [[37, 15, 3, p.red], [13, 38, 3, p.stone], [18, 40, 2, p.pink]]) fill(g, m, x, x + s, y, y + s, 7, 7 + s - 1);
  house(g, p, 32, 26, 0 + 6, 5, 7, 4, true, p.red);
  // Друзы аметиста: наклонные светящиеся кристаллы.
  for (const [x, y, h, lx, ly] of [[38, 36, 13, 0.18, 0.05], [35, 39, 8, -0.15, 0.2], [41, 38, 7, 0.3, 0.1], [38, 41, 5, 0, 0.35], [39, 22, 9, 0.2, -0.1], [42, 24, 5, 0.3, 0.1], [8, 40, 7, -0.1, 0.25], [11, 42, 4, 0.2, 0.2]])
    for (let z = 0; z < h; z++) {
      const w = z < h - 3 ? 1 : 0;
      const [a, b] = [Math.round(x + lx * z), Math.round(y + ly * z)];
      fill(g, p.crystal, a, a + w, b, b + w, 7 + z, 7 + z);
    }
  for (const [x, y] of [[42, 42], [42, 4], [4, 42], [31, 40], [40, 27]]) lampPost(g, p, x, y, 7);
  tree(g, p, 41, 9, 7, p.pink, 2);
  tree(g, p, 6, 36, 7, p.pink, 2);
  return { grid: g, look: "dream" };
}

export const SCENES = { crownhill, wharf, plot };
