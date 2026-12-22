import { chain, lerp, mix3, move, random, rotX, rotY, rotZ, scale, type Vec3 } from "../engine/math";
import { Model, photoPlane } from "../engine/model";
import type { Material } from "../engine/materials";
import type { Draw } from "../engine/renderer";
import {
  HORIZON, LAMP, books, compass, emptyMap, fireflies, flicker, flower, lantern, lanternGlow, light, scroll, tuft, word, type Kit, type Scene,
} from "./shared";

// Сцена 1. Рынок: лавка с картами на стене, рядом верстак с медным компасом.
// Земля на y=0, лавка по центру, зритель со стороны +z.

const PHOTO: [number, number] = [35, 19.7];
const SPOTS = [-38, 0, 38];
const PHOTO_Y = 34.5;
const LANE = 46;

function ground() {
  const m = new Model();
  const rnd = random(21);
  for (let gz = -11; gz <= 4; gz++)
    for (let gx = -30; gx < 30; gx++) {
      const x = gx * 16, z = gz * 16;
      // Дорожка идёт вдоль прилавка, края неровные.
      const road = gz >= 2 && gz + (rnd() < 0.24 ? 1 : 0) <= 3;
      const yard = Math.abs(gx + 0.5) < 5 && gz >= -2 && gz < 2;
      const hill = gz < -4 ? Math.max(0, Math.round(Math.sin(gx * 0.42) * 1.1 + (-gz - 4) * 0.34 + rnd() * 0.7)) : 0;
      const top = road ? -1 : hill * 8;
      const skin: Material = road ? "path" : yard ? (rnd() < 0.7 ? "cobble" : "stone") : "grass";
      m.box(x, top - 16, z, 16, 16, 16, { all: skin === "grass" ? "grassSide" : skin === "path" ? "dirt" : skin, top: skin }, {
        only: ["top", "front", "left", "right"], fit: true,
      });
      if (gz === 4) for (let d = 0; d < 3; d++) m.box(x, top - 32 - d * 16, z, 16, 16, 16, d > 0 || rnd() < 0.3 ? "stone" : "dirt", { only: ["front"] });
      if (skin === "grass" && gz > -4 && rnd() < 0.4) tuft(m, x + 8, top, z + 8, rnd);
      if (skin === "grass" && gz > -4 && rnd() < 0.2) flower(m, x + 3 + rnd() * 10, top, z + 3 + rnd() * 10, (["woolOrange", "white", "blossom", "blue"] as const)[Math.floor(rnd() * 4)], 4 + rnd() * 3);
    }
  return m;
}

function tree(m: Model, x: number, y: number, z: number, h: number, kind: "round" | "pine" | "blossom", rnd: () => number) {
  const leaf: Material = kind === "pine" ? "pine" : kind === "blossom" ? "blossom" : "leaves";
  m.post(x, y, z, 8, h, 8, "bark").post(x, y, z, 12, 3, 12, "bark");
  if (kind === "pine") {
    for (let i = 0; i < 6; i++) {
      const w = 44 - i * 7;
      m.post(x, y + h * 0.3 + i * 11, z, w, 7, w, leaf).post(x, y + h * 0.3 + i * 11 + 7, z, w * 0.55, 4, w * 0.55, leaf);
    }
    return;
  }
  m.post(x, y + h - 8, z, 46, 14, 40, leaf).post(x, y + h - 4, z, 38, 14, 48, leaf).post(x + 2, y + h + 8, z, 32, 12, 32, leaf).post(x, y + h + 18, z, 18, 7, 20, leaf);
  // Выступающие пучки ломают ровный силуэт.
  for (let i = 0; i < 16; i++) {
    const a = rnd() * 6.3, d = 19 + rnd() * 6;
    m.post(x + Math.cos(a) * d, y + h - 8 + rnd() * 18, z + Math.sin(a) * d, 8, 8, 8, rnd() < 0.3 && kind === "round" ? "leavesLight" : leaf);
  }
}

