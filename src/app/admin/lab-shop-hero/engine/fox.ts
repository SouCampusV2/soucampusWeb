import { chain, clamp, move, rotX, rotY, rotZ, scale, type Mat, type Vec3 } from "./math";
import { Model, STRIDE, type Geometry } from "./model";
import type { Draw, Renderer } from "./renderer";

// Лиса: одежда — из скина владельца, голова, уши и хвост — свои коробки.
// Рост около 30 единиц (в игре игрок — 32).
//
// Каждая часть позы — пружина: рука догоняет цель, проскакивает и
// возвращается. Отсюда живость, которой не было у плавного догона.

export type Pose = {
  /** 0 — лицом к зрителю, плюс — вправо. Радианы. */
  yaw: number; lean: number; roll: number;
  headYaw: number; headPitch: number; headRoll: number;
  /** Плечо вперёд-назад, в сторону, локоть. R — правая рука лисы. */
  armR: number; armL: number; armRz: number; armLz: number; elbowR: number; elbowL: number;
  legR: number; legL: number; kneeR: number; kneeL: number;
  crouch: number; sit: number;
  /** Плюс — сжата, минус — вытянута. */
  squash: number;
  tail: number; tailUp: number; ears: number;
};
export const REST: Pose = {
  yaw: 0, lean: 0, roll: 0, headYaw: 0, headPitch: 0, headRoll: 0,
  armR: 0, armL: 0, armRz: 0.1, armLz: 0.1, elbowR: 0.15, elbowL: 0.15,
  legR: 0, legL: 0, kneeR: 0, kneeL: 0, crouch: 0, sit: 0, squash: 0, tail: 0, tailUp: 0, ears: 0,
};

/** Жёсткость и трение: хвост и уши мягче, поэтому запаздывают. */
const SPRING: Partial<Record<keyof Pose, [number, number]>> = {
  tail: [60, 7], tailUp: [60, 7], ears: [140, 9], squash: [320, 15], crouch: [420, 30], yaw: [120, 17],
  headYaw: [90, 16], headPitch: [90, 16],
};
export function createSprings() {
  const pose = { ...REST };
  const speed = { ...REST };
  for (const k of Object.keys(speed) as (keyof Pose)[]) speed[k] = 0;
  return {
    pose,
    kick(key: keyof Pose, v: number) { speed[key] += v; },
    follow(to: Pose, dt: number) {
      // Мелкими шагами: на редких кадрах жёсткая пружина иначе разлетается.
      const n = Math.max(1, Math.ceil(dt / 0.008));
      const h = dt / n;
      for (const k of Object.keys(pose) as (keyof Pose)[]) {
        const [stiff, drag] = SPRING[k] ?? [230, 21];
        for (let i = 0; i < n; i++) {
          speed[k] += ((to[k] - pose[k]) * stiff - speed[k] * drag) * h;
          pose[k] += speed[k] * h;
        }
      }
    },
  };
}

const LEG = 8, BODY = 9.4, HIP = LEG, HEAD_W = 11, HEAD_H = 9.6, HEAD_D = 10;

/** Кусок развёртки скина на коробку любого размера. from/rows — какие ряды
 *  пикселей взять: так рука делится на плечо и предплечье. */
function skinBox(u: number, v: number, [sw, , sd]: Vec3, from: number, rows: number, w: number, h: number, d: number, top: number): Geometry {
  const vertices: number[] = [], indices: number[] = [];
  const x = w / 2, z = d / 2, y1 = top, y0 = top - h;
  const face = (p: Vec3[], n: Vec3, fu: number, fv: number, fw: number, fh: number) => {
    const b = vertices.length / STRIDE;
    const e = 0.02;
    const uv = [[fu + e, fv + e], [fu + fw - e, fv + e], [fu + fw - e, fv + fh - e], [fu + e, fv + fh - e]];
    p.forEach((c, i) => vertices.push(...c, uv[i][0] / 64, uv[i][1] / 64, ...n, 0, c[1] === y0 ? 0.82 : 1, 0));
    indices.push(b, b + 3, b + 1, b + 1, b + 3, b + 2);
  };
  const side = v + sd + from;
  face([[-x, y1, z], [x, y1, z], [x, y0, z], [-x, y0, z]], [0, 0, 1], u + sd, side, sw, rows);
  face([[x, y1, -z], [-x, y1, -z], [-x, y0, -z], [x, y0, -z]], [0, 0, -1], u + 2 * sd + sw, side, sw, rows);
  face([[-x, y1, -z], [-x, y1, z], [-x, y0, z], [-x, y0, -z]], [-1, 0, 0], u, side, sd, rows);
  face([[x, y1, z], [x, y1, -z], [x, y0, -z], [x, y0, z]], [1, 0, 0], u + sd + sw, side, sd, rows);
  face([[-x, y1, -z], [x, y1, -z], [x, y1, z], [-x, y1, z]], [0, 1, 0], u + sd, v, sw, sd);
  face([[-x, y0, z], [x, y0, z], [x, y0, -z], [-x, y0, -z]], [0, -1, 0], u + sd + sw, v, sw, sd);
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices) };
}

