import { layerOf, type Material } from "./materials";
import { random, type Vec3 } from "./math";

// Модель = набор коробок. Одна единица = один пиксель игры, блок = 16.
//
// Мягкие тени в углах (ambient occlusion) считаются один раз при сборке: из
// каждой вершины пускаем лучи и смотрим, сколько упёрлось в соседние коробки.
// На кадр это не стоит ничего, а сцена перестаёт выглядеть плоской.

export type Side = "top" | "bottom" | "front" | "back" | "left" | "right";
type Skin = Material | (Partial<Record<Side, Material>> & { all: Material });

type BoxOptions = {
  /** Рисовать только эти грани. */
  only?: Side[];
  /** Растянуть плитку на всю грань, а не повторять каждые 16 единиц. */
  fit?: boolean;
  /** Повернуть рисунок: доски и кора вдоль другой оси. */
  turn?: boolean;
  /** Светится сама, 0–1. */
  glow?: number;
  /** Не участвует в расчёте теней в углах (далёкий фон). */
  far?: boolean;
};
type Box = BoxOptions & { min: Vec3; max: Vec3; skin: Skin };

export const STRIDE = 11;
export type Geometry = { vertices: Float32Array; indices: Uint32Array };

/** Направления лучей: полусфера вокруг +Z, гуще к центру. */
const RAYS: Vec3[] = (() => {
  const r = random(5);
  return Array.from({ length: 14 }, (_, i) => {
    const a = i * 2.399963 + r() * 0.3;
    const h = Math.sqrt((i + 0.5) / 14);
    return [Math.cos(a) * h, Math.sin(a) * h, Math.sqrt(1 - h * h)] as Vec3;
  });
})();
const REACH = 13;

const FACES: { side: Side; n: Vec3; u: Vec3; v: Vec3 }[] = [
  // u — вправо по рисунку, v — вниз
  { side: "front", n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
  { side: "back", n: [0, 0, -1], u: [-1, 0, 0], v: [0, -1, 0] },
  { side: "right", n: [1, 0, 0], u: [0, 0, -1], v: [0, -1, 0] },
  { side: "left", n: [-1, 0, 0], u: [0, 0, 1], v: [0, -1, 0] },
  { side: "top", n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { side: "bottom", n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
];

export class Model {
  private boxes: Box[] = [];

  /** x, y, z — левый нижний дальний угол; w, h, d — размеры. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, skin: Skin, options: BoxOptions = {}) {
    this.boxes.push({ ...options, min: [x, y, z], max: [x + w, y + h, z + d], skin });
    return this;
  }

  /** Коробка по центру x и z, стоит на y. */
  post(x: number, y: number, z: number, w: number, h: number, d: number, skin: Skin, options?: BoxOptions) {
    return this.box(x - w / 2, y, z - d / 2, w, h, d, skin, options);
  }

  /** Диск или кольцо, сложенные из рядов: круг в кубическом мире. */
  disc(cx: number, y: number, cz: number, r: number, h: number, skin: Skin, { hole = 0, step = 1 }: { hole?: number; step?: number } = {}) {
    const snap = (v: number) => Math.round(v / step) * step;
    for (let z = -r; z < r; z += step) {
      const mid = z + step / 2;
      const out = snap(Math.sqrt(Math.max(0, r * r - mid * mid)));
      const inn = Math.abs(mid) < hole ? snap(Math.sqrt(hole * hole - mid * mid)) : 0;
      if (out <= inn) continue;
      if (inn === 0) this.box(cx - out, y, cz + z, out * 2, h, step, skin);
      else {
        this.box(cx - out, y, cz + z, out - inn, h, step, skin);
        this.box(cx + inn, y, cz + z, out - inn, h, step, skin);
      }
    }
    return this;
  }

  /** Объёмная надпись из клеток. plane "xy" — на стене, "xz" — на столе. */
  text(rows: string[], x: number, y: number, z: number, cell: number, deep: number, skin: Skin, plane: "xy" | "xz" = "xy", glow = 0) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== "#") continue;
        let end = i;
        while (row[end] === "#") end++;
        const w = (end - i) * cell;
        if (plane === "xy") this.box(x + i * cell, y + (rows.length - 1 - j) * cell, z, w, cell, deep, skin, { glow });
        else this.box(x + i * cell, y, z + j * cell, w, deep, cell, skin, { glow, far: true });
        i = end;
      }
    });
    return this;
  }

  build(): Geometry {
    const vertices: number[] = [];
    const indices: number[] = [];
    const solid = this.boxes.filter((b) => !b.far);
    for (const box of this.boxes) {
      const near = box.far
        ? []
        : solid.filter((b) => b !== box && [0, 1, 2].every((k) => b.min[k] < box.max[k] + REACH && b.max[k] > box.min[k] - REACH));
      for (const face of FACES) {
        if (box.only && !box.only.includes(face.side)) continue;
        this.face(vertices, indices, box, face, near);
      }
    }
    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
  }

  private face(out: number[], idx: number[], box: Box, { side, n, u, v }: (typeof FACES)[number], near: Box[]) {
    const size = (d: Vec3) => Math.abs(d[0]) * (box.max[0] - box.min[0]) + Math.abs(d[1]) * (box.max[1] - box.min[1]) + Math.abs(d[2]) * (box.max[2] - box.min[2]);
    const w = size(u), h = size(v);
    // Угол, от которого идут u и v.
    const corner = [0, 1, 2].map((k) => (n[k] + 0 !== 0 ? (n[k] > 0 ? box.max[k] : box.min[k]) : u[k] + v[k] > 0 ? box.min[k] : box.max[k])) as Vec3;
    const cols = box.far || near.length === 0 ? 1 : Math.min(14, Math.max(1, Math.round(w / 4)));
    const rows = box.far || near.length === 0 ? 1 : Math.min(14, Math.max(1, Math.round(h / 4)));
    const layer = layerOf(typeof box.skin === "string" ? box.skin : (box.skin[side] ?? box.skin.all));
    const base = out.length / STRIDE;
    // Плитка привязана к миру, поэтому соседние коробки продолжают рисунок.
    const startU = u[0] * corner[0] + u[1] * corner[1] + u[2] * corner[2];
    const startV = v[0] * corner[0] + v[1] * corner[1] + v[2] * corner[2];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const a = (i / cols) * w, b = (j / rows) * h;
        const p = [0, 1, 2].map((k) => corner[k] + u[k] * a + v[k] * b) as Vec3;
        // Луч пускаем чуть изнутри грани, иначе край цепляет соседа.
        const ai = Math.min(w * 0.96, Math.max(w * 0.04, a)), bi = Math.min(h * 0.96, Math.max(h * 0.04, b));
        const from = [0, 1, 2].map((k) => corner[k] + u[k] * ai + v[k] * bi + n[k] * 0.06) as Vec3;
        let tu = box.fit ? i / cols : (startU + a) / 16;
        let tv = box.fit ? j / rows : (startV + b) / 16;
        if (box.turn) [tu, tv] = [tv, tu];
        out.push(...p, tu, tv, ...n, layer, near.length ? openness(from, n, u, v, near) : 1, box.glow ?? 0);
      }
    const line = cols + 1;
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = base + j * line + i;
        idx.push(a, a + line, a + 1, a + 1, a + line, a + line + 1);
      }
  }
}

