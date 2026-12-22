import { chain, lerp, mix3, move, normalize, random, rotY, scale, type Mat, type Vec3 } from "../engine/math";
import { Model } from "../engine/model";
import type { Material } from "../engine/materials";
import type { Draw, Frame, Glow, Renderer } from "../engine/renderer";
import type { Pose, Mood } from "../engine/fox";

// Общее для трёх сцен: что сцена получает и отдаёт, свет дня и вечера,
// предметы, которые встречаются не в одной.

export type FoxDraw = (p: Pose, mood: Mood, at: Vec3, size?: number, tilt?: number) => Draw[];
export type Kit = {
  r: Renderer;
  /** null — фото не загрузилось. */
  photos: (WebGLTexture | null)[];
  fox: FoxDraw;
};

export type Input = {
  time: number;
  dt: number;
  aspect: number;
  /** Панель с текстом слева от сцены (иначе — под ней). */
  wide: boolean;
  /** 0 — день, 1 — вечер. */
  night: number;
  selected: number;
  /** Карта под курсором или -1. */
  hover: number;
  /** Курсор в долях холста. */
  mouse: { x: number; y: number } | null;
  /** Плавный курсор -1..1, для лёгкого поворота камеры. */
  drift: [number, number];
  foxDraws: (at: (x: number, y: number) => Vec3, size?: number, tilt?: number) => Draw[];
};
export type Scene = {
  frame: (i: Input) => Frame;
  /** Четыре угла карты n в сцене — по ним кладётся настоящая кнопка. */
  corners: (n: number) => Vec3[];
  /** Где лиса: точка сцены по её x и высоте. */
  foxAt: (x: number, y: number) => Vec3;
  foxSize: number;
  range: (aspect: number, wide: boolean) => [number, number];
  /** Куда ей встать, чтобы показать на карту n. */
  standBy: (n: number) => { x: number; side: 1 | -1 };
  /** Плоскость пола под курсором → x лисы. */
  floor: { axis: 1 | 2; value: number };
};

const lin = (h: string): Vec3 => [0, 2, 4].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as Vec3;

/** Свет. Тёплый день и синий вечер, между ними — плавно. */
export function light(night: number, sunFrom: Vec3, moonFrom: Vec3) {
  return {
    sun: { from: normalize(mix3(sunFrom, moonFrom, night)), color: mix3([1.7, 1.42, 1.05], [0.2, 0.27, 0.52], night) },
    sky: mix3([0.5, 0.61, 0.8], [0.11, 0.14, 0.32], night),
    ground: mix3([0.4, 0.34, 0.3], [0.09, 0.07, 0.13], night),
    glow: lerp(0.35, 2.1, night),
  };
}
export const HORIZON = { day: lin("cfe8fb"), night: lin("3a2f5c") };
export const LAMP: Vec3 = [1, 0.55, 0.2];

/** Огонёк дрожит, но не мигает. */
export const flicker = (t: number, seed: number) => 0.93 + Math.sin(t * 7.3 + seed) * 0.03 + Math.sin(t * 12.7 + seed * 3) * 0.04;

