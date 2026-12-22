import { chain, clamp, lerp, mix3, move, random, rotX, type Vec3 } from "../engine/math";
import { Model, STRIDE, photoPlane, type Geometry } from "../engine/model";
import type { Material } from "../engine/materials";
import type { Draw } from "../engine/renderer";
import { HORIZON, LAMP, fireflies, flicker, flower, lantern, lanternGlow, light, tuft, type Kit, type Scene } from "./shared";

// Сцена 2. Стена: фото карты сложено из кубов. Выбрали другую карту —
// кубы переворачиваются волной от места, где стоит лиса.

const COLS = 24, ROWS = 11, CELL = 16;
const WIDTH = COLS * CELL, HEIGHT = ROWS * CELL;
/** Высота всего фото 16:9 в единицах сцены и доля, что приходится на стену. */
const PHOTO_H = (WIDTH * 9) / 16, CROP_H = HEIGHT / PHOTO_H;
/** Рамка на краях обложки в кадр не нужна. */
const EDGE = 0.018;
const LANE = 30, SPREAD = 330, FLIP = 0.62;

/** Куб: спереди своя клетка фото, бока тянут её крайние пиксели.
 *  next — верхняя грань с клеткой следующей карты. */
function cube(next: boolean): Geometry {
  const vertices: number[] = [], indices: number[] = [];
  const s = CELL / 2 - 0.22;
  const face = (p: Vec3[], n: Vec3, uv: number[][]) => {
    const b = vertices.length / STRIDE;
    p.forEach((c, i) => vertices.push(...c, uv[i][0], uv[i][1], ...n, 0, 1, 0));
    indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 2);
  };
  const L = 0.03, H = 0.97;
  if (next) face([[-s, s, -s], [s, s, -s], [s, s, s], [-s, s, s]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  else {
    face([[-s, s, s], [s, s, s], [s, -s, s], [-s, -s, s]], [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    face([[s, s, s], [s, s, -s], [s, -s, -s], [s, -s, s]], [1, 0, 0], [[H, 0], [H, 0], [H, 1], [H, 1]]);
    face([[-s, s, -s], [-s, s, s], [-s, -s, s], [-s, -s, -s]], [-1, 0, 0], [[L, 0], [L, 0], [L, 1], [L, 1]]);
    face([[-s, -s, s], [s, -s, s], [s, -s, -s], [-s, -s, -s]], [0, -1, 0], [[0, H], [1, H], [1, H], [0, H]]);
    face([[-s, s, -s], [s, s, -s], [s, s, s], [-s, s, s]], [0, 1, 0], [[0, L], [1, L], [1, L], [0, L]]);
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

function ledge() {
  const m = new Model();
  const rnd = random(14);
  for (let gx = -16; gx < 16; gx++)
    for (let gz = 0; gz < 4; gz++) {
      const path = gz === 1 || (gz === 2 && rnd() < 0.7);
      const skin: Material = path ? "path" : "grass";
      m.box(gx * 16, -16, 8 + gz * 16 - 16, 16, path ? 15.2 : 16, 16, { all: path ? "dirt" : "grassSide", top: skin }, { only: ["top", "front", "left", "right"], fit: true });
      if (!path && gz !== 2 && rnd() < 0.55) tuft(m, gx * 16 + 8, 0, gz * 16, rnd);
      if (!path && rnd() < 0.4) flower(m, gx * 16 + 3 + rnd() * 10, 0, gz * 16 - 4 + rnd() * 8, (["woolOrange", "white", "blossom", "blue"] as const)[Math.floor(rnd() * 4)], 4 + rnd() * 4);
    }
  for (let gx = -16; gx < 16; gx++) for (let d = 0; d < 3; d++) m.box(gx * 16, -32 - d * 16, 40, 16, 16, 16, d === 0 && rnd() < 0.7 ? "dirt" : "stone", { only: ["front"] });
  // Столбики с фонарями
  for (const x of [-176, -28, 118]) {
    m.post(x, 0, 44, 6, 3, 6, "stone").post(x, 3, 44, 4, 11, 4, "darkBark").post(x, 14, 44, 7, 1.4, 7, "darkPlanks");
    lantern(m, x, 15.4, 44);
  }
  // Мастерок и лишние кубы: стену ещё достраивают
  m.post(166, 0, 38, 15, 15, 15, "planks").post(150, 0, 42, 10, 10, 10, "copper").post(168, 15, 38, 9, 9, 9, "woolOrange");
  return m;
}

export function createWall({ r, photos }: Kit): Scene {
  const front = r.mesh(cube(false)), top = r.mesh(cube(true)), floor = r.mesh(ledge().build());
  // Подложка с тем же фото: щели между кубами не чернеют.
  const back = r.mesh(photoPlane(WIDTH, HEIGHT));
  const bugs = fireflies(14, [[-180, 10, 20], [180, 90, 60]], 6);
  let shown = 0, next = 0, clock = 99, from: [number, number] = [0, 0], foxX = 0;
  const pop = new Float32Array(COLS * ROWS);
  const rnd = random(3);
  const bump = Array.from({ length: COLS * ROWS }, () => rnd());
  const longest = Math.hypot(WIDTH, HEIGHT) / SPREAD + FLIP;

  return {
    foxSize: 1.05,
    foxAt: (x, y) => [x, -0.8 + y, LANE],
    range: (aspect) => [-Math.min(168, 74 * aspect), Math.min(168, 74 * aspect)],
    standBy: () => ({ x: 20 + Math.random() * 60, side: 1 }),
    floor: { axis: 1, value: 0 },
    corners: () => [],
    frame({ time, dt, aspect, night, selected, mouse, drift, foxDraws }) {
      const pick = photos[selected] ? selected : 0;
      if (clock > longest) {
        shown = next;
        if (pick !== shown) {
          next = pick;
          clock = 0;
          from = [foxX, 12];
        }
      } else clock += dt;

      // Стена закрывает баннер целиком: берём меньшую из высот.
      const tall = Math.min(HEIGHT + 6, (WIDTH - 16) / aspect);
      // Верх видимой части — верх фото: у замка не срезает башни.
      const cropY = 0.035 - (HEIGHT - (tall - 21)) / PHOTO_H;
      const fov = 0.5, away = tall / 2 / Math.tan(fov / 2);
      const aim: Vec3 = [0, tall / 2 - 21, 0];
      const yaw = drift[0] * 0.05, pitch = 0.05 - drift[1] * 0.02;
      const eye: Vec3 = [aim[0] + Math.sin(yaw) * away, aim[1] + Math.sin(pitch) * away, Math.cos(yaw) * away];
      const cursor = mouse ? r.pick(mouse.x, mouse.y, 2, 8) : null;

      const draws: Draw[] = [
        { mesh: back, at: move(0, HEIGHT / 2, -16.5), ghost: true, texture: photos[next] ?? undefined, crop: [0, cropY, 1, CROP_H], flat: 0.5 },
        { mesh: floor, at: move(0, 0, 0) }];
      for (let j = 0; j < ROWS; j++)
        for (let i = 0; i < COLS; i++) {
          const n = j * COLS + i;
          const x = -WIDTH / 2 + (i + 0.5) * CELL, y = HEIGHT - (j + 0.5) * CELL;
          const t = clamp((clock - Math.hypot(x - from[0], y - from[1]) / SPREAD) / FLIP, 0, 1);
          const e = t * t * (3 - 2 * t);
          // Кубы под курсором тянутся навстречу, остальные чуть дышат.
          const near = cursor ? Math.exp(-((x - cursor[0]) ** 2 + (y - cursor[1]) ** 2) / 900) * 13 : 0;
          const want = near + Math.max(0, Math.sin(time * 0.5 + bump[n] * 40) - 0.86) * 22 + bump[n] * 3.6;
          pop[n] += (want - pop[n]) * Math.min(1, dt * 8);
          const crop: Draw["crop"] = [EDGE + (i / COLS) * (1 - EDGE * 2), cropY + (j / ROWS) * CROP_H, (1 - EDGE * 2) / COLS, CROP_H / ROWS];
          const flat = lerp(0.62, 0.5, night);
          if (e >= 1) {
            draws.push({ mesh: front, at: move(x, y, pop[n] - 8), texture: photos[next] ?? undefined, crop, flat });
          } else {
            const at = chain(move(x, y, pop[n] - 8 + Math.sin(e * Math.PI) * 15), rotX((e * Math.PI) / 2));
            draws.push({ mesh: front, at, texture: photos[shown] ?? undefined, crop, flat });
            if (e > 0) draws.push({ mesh: top, at: chain(at, move(0, 0.05, 0)), texture: photos[next] ?? undefined, crop, flat });
          }
        }
      const fox = foxDraws((x, y) => {
        foxX = x;
        return [x, -0.8 + y, LANE];
      }, 1.05);
      draws.push(...fox);

      const lamps: Vec3[] = [[-176, 20, 44], [-28, 20, 44], [118, 20, 44]];
      return {
        camera: { eye, target: aim, fov, shift: [0, 0] },
        ...light(night, [-0.5, 0.62, 0.72], [-0.4, 0.6, 0.7]),
        fog: { color: mix3(HORIZON.day, HORIZON.night, night), near: 3000, far: 4000 },
        lamps: lamps.map((at, i) => ({ at, color: LAMP.map((c) => c * lerp(0.4, 3.6, night) * flicker(time, i * 3)) as Vec3, reach: 120 })),
        shadow: { center: [0, 70, 0], radius: 205 },
        draws,
        glows: [...lamps.flatMap((at, i) => lanternGlow(at, lerp(0.3, 1, night) * flicker(time, i * 3), 30)), ...bugs(time, night)],
      };
    },
  };
}
