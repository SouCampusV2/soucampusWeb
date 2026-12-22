import { chain, lerp, mix3, move, random, rotX, rotY, scale, type Vec3 } from "../engine/math";
import { Model, photoPlane } from "../engine/model";
import type { Draw } from "../engine/renderer";
import { HORIZON, LAMP, books, candle, compass, emptyMap, flicker, lanternGlow, light, scroll, type Kit, type Scene } from "./shared";

// Сцена 3. Стол картографа: вид сверху, в центре большой медный компас.
// Стрелка поворачивается к карте, которую выбрали. Стол — плоскость y=0.

const SHEET: [number, number] = [86, 48.4];
const R = 35;
/** Куда лечь картам: на широком экране вокруг компаса, на телефоне под ним. */
const PLACES = {
  wide: [{ x: -94, z: -20, turn: 0.09 }, { x: 101, z: -36, turn: -0.08 }, { x: 104, z: 36, turn: 0.06 }],
  slim: [{ x: -40, z: 62, turn: 0.05 }, { x: 40, z: 66, turn: -0.05 }, { x: 88, z: -30, turn: -0.12 }],
};

function table() {
  const m = new Model();
  const rnd = random(12);
  for (let j = -9; j < 9; j++)
    for (let i = -7; i < 7; i++) m.box(i * 64 + (j % 2) * 24, -8 - (rnd() < 0.3 ? 0.4 : 0), j * 24, 64, 8, 23.6, rnd() < 0.5 ? "tableWood" : "tableWoodDark", { only: ["top", "front", "left", "right"] });
  // Кожаный коврик с медными уголками
  m.box(-56, 0, -50, 112, 0.8, 96, "leather").box(-53, 0.8, -47, 106, 0.2, 1, "gold").box(-53, 0.8, 42, 106, 0.2, 1, "gold").box(-53, 0.8, -47, 1, 0.2, 90, "gold").box(52, 0.8, -47, 1, 0.2, 90, "gold");
  for (const sx of [-1, 1]) for (const sz of [-52, 38]) m.box(sx < 0 ? -58 : 46, 0, sz, 12, 1.6, 10, "copper").post(sx * 52, 1.6, sz + 5, 2.4, 0.7, 2.4, "gold");
  candle(m, 6, 0, -74, 1.35);
  candle(m, -160, 0, 34, 1.35);
  candle(m, 176, 0, -8, 1.35);
  // Чернильница с пером
  m.post(-74, 0, 34, 11, 1, 11, "copperDark").post(-74, 1, 34, 8, 6, 8, "blue").post(-74, 7, 34, 4.6, 1.6, 4.6, "gold");
  for (let i = 0; i < 11; i++) m.box(-74 + i * 1.5, 7 + i * 1.7, 33.4 - i * 0.7, 1.6 + Math.min(i, 9 - Math.abs(i - 7)) * 0.42, 1.9, 1, i < 3 ? "ink" : i > 8 ? "woolOrange" : "white");
  // Монеты
  for (let i = 0; i < 7; i++) for (let k = 0; k <= (i * 5) % 4; k++) m.disc(70 + (i % 3) * 8 + rnd() * 2, k * 1.3 + 0.8 * +(i % 3 === 0), -84 + Math.floor(i / 3) * 8 + rnd() * 2, 3.2, 1.2, k % 2 ? "gold" : "copperHi");
  // Латунная линейка
  for (let i = 0; i < 24; i++) m.box(-150 + i * 3.4, 0, 60, 3.4, 1, 8, "gold").box(-150 + i * 3.4, 1, 60, 0.6, 0.15, i % 5 ? 2 : 4, "ink");
  // Циркуль
  for (let i = 0; i < 18; i++) m.box(-140 + i * 1.6, 0.2, -66 + i * 1.5, 2.2, 1.6, 2.2, i > 14 ? "steel" : "copper").box(-140 + i * 0.4, 0.2, -66 + i * 1.9, 2.2, 1.6, 2.2, i > 14 ? "steel" : "copper");
  m.post(-139, 0, -66, 6, 3, 6, "gold");
  // Кусочек леса в горшке
  m.post(152, 0, -76, 18, 12, 18, "copper", { fit: true }).post(152, 11, -76, 20, 2.6, 20, "copperHi").post(152, 13, -76, 3, 9, 3, "bark").post(152, 20, -76, 22, 9, 18, "leaves").post(152, 24, -74, 15, 11, 22, "leaves").post(149, 32, -77, 12, 7, 12, "leavesLight");
  return m;
}

/** Мелочи покрупнее: рисуются с увеличением. */
function clutter() {
  const m = new Model();
  scroll(m, -58, 0, -45, 26, "red");
  scroll(m, -54, 0, -50, 26, "blue");
  scroll(m, -57, 3.6, -47.6, 26, "lime");
  books(m, 13, 0, -50, ["green", "leather", "blue"]);
  books(m, 27, 0, -48, ["purple", "green"]);
  return m;
}

/** Рама окна за кадром: видна только её тень на столе. */
function windowFrame() {
  const m = new Model();
  for (const x of [-190, -96, -6, 84, 176]) m.box(x, -30, 0, 11, 190, 4, "ink", { far: true });
  for (const y of [-30, 34, 98, 160]) m.box(-190, y, 0, 376, 10, 4, "ink", { far: true });
  return m;
}