function stall() {
  const m = new Model();
  const rnd = random(8);
  // Настил
  m.box(-66, 0, -20, 132, 2.5, 52, "planks").box(-67, 0, 31, 134, 1.6, 3, "darkPlanks");
  // Столбы с подпорками
  for (const s of [-1, 1]) {
    for (const [z, h] of [[-17, 77], [28, 68]] as const) {
      m.post(s * 61, 2.5, z, 6, h - 2.5, 6, "darkBark").post(s * 61, 2.5, z, 8.4, 4, 8.4, "copperDark").post(s * 61, 6.5, z, 7.4, 1, 7.4, "copperHi");
      m.post(s * 61, h - 6, z, 8, 3, 8, "darkPlanks");
    }
    for (let i = 0; i < 5; i++) m.post(s * (57 - i * 2.4), 52 + i * 2.6, 28, 3, 3.4, 3, "darkBark");
    // Боковая решётка
    m.box(s * 61 - 1.4, 14, -14, 2.8, 2.6, 40, "darkPlanks").box(s * 61 - 1.4, 30, -14, 2.8, 2.6, 40, "darkPlanks");
    for (let z = -8; z < 26; z += 8) m.box(s * 61 - 0.9, 2.5, z, 1.8, 28, 2, "planks");
  }
  // Задняя стена: доски, стойки, карниз
  m.box(-58, 2.5, -19, 116, 66, 3, "redPlanks");
  for (const x of [-57, -19, 19, 57]) m.box(x - 1.5, 2.5, -16, 3, 56, 1.6, "darkPlanks");
  m.box(-58, 2.5, -16, 116, 4, 1.8, "darkPlanks").box(-58, 46.5, -16, 116, 3, 2.2, "darkPlanks").box(-58, 18.4, -16, 116, 2, 4.2, "lightPlanks");
  // Медные светильники над картами
  for (const x of SPOTS) {
    m.box(x - 7, 45, -13.5, 14, 1.6, 3, "copper").box(x - 6, 44.4, -13, 12, 0.6, 2, "flame", { glow: 1 }).box(x - 0.8, 46, -15, 1.6, 1.6, 3, "copperDark");
  }
  // Прилавок
  m.box(-54, 2.5, 13, 108, 12, 10, "planks");
  for (let i = 0; i < 6; i++) {
    const x = -54 + i * 18;
    m.box(x, 2.5, 23, 2, 12, 1.2, "darkPlanks").box(x + 16, 2.5, 23, 2, 12, 1.2, "darkPlanks").box(x + 2, 2.5, 23, 14, 2, 1.2, "darkPlanks").box(x + 2, 12.5, 23, 14, 2, 1.2, "darkPlanks");
    m.box(x + 6, 5.6, 23, 6, 6, 0.7, i % 2 ? "copper" : "copperHi").box(x + 7.4, 7, 23.6, 3.2, 3.2, 0.5, i % 2 ? "copperHi" : "gold");
  }
  m.box(-57, 14.5, 10.5, 114, 2.2, 15.5, "lightPlanks", { turn: false }).box(-57.5, 14.2, 25.6, 115, 1.3, 1, "copper");
  for (const s of [-1, 1]) m.box(s * 55.6 - 2, 2.5, 22, 4, 12, 2.6, "copperDark");
  const T = 16.7;
  // Товар на прилавке
  lantern(m, -47, T, 18);
  books(m, -36, T, 13.6, ["green", "leather", "blue", "purple"]);
  scroll(m, -18, T, 13, 17, "red");
  scroll(m, -16, T, 18, 17, "blue");
  scroll(m, -17, T + 3.4, 15.4, 17, "lime");
  m.box(6, T, 13.5, 20, 0.5, 11, "paper").box(8, T + 0.5, 15.5, 6, 0.2, 4, "leavesLight").box(12, T + 0.5, 17, 7, 0.25, 4, "blue").box(17, T + 0.5, 19, 5, 0.2, 3, "blossom").box(9, T + 0.5, 21, 9, 0.15, 0.5, "ink");
  for (let i = 0; i < 7; i++) m.post(31 + (i % 3) * 3.6, T, 15 + Math.floor(i / 3) * 3.4, 2.8, 0.8 + ((i * 3) % 4) * 0.9, 2.8, "gold");
  // Колокольчик
  m.post(47, T, 18, 7, 1, 7, "darkPlanks").post(47, T + 1, 18, 5.4, 1.2, 5.4, "gold").post(47, T + 2.2, 18, 4, 2.2, 4, "gold").post(47, T + 4.4, 18, 1.3, 1.2, 1.3, "copperDark");
  // Навес: полосы по 13, скат ступеньками
  for (let i = 0; i < 10; i++)
    for (let k = 0; k < 14; k++) m.box(-65 + i * 13, 79 - k * 0.95, -22 + k * 4.2, 13, 2, 4.4, i % 2 ? "woolWhite" : "woolOrange", { only: ["top", "front", "bottom", "left", "right"] });
  m.box(-66, 65.4, 35.4, 132, 2, 2, "darkBark", { turn: true });
  // Вывеска
  for (const s of [-1, 1]) m.post(s * 27, 73, -4, 3.4, 12, 3.4, "darkBark");
  const Y = 82;
  m.box(-35, Y, -6, 70, 21, 3.4, "darkPlanks").box(-36.5, Y - 1.5, -6.5, 73, 2.2, 4.8, "copper").box(-36.5, Y + 20.3, -6.5, 73, 2.2, 4.8, "copper")
    .box(-36.5, Y, -6.5, 2.2, 21, 4.8, "copper").box(34.3, Y, -6.5, 2.2, 21, 4.8, "copper");
  for (const sx of [-1, 1]) for (const y of [Y - 2, Y + 19.8]) m.box(sx * 35.4 - 1.7, y, -6.8, 3.4, 3.4, 5.6, "gold");
  m.text(word("MAPS"), -23 * 1.16, Y + 2.6, -2.6, 2.32, 1.6, "copperHi", "xy", 0.55);
  // Фонари под навесом
  for (const s of [-1, 1]) lantern(m, s * 54, 46, 31, 10);
  // Бочки со свитками и ящики справа от лавки, за верстаком
  for (const [x, z, h] of [[-74, -14, 16], [76, -8, 18]] as const) {
    m.post(x, 0, z, 14, h, 14, "barrel", { fit: true }).post(x, 1, z, 15.4, h - 2, 11, "barrel", { fit: true }).post(x, 1, z, 11, h - 2, 15.4, "barrel", { fit: true });
    for (let i = 0; i < 5; i++) {
      const px = x + (rnd() - 0.5) * 8, pz = z + (rnd() - 0.5) * 8, up = 6 + rnd() * 8;
      m.post(px, h - 1, pz, 3, up, 3, "paper").post(px, h - 1 + up * 0.55, pz, 3.3, 1.3, 3.3, (["red", "blue", "lime", "purple", "woolOrange"] as const)[i]).post(px, h - 1 + up, pz, 1.4, 0.2, 1.4, "paperEdge");
    }
  }
  m.box(94, 0, -20, 18, 16, 18, "planks").box(93, 0, -21, 2.4, 17, 20, "darkPlanks").box(111, 0, -21, 2.4, 17, 20, "darkPlanks").box(94, 14, -2.6, 18, 2.4, 1.2, "darkPlanks").box(94, 0, -2.6, 18, 2.4, 1.2, "darkPlanks");
  m.box(97, 16, -16, 11, 9, 11, "leavesLight").box(99, 16, -12, 14, 6, 9, "blossom");
  return m;
}