/** Доля открытого неба над точкой: 1 — ничего рядом, 0 — глухой угол. */
function openness(p: Vec3, n: Vec3, u: Vec3, v: Vec3, near: Box[]) {
  let dark = 0;
  for (const ray of RAYS) {
    const dx = u[0] * ray[0] + v[0] * ray[1] + n[0] * ray[2];
    const dy = u[1] * ray[0] + v[1] * ray[1] + n[1] * ray[2];
    const dz = u[2] * ray[0] + v[2] * ray[1] + n[2] * ray[2];
    let hit = REACH;
    for (const b of near) {
      let t0 = 0, t1 = hit;
      const slab = (o: number, d: number, lo: number, hi: number) => {
        if (Math.abs(d) < 1e-6) return o >= lo && o <= hi;
        const a = (lo - o) / d, c = (hi - o) / d;
        t0 = Math.max(t0, Math.min(a, c));
        t1 = Math.min(t1, Math.max(a, c));
        return t0 <= t1;
      };
      if (slab(p[0], dx, b.min[0], b.max[0]) && slab(p[1], dy, b.min[1], b.max[1]) && slab(p[2], dz, b.min[2], b.max[2])) hit = t0;
    }
    dark += 1 - hit / REACH;
  }
  return 1 - dark / RAYS.length;
}

/** Прямоугольник под фотографию карты: лицом к +Z, центр в нуле. */
export function photoPlane(w: number, h: number): Geometry {
  const x = w / 2, y = h / 2;
  return {
    vertices: new Float32Array([
      -x, y, 0, 0, 0, 0, 0, 1, 0, 1, 0,
      x, y, 0, 1, 0, 0, 0, 1, 0, 1, 0,
      x, -y, 0, 1, 1, 0, 0, 1, 0, 1, 0,
      -x, -y, 0, 0, 1, 0, 0, 1, 0, 1, 0,
    ]),
    indices: new Uint32Array([0, 3, 1, 1, 3, 2]),
  };
}