export function createDesk({ r, photos }: Kit): Scene {
  const [w, h] = SHEET;
  const paper = new Model().box(-w / 2 - 5, -h / 2 - 5, -0.9, w + 10, h + 10, 0.8, "paper");
  const rnd = random(5);
  // Рваный край и медные кнопки по углам.
  for (let i = 0; i < 26; i++) {
    const x = -w / 2 - 5 + i * ((w + 10) / 26);
    for (const s of [-1, 1]) if (rnd() < 0.6) paper.box(x, s > 0 ? h / 2 + 5 : -h / 2 - 5 - 1.4, -0.9, 3.2, 1.4, 0.7, "paperEdge");
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) paper.box(sx * (w / 2 + 2.2) - 1.5, sy * (h / 2 + 2.2) - 1.5, -0.2, 3, 3, 1.5, "copperHi");
  const blank = new Model();
  emptyMap(blank, w, h);
  const mesh = {
    table: r.mesh(table().build()), paper: r.mesh(paper.build()), photo: r.mesh(photoPlane(w, h)), blank: r.mesh(blank.build()), window: r.mesh(windowFrame().build()), clutter: r.mesh(clutter().build()),
  };
  const dial = compass(r, R, 1);
  const lift = [0, 0, 0];
  let slim = false;
  const places = () => (slim ? PLACES.slim : PLACES.wide);
  const size = () => (slim ? 0.84 : 1);
  const lane = () => (slim ? 30 : 74);
  const sheet = (n: number, t: number) => {
    const p = places()[n];
    const up = lift[n];
    return chain(move(p.x, 1.4 + up * (9 + Math.sin(t * 1.8) * 0.8), p.z), rotY(p.turn * (1 - up)), rotX(-Math.PI / 2 + up * 0.2), scale(size()));
  };

  return {
    foxSize: 1.1,
    // Лиса отклонена назад, поэтому макушка ближе к дальнему краю.
    foxAt: (x, y) => [x, y * 0.9, lane() - y * 0.42],
    range: (_aspect, wide) => (wide ? [-120, 156] : [-58, 58]),
    standBy: (n) => ({ x: places()[n].x + (n === 0 ? 30 : -34), side: n === 0 ? -1 : 1 }),
    floor: { axis: 1, value: 0 },
    corners: (n) => {
      const p = places()[n], k = size();
      return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p.x + (a * w * k) / 2, 4, p.z + (b * h * k) / 2] as Vec3);
    },
    frame({ time, dt, aspect, wide, night, selected, hover, drift, foxDraws }) {
      slim = !wide;
      const tall = Math.max(slim ? 184 : 172, (slim ? 172 : 410) / aspect);
      const fov = 0.42, away = tall / 2 / Math.tan(fov / 2);
      const yaw = drift[0] * 0.05, pitch = 0.98 - drift[1] * 0.04;
      const aim: Vec3 = [slim ? 0 : 6, 4, slim ? 10 : 2];
      const eye: Vec3 = [aim[0] + Math.sin(yaw) * Math.cos(pitch) * away, aim[1] + Math.sin(pitch) * away, aim[2] + Math.cos(yaw) * Math.cos(pitch) * away];

      const draws: Draw[] = [{ mesh: mesh.table, at: move(0, 0, 0) }, { mesh: mesh.clutter, at: scale(1.6) }];
      places().forEach((_, n) => {
        const want = n === selected ? 1 : n === hover ? 0.6 : 0;
        lift[n] += (want - lift[n]) * Math.min(1, dt * 7);
        const at = sheet(n, time);
        draws.push({ mesh: mesh.paper, at, lift: lift[n] * 0.25 });
        const photo = photos[n];
        if (photo) draws.push({ mesh: mesh.photo, at: chain(at, move(0, 0, 0.12)), texture: photo, flat: lerp(0.72, 0.62, night) });
        else draws.push({ mesh: mesh.blank, at });
      });
      const aimAt = places()[hover >= 0 ? hover : selected] ?? places()[0];
      const cz = slim ? -36 : -3;
      const angle = Math.atan2(aimAt.x, -(aimAt.z - cz)) + Math.sin(time * 1.3) * 0.02;
      draws.push(...dial.draw(chain(move(0, 0.8, cz), rotX(0.05)), angle, dt));
      const sun: Vec3 = [-0.52, 0.62, -0.34], moon: Vec3 = [-0.45, 0.75, -0.3];
      if (night < 0.98) draws.push({ mesh: mesh.window, at: chain(move(-118, 96, -92), rotX(0.35)), shadowOnly: true });
      draws.push(...foxDraws((x, y) => [x, y, lane()], 1.2, 0.5));

      const lamps: Vec3[] = [[6, 15, -74], [-160, 15, 34], [176, 15, -8]];
      return {
        camera: { eye, target: aim, fov, shift: slim ? [0, 0] : [0.3, 0] },
        ...light(night, sun, moon),
        fog: { color: mix3(HORIZON.day, HORIZON.night, night), near: 3000, far: 4000 },
        lamps: lamps.map((at, i) => ({ at: [at[0], at[1] + 10, at[2] + 4] as Vec3, color: LAMP.map((c) => c * lerp(0.7, 4.4, night) * flicker(time, i * 3)) as Vec3, reach: 185 })),
        shadow: { center: [0, 10, 0], radius: 210 },
        draws,
        glows: lamps.flatMap((at, i) => lanternGlow(at, lerp(0.45, 1.1, night) * flicker(time, i * 3), 42)),
      };
    },
  };
}
