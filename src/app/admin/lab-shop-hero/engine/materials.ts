import { random } from "./math";

// Материалы сцены: плитки 16×16, нарисованные кодом.
//
// ⚠️ Все свои. Текстуры из игры принадлежат Mojang, класть их на сайт нельзя.

type RGB = [number, number, number];
type Paint = (x: number, y: number, r: () => number) => RGB;

const hex = (h: string): RGB => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
const shade = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** Ровный цвет с лёгким зерном. */
const grain = (color: string, amount = 0.08): Paint => (_x, _y, r) => shade(hex(color), 1 - amount + r() * amount * 2);
/** Пятна из нескольких оттенков, как трава или листва. */
const speckle = (...colors: string[]): Paint => (_x, _y, r) => shade(hex(colors[Math.floor(r() * colors.length)]), 0.96 + r() * 0.08);

/** Доски: четыре ряда, у каждого свой тон, шов и гвозди. */
const planks = (color: string): Paint => {
  const tone = [1.02, 0.93, 1.06, 0.97];
  const seam = [5, 12, 2, 9];
  return (x, y, r) => {
    const row = y >> 2;
    let k = tone[row] * (0.95 + r() * 0.09);
    if ((x * 7 + row * 5) % 11 < 3) k *= 0.95;
    if (y % 4 === 3) k *= 0.68;
    if (x === seam[row]) k *= 0.72;
    if (y % 4 === 1 && (x === (seam[row] + 2) % 16 || x === (seam[row] + 14) % 16)) k *= 0.8;
    return shade(hex(color), k);
  };
};
/** Кора: вертикальные полосы. */
const bark = (color: string): Paint => (x, y, r) =>
  shade(hex(color), [1, 0.8, 1.12, 0.92, 0.74, 1.05, 0.96, 0.82][(x + (y % 9 === 4 ? 1 : 0)) % 8] * (0.93 + r() * 0.12));
/** Металл: блик сверху-слева, тёмный край, редкие царапины. */
const metal = (color: string): Paint => (x, y, r) => {
  let k = 1.08 - (x + y) * 0.009 + (r() - 0.5) * 0.07;
  if ((x + y * 3) % 13 === 0) k *= 1.09;
  return shade(hex(color), k);
};
const cobble = (color: string): Paint => (x, y, r) => {
  const row = y >> 2;
  const line = y % 4 === 3 || (x + row * 3) % 6 === 5;
  return shade(hex(color), (line ? 0.66 : 1) * (0.9 + ((x * 3 + row * 7) % 5) * 0.03 + r() * 0.08));
};

/** Рисунок по клеткам: буква → цвет, точка → подложка. */
const art = (rows: string[], colors: Record<string, string>, base: Paint): Paint => (x, y, r) => {
  const c = colors[rows[y]?.[x]];
  return c ? shade(hex(c), 0.95 + r() * 0.1) : base(x, y, r);
};

const OAK = "b98a52";
const DARK = "5a3a24";
const WOOD = { d: "6b4526", f: "8a5a31", l: "d6aa6c", i: "d9dde2", g: "8c939c", h: "4c2f1b", o: "f08a3c" };