const LETTERS: Record<string, string[]> = {
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#", "#...#", "#...#"],
  A: [".###.", "#...#", "#####", "#...#", "#...#", "#...#", "#...#"],
  P: ["####.", "#...#", "####.", "#....", "#....", "#....", "#...."],
  S: [".####", "#....", ".###.", "....#", "....#", "#...#", ".###."],
  F: ["#####", "#....", "###..", "#....", "#....", "#....", "#...."],
  R: ["####.", "#...#", "####.", "#...#", "#...#", "#...#", "#...#"],
  E: ["#####", "#....", "###..", "#....", "#....", "#....", "#####"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#", "#...#"],
  W: ["#...#", "#...#", "#...#", "#...#", "#.#.#", "##.##", "#...#"],
  O: [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
  "?": [".###.", "#...#", "....#", "..##.", "..#..", ".....", "..#.."],
};
/** Слово → клетки, между буквами пустой столбец. */
export const word = (text: string) => Array.from({ length: 7 }, (_, j) => [...text].map((c) => LETTERS[c][j]).join("."));

/** Медный компас: корпус лежит на земле, север — к -z. Стрелка отдельно. */
export function compass(r: Renderer, R: number, step: number) {
  const k = R / 16;
  const body = new Model()
    .disc(0, 0, 0, R, 2.2 * k, "copperDark", { step })
    .disc(0, 2.2 * k, 0, R, 2.4 * k, "copper", { hole: R - 2.6 * k, step })
    .disc(0, 4.6 * k, 0, R - 0.7 * k, 0.7 * k, "copperHi", { hole: R - 2.1 * k, step })
    .disc(0, 2.2 * k, 0, R - 2.6 * k, 0.5 * k, "dial", { step });
  const face = 2.7 * k;
  // Кольцо наверху корпуса, за которое компас носят.
  body.box(-1.6 * k, 0.8 * k, -R - 1.6 * k, 3.2 * k, 2.6 * k, 2 * k, "copper")
    .box(-3 * k, 1.2 * k, -R - 5.4 * k, 1.3 * k, 1.6 * k, 4.4 * k, "copperHi").box(1.7 * k, 1.2 * k, -R - 5.4 * k, 1.3 * k, 1.6 * k, 4.4 * k, "copperHi")
    .box(-1.8 * k, 1.2 * k, -R - 6 * k, 3.6 * k, 1.6 * k, 1.3 * k, "copperHi");
  // Заклёпки и деления.
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2, big = i % 8 === 0, mid = i % 4 === 0;
    if (i % 4 === 2) body.post(Math.sin(a) * (R - 1.4 * k), 5.2 * k, Math.cos(a) * (R - 1.4 * k), 1 * k, 0.4 * k, 1 * k, "gold");
    if (big) continue;
    const s = (mid ? 1 : 0.55) * k, at = R - 4.2 * k;
    body.post(Math.sin(a) * at, face, Math.cos(a) * at, s, 0.18 * k, s, mid ? "copperDark" : "ink");
  }
  // Роза ветров: четыре луча и ромб в середине.
  for (let i = 0; i < 7; i++) {
    const w = (7 - i) * 0.42 * k, at = (1 + i * 0.92) * k;
    for (const s of [-1, 1]) {
      body.post(0, face, s * at, w, 0.14 * k, 0.94 * k, i % 2 ? "copper" : "copperHi");
      body.post(s * at, face, 0, 0.94 * k, 0.14 * k, w, i % 2 ? "copper" : "copperHi");
    }
  }
  const cell = 0.68 * k;
  for (const [c, x, z] of [["N", 0, -1], ["S", 0, 1], ["E", 1, 0], ["W", -1, 0]] as const) {
    const at = R - 6.4 * k;
    body.text(word(c), x * at - 2.5 * cell, face, z * at - 3.5 * cell, cell, 0.22 * k, c === "N" ? "red" : "ink", "xz");
  }
  const needle = new Model();
  const long = 9;
  for (let i = 0; i < long; i++) {
    const w = (i < 1 ? 1.4 : ((long - i) / long) * 2.6) * k;
    needle.post(0, 0, -(i + 0.5) * k, w, 0.7 * k, k, "red");
    needle.post(0, 0, (i + 0.5) * k, w, 0.7 * k, k, "white");
  }
  needle.post(0, -0.4 * k, 0, 2.2 * k, 1.5 * k, 2.2 * k, "gold").post(0, 1.1 * k, 0, 1.1 * k, 0.5 * k, 1.1 * k, "copperHi");
  const meshes = { body: r.mesh(body.build()), needle: r.mesh(needle.build()) };
  let turn = 0, speed = 0;
  return {
    /** aim — куда смотреть, 0 — на север, плюс — к востоку. */
    draw(at: Mat, aim: number, dt: number): Draw[] {
      // Тяжёлая стрелка: идёт коротким путём, проскакивает и качается.
      let gap = (aim - turn) % (Math.PI * 2);
      if (gap > Math.PI) gap -= Math.PI * 2;
      if (gap < -Math.PI) gap += Math.PI * 2;
      const n = Math.max(1, Math.ceil(dt / 0.01));
      for (let i = 0; i < n; i++) {
        speed += (gap * 26 - speed * 3.6) * (dt / n);
        turn += speed * (dt / n);
        gap -= speed * (dt / n);
      }
      return [{ mesh: meshes.body, at }, { mesh: meshes.needle, at: chain(at, move(0, 3.5 * k, 0), rotY(-turn)) }];
    },
  };
}

/** Фонарь стоит на y=0; chainUp — цепь вверх, если висит. */
export function lantern(m: Model, x: number, y: number, z: number, chainUp = 0, k = 1) {
  m.post(x, y, z, 7 * k, 1.2 * k, 7 * k, "iron")
    .post(x, y + 1.2 * k, z, 4.6 * k, 6 * k, 4.6 * k, "flame", { glow: 1, fit: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.post(x + sx * 2.7 * k, y + 1.2 * k, z + sz * 2.7 * k, 0.8 * k, 6 * k, 0.8 * k, "iron");
  m.post(x, y + 7.2 * k, z, 7 * k, 1 * k, 7 * k, "iron").post(x, y + 8.2 * k, z, 4.4 * k, 1.2 * k, 4.4 * k, "iron").post(x, y + 9.4 * k, z, 1.6 * k, 1.6 * k, 1.6 * k, "iron");
  for (let i = 0; i < chainUp; i += 2) m.post(x, y + 11 * k + i, z, i % 4 ? 0.7 : 1.6, 2, i % 4 ? 1.6 : 0.7, "iron");
}
export const lanternGlow = (at: Vec3, power: number, size = 26): Glow[] => [
  { at, size, color: [1, 0.5, 0.16], power: power * 0.42 },
  { at, size: size * 0.36, color: [1, 0.78, 0.4], power: power * 0.5 },
];

/** Свеча на медной тарелке: сверху видно огонь, а не крышку фонаря. */
export function candle(m: Model, x: number, y: number, z: number, k = 1) {
  m.disc(x, y, z, 7 * k, 1 * k, "copper", { step: k }).disc(x, y + k, z, 7 * k, 0.8 * k, "copperHi", { hole: 5.6 * k, step: k });
  m.post(x, y + k, z, 5 * k, 7 * k, 5 * k, "white").post(x, y + k, z, 6.4 * k, 1.4 * k, 6.4 * k, "white").box(x + 1.4 * k, y + 5 * k, z + 1.4 * k, 1.6 * k, 2 * k, 1.6 * k, "white");
  m.post(x, y + 8 * k, z, 0.6 * k, 1 * k, 0.6 * k, "ink").post(x, y + 9 * k, z, 1.9 * k, 3 * k, 1.9 * k, "flame", { glow: 1.3, fit: true }).post(x, y + 12 * k, z, 0.9 * k, 1.3 * k, 0.9 * k, "flame", { glow: 1.3, fit: true });
}

/** Свиток: труба из бумаги с лентой. Лежит вдоль x. */
export function scroll(m: Model, x: number, y: number, z: number, w: number, ribbon: Material) {
  m.box(x, y, z + 0.6, w, 3.8, 2.6, "paper").box(x, y + 0.6, z, w, 2.6, 3.8, "paper")
    .box(x + w * 0.44, y - 0.05, z - 0.1, w * 0.12, 4, 4, ribbon)
    .box(x - 0.15, y + 1.2, z + 1.2, w + 0.3, 1.4, 1.4, "paperEdge");
}
export function books(m: Model, x: number, y: number, z: number, list: Material[]) {
  list.forEach((c, i) => {
    const dx = ((i * 5) % 3) - 1, w = 12 - (i % 2);
    m.box(x + dx, y + i * 2.8, z, w, 0.5, 8.6, c).box(x + dx, y + i * 2.8 + 2.3, z, w, 0.5, 8.6, c)
      .box(x + dx, y + i * 2.8 + 0.5, z, w, 1.8, 0.6, c).box(x + dx + 0.4, y + i * 2.8 + 0.5, z + 0.6, w - 0.8, 1.8, 7.4, "paper")
      .box(x + dx + w * 0.72, y + i * 2.8 - 0.02, z - 0.1, 0.8, 2.86, 8.8, "gold");
  });
}
export function flower(m: Model, x: number, y: number, z: number, petal: Material, h = 6) {
  m.post(x, y, z, 0.9, h, 0.9, "leaves").post(x + 1.1, y + h * 0.35, z, 1.6, 0.8, 0.9, "leavesLight").post(x - 1, y + h * 0.55, z, 1.4, 0.8, 0.9, "leavesLight");
  m.post(x, y + h, z, 3.6, 1.5, 1.3, petal).post(x, y + h, z, 1.3, 1.5, 3.6, petal).post(x, y + h + 0.3, z, 1.5, 1.7, 1.5, "gold");
}
export function tuft(m: Model, x: number, y: number, z: number, rnd: () => number) {
  for (let i = 0; i < 4; i++) m.post(x + (rnd() - 0.5) * 6, y, z + (rnd() - 0.5) * 6, 0.9, 1.6 + rnd() * 3.4, 0.9, rnd() < 0.5 ? "leaves" : "leavesLight");
}

/** Пустая рамка для третьей карты, пока карт меньше трёх. */
export function emptyMap(m: Model, w: number, h: number) {
  m.box(-w / 2, -h / 2, 0, w, h, 0.4, "paper");
  const cell = h / 14;
  m.text(word("?"), -2.5 * cell, -3.5 * cell, 0.4, cell, 0.5, "leather");
  for (const s of [-1, 1]) m.box(-w * 0.4, s * h * 0.36 - 0.3, 0.4, w * 0.8, 0.5, 0.15, "paperEdge");
}

/** Светлячки: видны только вечером. */
export function fireflies(count: number, box: [Vec3, Vec3], seed: number) {
  const rnd = random(seed);
  const [a, b] = box;
  const list = Array.from({ length: count }, () => ({
    at: [lerp(a[0], b[0], rnd()), lerp(a[1], b[1], rnd()), lerp(a[2], b[2], rnd())] as Vec3, s: rnd() * 9, v: 0.4 + rnd() * 0.6,
  }));
  return (t: number, night: number): Glow[] =>
    list.map(({ at, s, v }) => ({
      at: [at[0] + Math.sin(t * v + s) * 12, at[1] + Math.sin(t * v * 1.7 + s * 2) * 6, at[2] + Math.cos(t * v * 0.8 + s) * 8],
      size: 2.6, color: [0.85, 1, 0.35], power: night * Math.max(0, Math.sin(t * v * 2.4 + s * 5)) * 0.9,
    }));
}

/** Сердечки над лисой, когда её погладили. */
export function hearts(r: Renderer) {
  const m = new Model();
  [".#.#.", "#####", "#####", ".###.", "..#.."].forEach((row, j) => {
    [...row].forEach((c, i) => c === "#" && m.box(i - 2.5, 2 - j, -0.5, 1, 1, 1, "red", { glow: 0.5 }));
  });
  const mesh = r.mesh(m.build());
  return (at: Vec3, left: number, facing: Mat): Draw[] =>
    left <= 0 ? [] : [0, 0.3, 0.6].flatMap((lag, i) => {
      const t = 1.6 - left - lag;
      if (t < 0 || t > 1) return [];
      const s = Math.min(1, t * 5) * (t > 0.7 ? (1 - t) / 0.3 : 1);
      const m4 = chain(move(at[0] + (i - 1) * 9 + Math.sin(t * 6 + i) * 1.5, at[1] + t * 15, at[2]), facing, scale(s));
      return [{ mesh, at: m4, ghost: true }];
    });
}