/** Пальто в скине почти чёрное и теряется на тёмном. Поднимаем до синего,
 *  рыжий и бежевый остаются как были. */
function brighten(skin: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  // Второй слой (воротник, полы пальто) сразу кладём на первый.
  ctx.drawImage(skin, 0, 0);
  for (const [sx, sy, dx, dy, w, h] of [
    [16, 32, 16, 16, 24, 16], [40, 32, 40, 16, 16, 16], [0, 32, 0, 16, 16, 16], [0, 48, 16, 48, 16, 16], [48, 48, 32, 48, 16, 16],
  ]) ctx.drawImage(skin, sx, sy, w, h, dx, dy, w, h);
  const image = ctx.getImageData(0, 0, 64, 64);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const top = Math.max(d[i], d[i + 1], d[i + 2]);
    if (top < 78) {
      const l = (d[i] + d[i + 1] + d[i + 2]) / 3;
      d[i] = 26 + l * 0.75;
      d[i + 1] = 40 + l * 1.05;
      d[i + 2] = 84 + l * 1.9;
    } else {
      d[i] = Math.min(255, d[i] * 1.06);
      d[i + 1] = Math.min(255, d[i + 1] * 1.05);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export type Mood = "open" | "blink" | "happy";

export function createFox(r: Renderer, skin: HTMLImageElement) {
  const cloth = r.texture(brighten(skin), true);
  const arm = [4, 12, 4] as Vec3;
  const limb = (u: number, v: number, from: number, rows: number, w: number, h: number, d: number, top: number) =>
    r.mesh(skinBox(u, v, arm, from, rows, w, h, d, top));
  const AW = 3.5, AH = 4.6;
  const wear = {
    body: r.mesh(skinBox(16, 16, [8, 12, 4], 0, 12, 8, BODY, 4.8, BODY)),
    armR1: limb(40, 16, 0, 6, AW, AH, 4, 0.8), armR2: limb(40, 16, 6, 6, AW - 0.05, AH, 3.95, 0),
    armL1: limb(32, 48, 0, 6, AW, AH, 4, 0.8), armL2: limb(32, 48, 6, 6, AW - 0.05, AH, 3.95, 0),
    legR1: limb(0, 16, 0, 6, 3.95, LEG / 2, 4.2, 0), legR2: limb(0, 16, 6, 6, 3.9, LEG / 2, 4.15, 0),
    legL1: limb(16, 48, 0, 6, 3.95, LEG / 2, 4.2, 0), legL2: limb(16, 48, 6, 6, 3.9, LEG / 2, 4.15, 0),
  };

  // Голова. Центр по x и z, шея в нуле, лицо в +z.
  const w = HEAD_W, h = HEAD_H, z = HEAD_D / 2;
  const head = new Model()
    .box(-w / 2, 0.02, -z, w, h, HEAD_D, "fur")
    // щёки и низ мордочки светлые, чуть выступают
    .box(-w / 2 - 0.3, 0, -z + 3.5, w + 0.6, 3, HEAD_D - 3.2, "furCream")
    .box(-w / 2 - 0.55, 1.1, -z + 5, w + 1.1, 2.6, 2.6, "furCream")
    // мордочка и нос
    .box(-2.3, 0.7, z, 4.6, 2.7, 2.1, "furCream")
    .box(-0.95, 2.5, z + 1.9, 1.9, 1.15, 0.6, "eye")
    .box(-0.22, 1.1, z + 2.1, 0.44, 1.3, 0.08, "furDark")
    // румянец
    .box(-w / 2 + 0.2, 2.3, z + 0.2, 1.9, 1, 0.22, "pink").box(w / 2 - 2.1, 2.3, z + 0.2, 1.9, 1, 0.22, "pink")
    // чёлка
    .box(-1.6, h - 1.4, z, 3.2, 1.4, 0.5, "furCream").box(-0.8, h - 2.4, z, 1.6, 1, 0.45, "furCream");
  const eyes = new Model(), lids = new Model(), smile = new Model();
  for (const s of [-1, 1]) {
    const x = s * 3.35;
    eyes.box(x - 1.1, 3.6, z, 2.2, 2.8, 0.24, "eye")
      .box(x - 0.15, 5.15, z + 0.2, 0.95, 0.95, 0.12, "white", { glow: 0.5 }).box(x - 0.8, 3.95, z + 0.2, 0.5, 0.5, 0.12, "white", { glow: 0.3 });
    lids.box(x - 1.25, 4.3, z, 2.5, 0.6, 0.26, "eye");
    smile.box(x - 0.6, 5.3, z, 1.2, 0.65, 0.26, "eye").box(x - 1.3, 4.65, z, 0.75, 0.7, 0.26, "eye").box(x + 0.55, 4.65, z, 0.75, 0.7, 0.26, "eye");
  }
  const ear = new Model()
    .box(-1.9, 0, -1, 3.8, 2, 2, "fur").box(-1.35, 2, -1, 2.7, 1.4, 2, "fur").box(-0.8, 3.4, -1, 1.6, 1.3, 2, "furDark")
    .box(-1.05, 0.2, 0.9, 2.1, 1.7, 0.25, "pink").box(-0.55, 1.9, 0.9, 1.1, 1, 0.25, "pink");
  const tail = [
    new Model().box(-1.5, -1.5, -4.2, 3, 3, 4.6, "fur"),
    new Model().box(-2.4, -2.3, -5, 4.8, 4.6, 5.6, "fur"),
    new Model().box(-2.1, -2, -3, 4.2, 4, 3.4, "furCream").box(-1.2, -1.1, -4.6, 2.4, 2.2, 1.8, "furCream"),
  ].map((m) => r.mesh(m.build()));
  const fur = { head: r.mesh(head.build()), ear: r.mesh(ear.build()), open: r.mesh(eyes.build()), blink: r.mesh(lids.build()), happy: r.mesh(smile.build()) };

  /** at — где стоят ступни; size — множитель роста; tilt — отклонить назад,
   *  чтобы при виде сверху было видно лицо, а не макушку. */
  return (p: Pose, mood: Mood, at: Vec3, size = 1, tilt = 0): Draw[] => {
    const draws: Draw[] = [];
    const add = (mesh: Draw["mesh"], m: Mat, texture?: WebGLTexture) => draws.push({ mesh, at: m, texture });
    const fat = clamp(p.squash, -0.3, 0.4);
    const drop = -p.crouch * 2 - p.sit * (HIP - 2.2);
    const root = chain(move(...at), rotX(-tilt), scale(size * (1 + fat * 0.45), size * (1 - fat), size * (1 + fat * 0.45)), rotY(p.yaw), move(0, drop, 0));
    const bend = p.lean + p.crouch * 0.3;
    const torso = chain(root, move(0, HIP, 0), rotZ(p.roll), rotX(bend));
    add(wear.body, torso, cloth);

    const skull = chain(torso, move(0, BODY - 0.1, 0.3), rotX(-bend * 0.8), rotY(p.headYaw), rotX(p.headPitch), rotZ(p.headRoll));
    add(fur.head, skull);
    add(fur[mood], skull);
    for (const s of [-1, 1]) add(fur.ear, chain(skull, move(s * 3.4, HEAD_H - 0.1, 0.4), rotZ(-s * (0.16 + p.ears)), rotX(-p.ears * 0.5)));

    const reach = (s: 1 | -1, swing: number, out: number, elbow: number) => {
      const upper = chain(torso, move(s * (4 + AW / 2), BODY - 1.2, 0), rotZ(s * out), rotX(-swing - bend * 0.5));
      add(s < 0 ? wear.armR1 : wear.armL1, upper, cloth);
      add(s < 0 ? wear.armR2 : wear.armL2, chain(upper, move(0, 0.8 - AH, 0), rotX(-elbow)), cloth);
    };
    reach(-1, p.armR, p.armRz, p.elbowR);
    reach(1, p.armL, p.armLz, p.elbowL);

    const walk = (s: 1 | -1, swing: number, knee: number) => {
      const bent = p.crouch * 0.75;
      const thigh = chain(root, move(s * 2, HIP, 0), rotZ(s * p.sit * 0.16), rotX(-swing - p.sit * 1.5 - bent * 0.8));
      add(s < 0 ? wear.legR1 : wear.legL1, thigh, cloth);
      add(s < 0 ? wear.legR2 : wear.legL2, chain(thigh, move(0, -LEG / 2, 0), rotX(knee + bent)), cloth);
    };
    walk(-1, p.legR, p.kneeR);
    walk(1, p.legL, p.kneeL);

    let link = chain(torso, move(0, 1.6, -2.2), rotY(p.tail * 0.5), rotX(0.35 + p.tailUp * 0.6));
    add(tail[0], link);
    link = chain(link, move(0, 0, -3.9), rotY(p.tail * 0.6), rotX(0.3 + p.tailUp * 0.3));
    add(tail[1], link);
    add(tail[2], chain(link, move(0, 0, -4.7), rotY(p.tail * 0.7), rotX(0.3 + p.tailUp * 0.2)));
    return draws;
  };
}
/** Высота макушки над ступнями — для ника и реплики. */
export const FOX_TOP = HIP + BODY + HEAD_H + 5;