const TILES = {
  grass: speckle("6a9f4c", "76ab55", "61954a", "7fb35c", "6fa550"),
  grassSide: (x, y, r) => (y < 3 + ((x * 5) % 3) ? speckle("6a9f4c", "76ab55", "7fb35c")(x, y, r) : speckle("8a5f3d", "7d5536", "966a46", "84593a")(x, y, r)),
  dirt: speckle("8a5f3d", "7d5536", "966a46", "84593a", "a0744e"),
  path: speckle("d3b27c", "c8a66f", "dcbd89", "bf9c66"),
  stone: speckle("8b8f96", "81858c", "959aa1", "7b7f86"),
  cobble: cobble("9a9da3"),
  planks: planks(OAK),
  lightPlanks: planks("dcb67c"),
  darkPlanks: planks(DARK),
  redPlanks: planks("8b4a2f"),
  // Столешница: длинные волокна без швов, швы дают сами доски.
  tableWood: (x, y, r) => shade(hex("7a4a2c"), [1, 0.93, 1.05, 0.97, 0.88, 1.02, 0.95, 1.07][(y + (x > 9 ? 1 : 0)) % 8] * (0.95 + r() * 0.08)),
  tableWoodDark: (x, y, r) => shade(hex("6d4026"), [0.96, 1.04, 0.9, 1, 1.06, 0.93, 0.99, 0.88][(y + (x > 5 ? 1 : 0)) % 8] * (0.95 + r() * 0.08)),
  bark: bark("5d4029"),
  darkBark: bark("44291a"),
  rings: (x, y, r) => shade(hex("b98a52"), (Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)) | 0) % 2 ? 0.8 : 1.02 + r() * 0.05),
  woolOrange: (x, y, r) => shade(hex("f87420"), ((x + y) % 4 === 0 ? 0.94 : 1.02) + r() * 0.06),
  woolWhite: (x, y, r) => shade(hex("f7efe2"), ((x + y) % 4 === 0 ? 0.94 : 1) + r() * 0.04),
  woolBlue: (x, y, r) => shade(hex("3f7fe8"), ((x + y) % 4 === 0 ? 0.92 : 1) + r() * 0.06),
  copper: metal("e07a40"),
  copperHi: metal("ffa468"),
  copperDark: metal("98472a"),
  gold: metal("f5c04a"),
  iron: metal("4a4d57"),
  steel: metal("c4cad2"),
  paper: (x, y, r) => shade(hex("f1e2bd"), 0.95 + r() * 0.07 - ((x * 5 + y * 3) % 17 === 0 ? 0.07 : 0)),
  paperEdge: grain("cdb07a", 0.07),
  dial: (x, y, r) => shade(hex("fff3d6"), 0.98 + r() * 0.03 - ((x + y) % 7 === 0 ? 0.03 : 0)),
  ink: grain("3a2a23", 0.05),
  leaves: speckle("4f9140", "5da04a", "437f38", "6bb055", "3b7133"),
  leavesLight: speckle("86b94a", "93c656", "78aa41", "a3d163"),
  pine: speckle("356b4a", "2d5d40", "3f7a55", "285339"),
  blossom: speckle("ffb27a", "ff9c55", "ffc797", "f98a3f"),
  flame: (x, y, r) => shade(hex(y < 5 ? "ffe9a8" : y < 11 ? "ffcf6b" : "ffb347"), 0.98 + r() * 0.05),
  red: grain("e5442f"),
  white: grain("f6f4ef", 0.03),
  cloud: grain("ffffff", 0.01),
  black: grain("201c26", 0.05),
  board: grain("2c3a36", 0.05),
  lime: grain("a6e635", 0.03),
  leather: (x, y, r) => shade(hex("7c4128"), 0.92 + r() * 0.13 + ((x * 3 + y * 5) % 13 === 0 ? 0.07 : 0)),
  green: grain("2f6b50", 0.06),
  blue: grain("3d6fd6", 0.06),
  purple: grain("7a4fb0", 0.06),
  fur: speckle("f67c2c", "fa8434", "f27424", "f8802f"),
  furDark: grain("6b3524", 0.05),
  furCream: grain("fff0d6", 0.025),
  pink: grain("ff9d94", 0.03),
  eye: grain("2a1b22", 0.02),
  craftTop: art(
    [
      "dddddddddddddddd", "dffffffffffffffd", "dfllhlllhlllhlfd", "dfllhlllhlllhlfd",
      "dfhhhhhhhhhhhhfd", "dfllhlllhlllhlfd", "dfllhlllhlllhlfd", "dfllhlllhlllhlfd",
      "dfhhhhhhhhhhhhfd", "dfllhlllhlllhlfd", "dfllhlllhlllhlfd", "dfllhlllhlllhlfd",
      "dfhhhhhhhhhhhhfd", "dfllhlllhlllhlfd", "dffffffffffffffd", "dddddddddddddddd",
    ], WOOD, planks(OAK)),
  craftFront: art(
    [
      "ffffffffffffffff", "dddddddddddddddd", "dd............dd", "dd.gggg....h..dd",
      "dd.giig...hh..dd", "dd.gggg..iiii.dd", "dd..hh...iiii.dd", "dd..hh....hh..dd",
      "dd..hh....hh..dd", "dd..hh....hh..dd", "dd..hh....hh..dd", "dd..hh....oo..dd",
      "dd............dd", "dddddddddddddddd", "ffffffffffffffff", "dddddddddddddddd",
    ], WOOD, planks(OAK)),
  craftSide: art(
    [
      "ffffffffffffffff", "dddddddddddddddd", "dd............dd", "dd.hhh........dd",
      "dd.hohiiiiiii.dd", "dd.hhhigigigi.dd", "dd............dd", "dd........gg..dd",
      "dd.......gg...dd", "dd......gg....dd", "dd.....oo.....dd", "dd....oo......dd",
      "dd............dd", "dddddddddddddddd", "ffffffffffffffff", "dddddddddddddddd",
    ], WOOD, planks(OAK)),
  barrel: (x, y, r) => (y < 2 || y > 13 || y === 7 ? metal("5a5e69")(x, y, r) : shade(hex("9a6a3c"), (x % 4 === 3 ? 0.7 : 1) * (0.92 + r() * 0.12))),
} satisfies Record<string, Paint>;

export type Material = keyof typeof TILES;
const NAMES = Object.keys(TILES) as Material[];
const INDEX = new Map(NAMES.map((n, i) => [n, i]));
export const layerOf = (m: Material) => INDEX.get(m)!;

/** Все плитки подряд — содержимое текстурного массива. */
export function paintMaterials() {
  const data = new Uint8Array(NAMES.length * 16 * 16 * 4);
  let o = 0;
  NAMES.forEach((name, i) => {
    const r = random(i * 97 + 11);
    const paint: Paint = TILES[name];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const c = paint(x, y, r);
        for (let k = 0; k < 3; k++) data[o++] = Math.max(0, Math.min(255, c[k]));
        data[o++] = 255;
      }
  });
  return { data, count: NAMES.length };
}