function workbench() {
  const m = new Model();
  m.box(-11, 0, -11, 22, 20, 22, { all: "craftSide", front: "craftFront", top: "craftTop" }, { fit: true });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.post(sx * 10.6, 0, sz * 10.6, 2.6, 3, 2.6, "copperDark").post(sx * 10.6, 17, sz * 10.6, 2.6, 3.4, 2.6, "copper");
  // Подставка под компас
  m.box(-6, 20, -6, 12, 1.6, 9, "darkPlanks").box(-4, 21.6, -5, 8, 4, 3, "darkPlanks").box(-3, 25.6, -5.4, 6, 3, 2.6, "darkPlanks");
  return m;
}

function backdrop() {
  const near = new Model();
  const rnd = random(77);
  for (const [x, z, h, kind] of [
    [-128, -52, 44, "round"], [-196, -96, 56, "pine"], [-250, -70, 44, "blossom"], [150, -56, 48, "blossom"], [214, -88, 56, "pine"], [268, -60, 46, "round"],
    [-92, -110, 52, "pine"], [92, -112, 54, "pine"], [30, -140, 60, "round"], [-34, -150, 58, "pine"], [330, -110, 52, "pine"], [-330, -100, 50, "round"],
  ] as const) tree(near, x, z < -80 ? 14 : 0, z, h, kind, rnd);
  // Забор
  for (let x = -232; x < 240; x += 24) {
    if (Math.abs(x) < 100) continue;
    near.post(x, 0, -34, 4.4, 17, 4.4, "bark").post(x, 17, -34, 5.4, 1.6, 5.4, "darkBark");
    near.box(x + 2, 6, -35, 20, 2.4, 2, "planks").box(x + 2, 12, -35, 20, 2.4, 2, "planks");
  }
  for (const x of [-112, 128]) {
    near.post(x, 0, 14, 5, 30, 5, "darkBark").post(x, 0, 14, 7, 3, 7, "stone").box(x - 1.6, 28, 14 - 1.6, x < 0 ? 14 : 3.2, 3, 3.2, "darkBark").box(x < 0 ? x : x - 14, 28, 12.4, 14, 3, 3.2, "darkBark");
    lantern(near, x + (x < 0 ? 9 : -10), 15, 14, 3);
  }
  const far = new Model();
  for (const [z, base, amp, skin] of [[-260, 10, 22, "leaves"], [-420, 20, 34, "pine"], [-640, 26, 66, "pine"]] as const)
    for (let i = -44; i < 44; i++) {
      const h = base + amp * (0.5 + 0.5 * Math.sin(i * 0.31 + z) * Math.cos(i * 0.13 + z * 2)) + rnd() * 8;
      far.box(i * 16, -20, z, 16, Math.round(h / 8) * 8 + 20, 16, skin, { far: true, only: ["front", "top", "left", "right"] });
    }
  return { near, far };
}

export function createMarket({ r, photos }: Kit): Scene {
  const { near, far } = backdrop();
  const mesh = {
    ground: r.mesh(ground().build()), stall: r.mesh(stall().build()), near: r.mesh(near.build()), far: r.mesh(far.build()),
    bench: r.mesh(workbench().build()), photo: r.mesh(photoPlane(...PHOTO)),
  };
  const [w, h] = PHOTO;
  const frameModel = (rim: Material) => new Model()
    .box(-w / 2 - 2, -h / 2 - 2, -1, w + 4, 2.2, 2, rim).box(-w / 2 - 2, h / 2 - 0.2, -1, w + 4, 2.2, 2, rim)
    .box(-w / 2 - 2, -h / 2, -1, 2.2, h, 2, rim).box(w / 2 - 0.2, -h / 2, -1, 2.2, h, 2, rim).box(-w / 2, -h / 2, -0.6, w, h, 0.5, "darkPlanks");
  const frame = r.mesh(frameModel("lightPlanks").build());
  const goldFrame = r.mesh(frameModel("copperHi").build());
  const blank = new Model();
  emptyMap(blank, w, h);
  const empty = r.mesh(blank.build());
  const flap = (["woolOrange", "woolWhite"] as const).map((c) => r.mesh(new Model().box(-6.5, -6, 0, 13, 6, 1, c).box(-4.6, -8, 0, 9.2, 2, 1, c).box(-2.4, -9.4, 0, 4.8, 1.4, 1, c).build()));
  const pennant = (["woolOrange", "woolWhite", "woolBlue", "lime"] as const).map((c) => r.mesh(new Model().box(-3, -2, 0, 6, 2, 0.6, c).box(-2.2, -4, 0, 4.4, 2, 0.6, c).box(-1.2, -6, 0, 2.4, 2, 0.6, c).box(-4.6, -0.3, -0.1, 9.2, 0.6, 0.6, "ink").build()));
  const cloud = [3, 9, 17].map((seed) => {
    const rnd = random(seed), m = new Model();
    for (let i = 0; i < 6; i++) m.post((i - 2.5) * 20 + rnd() * 6, rnd() * 5, rnd() * 12, 28 + rnd() * 18, 9 + rnd() * 9, 24, "cloud", { far: true });
    return r.mesh(m.build());
  });
  const moon = r.mesh(new Model().box(-13, -13, 0, 26, 26, 2, "dial", { glow: 0.5, far: true }).box(-7, 2, 2, 8, 6, 0.3, "paper", { glow: 0.4, far: true }).box(3, -8, 2, 5, 5, 0.3, "paper", { glow: 0.4, far: true }).build());
  // Меловая доска «FREE» у дорожки
  const easel = r.mesh(new Model().box(-15, 0, -1.5, 2.4, 26, 2.4, "planks").box(12.6, 0, -1.5, 2.4, 26, 2.4, "planks").box(-14, 6, 0, 28, 17, 1.2, "board")
    .box(-15, 5, -0.4, 30, 1.8, 2.4, "lightPlanks").box(-15, 22.4, -0.4, 30, 1.8, 2.4, "lightPlanks").text(word("FREE"), -11.5, 13, 1.2, 1, 0.35, "lime", "xy", 0.5)
    .text(word("MAPS"), -11.5 + 5.7, 8, 1.2, 0.5, 0.3, "white").box(-6, 0, -9, 2, 22, 2, "darkPlanks").build());
  const needle = compass(r, 9.6, 0.6);
  const bugs = fireflies(16, [[-190, 8, -30], [190, 50, 50]], 4);
  const rnd = random(31);
  const stars = Array.from({ length: 60 }, () => ({ at: [(rnd() - 0.5) * 900, 20 + rnd() * 120, -650] as Vec3, s: rnd() }));
  const lift = [0, 0, 0];

  const spot = (n: number, out = lift[n]) => chain(move(SPOTS[n], PHOTO_Y + out * 0.8, -12.4 + out * 5), rotX(-0.05 * out));

  return {
    foxSize: 0.98,
    foxAt: (x, y) => [x, -1 + y, LANE],
    range: (_aspect, wide) => (wide ? [-84, 112] : [-56, 56]),
    standBy: (n) => ({ x: SPOTS[n] + (n === 0 ? 22 : -22), side: n === 0 ? -1 : 1 }),
    floor: { axis: 1, value: 0 },
    corners: (n) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [SPOTS[n] + (a * w) / 2, PHOTO_Y + (b * h) / 2, -10] as Vec3),
    frame({ time, dt, aspect, wide, night, selected, hover, mouse, drift, foxDraws }) {
      const tall = Math.max(138, (wide ? 318 : 150) / aspect);
      const fov = 0.4, away = tall / 2 / Math.tan(fov / 2);
      const yaw = drift[0] * 0.09 + (wide ? -0.06 : 0), pitch = 0.17 - drift[1] * 0.035;
      const aim: Vec3 = [wide ? 14 : 4, tall / 2 - 24, 4];
      const eye: Vec3 = [aim[0] + Math.sin(yaw) * Math.cos(pitch) * away, aim[1] + Math.sin(pitch) * away, aim[2] + Math.cos(yaw) * Math.cos(pitch) * away];

      const draws: Draw[] = [
        { mesh: mesh.ground, at: move(0, 0, 0) }, { mesh: mesh.stall, at: move(0, 0, 0) }, { mesh: mesh.near, at: move(0, 0, 0) },
        { mesh: mesh.far, at: move(0, 0, 0), ghost: true },
        { mesh: easel, at: chain(move(-79, 0, 27), rotY(0.3), rotX(-0.12), scale(0.86)) },
      ];
      SPOTS.forEach((_, n) => {
        const want = n === selected ? 1 : n === hover ? 0.55 : 0;
        lift[n] += (want - lift[n]) * Math.min(1, dt * 9);
        const at = spot(n);
        draws.push({ mesh: n === selected && photos[n] ? goldFrame : frame, at, lift: lift[n] * 0.5 });
        const photo = photos[n];
        if (photo) draws.push({ mesh: mesh.photo, at: chain(at, move(0, 0, 0.1)), texture: photo, flat: lerp(0.88, 0.8, night) });
        else draws.push({ mesh: empty, at });
      });
      // Край навеса и флажки колышутся, волна идёт вдоль.
      const wind = (k: number) => Math.sin(time * 1.7 - k * 0.55) * 0.11 + Math.sin(time * 2.9 - k * 0.9) * 0.05;
      for (let i = 0; i < 10; i++) draws.push({ mesh: flap[i % 2], at: chain(move(-58.5 + i * 13, 67.4, 36.6), rotX(-0.1 + wind(i))) });
      for (const s of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const t = (i + 0.5) / 6;
          const x = s * lerp(66, 122, t), y = lerp(69, 44, t) - Math.sin(t * Math.PI) * 7;
          draws.push({ mesh: pennant[(i + (s > 0 ? 1 : 0)) % 4], at: chain(move(x, y, lerp(30, 14, t)), rotZ(-s * (0.62 - t * 0.35)), rotX(wind(i * 1.6 + s) * 2.4)) });
        }
      // Верстак и компас: стрелка следит за курсором, без него — за выбранной картой.
      const bench = chain(move(89, 0, 30), rotY(-0.3));
      draws.push({ mesh: mesh.bench, at: bench });
      const here = r.project([89, 32, 34]);
      const to = mouse ?? { x: r.project([SPOTS[selected] ?? 0, PHOTO_Y, -12])[0], y: r.project([SPOTS[selected] ?? 0, PHOTO_Y, -12])[1] };
      const angle = Math.atan2((to.x - here[0]) * aspect, here[1] - to.y);
      draws.push(...needle.draw(chain(bench, move(0, 30.5, 2.2), rotX(1.08)), angle, dt));

      cloud.forEach((c, i) => {
        const span = 760;
        const x = ((((time * (2 + i * 0.7) + i * 270) % span) + span) % span) - span / 2;
        draws.push({ mesh: c, at: move(x, 84 + i * 9, -330 - i * 22), ghost: true });
      });
      if (night > 0.02) draws.push({ mesh: moon, at: move(-262, lerp(0, 104, night), -600), ghost: true });
      draws.push(...foxDraws((x, y) => [x, -1 + y, LANE], 0.98));

      const lamps: Vec3[] = [[-54, 50, 31], [54, 50, 31], [-103, 19, 14], [118, 19, 14]];
      const power = lerp(0.35, 1, night);
      return {
        camera: { eye, target: aim, fov, shift: wide ? [0.3, 0] : [0, 0] },
        ...light(night, [-0.42, 0.72, 0.62], [-0.3, 0.8, 0.45]),
        fog: { color: mix3(HORIZON.day, HORIZON.night, night), near: away + 120, far: away + 780 },
        lamps: lamps.map((at, i) => ({ at, color: LAMP.map((c) => c * lerp(0.5, i < 2 ? 3.4 : 2.6, night) * flicker(time, i * 2)) as Vec3, reach: i < 2 ? 108 : 90 })),
        shadow: { center: [6, 34, 4], radius: 150 },
        draws,
        glows: [
          ...lamps.flatMap((at, i) => lanternGlow(at, power * flicker(time, i * 2))),
          ...lanternGlow([-47, 21, 18], power * flicker(time, 9), 20),
          ...stars.map(({ at, s }) => ({ at, size: 1.6 + s * 2.4, color: [0.8, 0.86, 1] as Vec3, power: night * (0.55 + 0.45 * Math.sin(time * (0.6 + s) + s * 40)) })),
          ...bugs(time, night),
        ],
      };
    },
  };
}
