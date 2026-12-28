import { workerData as w } from "node:worker_threads";

const { cells, materials, width, height, spp, pixels, next } = w;
const [SX, SY, SZ] = w.size;

// Свет как в студии: тёплый ключевой, цветной контровой сзади, слабое небо.
const LOOKS = {
  warm: { key: [3.5, 2.75, 1.95], rimA: [7, 1.3, 0.9], rimB: [1.8, 1.1, 6], sky: [0.17, 0.16, 0.3] },
  sea: { key: [2.9, 2.6, 1.8], rimA: [0.5, 2.9, 5.4], rimB: [1.2, 1.6, 6.4], sky: [0.12, 0.21, 0.3] },
  forest: { key: [3.5, 3, 1.7], rimA: [2.6, 4.6, 0.6], rimB: [0.5, 3.2, 2.6], sky: [0.16, 0.24, 0.2] },
};
const look = LOOKS[w.look] ?? LOOKS.warm;

let seed = 1;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const norm = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= SX || y >= SY || z >= SZ ? 0 : cells[x + SX * (y + SY * z)]);

// Рамка постройки и список светящихся блоков.
const lo = [SX, SY, SZ];
const hi = [0, 0, 0];
const lamps = [];
for (let z = 0; z < SZ; z++)
  for (let y = 0; y < SY; y++)
    for (let x = 0; x < SX; x++) {
      const m = at(x, y, z);
      if (!m) continue;
      [x, y, z].forEach((v, i) => {
        lo[i] = Math.min(lo[i], v);
        hi[i] = Math.max(hi[i], v + 1);
      });
      if (materials[m].glow && !(at(x + 1, y, z) && at(x - 1, y, z) && at(x, y + 1, z) && at(x, y - 1, z) && at(x, y, z + 1))) lamps.push([x, y, z, m]);
    }

const hit = { x: 0, y: 0, z: 0, m: 0, t: 0, axis: 0, side: 0 };
/** Шагает по кубикам вдоль луча до первого занятого. */
function trace(o, d, max = Infinity) {
  let t0 = 0;
  let t1 = max;
  let axis = -1;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] <= lo[i] || o[i] >= hi[i]) return false;
      continue;
    }
    let a = (lo[i] - o[i]) / d[i];
    let b = (hi[i] - o[i]) / d[i];
    if (a > b) [a, b] = [b, a];
    if (a > t0) {
      t0 = a;
      axis = i;
    }
    if (b < t1) t1 = b;
  }
  if (t0 >= t1) return false;
  let t = t0;
  const cell = [0, 1, 2].map((i) => Math.min(hi[i] - 1, Math.max(lo[i], Math.floor(o[i] + d[i] * (t + 1e-6)))));
  let [x, y, z] = cell;
  const ix = d[0] > 0 ? 1 : -1;
  const iy = d[1] > 0 ? 1 : -1;
  const iz = d[2] > 0 ? 1 : -1;
  const dx = Math.abs(1 / d[0]);
  const dy = Math.abs(1 / d[1]);
  const dz = Math.abs(1 / d[2]);
  let tx = d[0] ? (x + (ix > 0 ? 1 : 0) - o[0]) / d[0] : Infinity;
  let ty = d[1] ? (y + (iy > 0 ? 1 : 0) - o[1]) / d[1] : Infinity;
  let tz = d[2] ? (z + (iz > 0 ? 1 : 0) - o[2]) / d[2] : Infinity;
  while (t < t1 + 1e-6) {
    const m = at(x, y, z);
    if (m && axis >= 0) {
      hit.x = x;
      hit.y = y;
      hit.z = z;
      hit.m = m;
      hit.t = t;
      hit.axis = axis;
      hit.side = axis === 0 ? -ix : axis === 1 ? -iy : -iz;
      return t < max;
    }
    if (tx < ty && tx < tz) {
      t = tx;
      tx += dx;
      x += ix;
      axis = 0;
    } else if (ty < tz) {
      t = ty;
      ty += dy;
      y += iy;
      axis = 1;
    } else {
      t = tz;
      tz += dz;
      z += iz;
      axis = 2;
    }
    if (x < lo[0] || y < lo[1] || z < lo[2] || x >= hi[0] || y >= hi[1] || z >= hi[2]) return false;
  }
  return false;
}

const turn = (w.turn * Math.PI) / 180;
const flat = (deg) => [Math.cos(turn + (deg * Math.PI) / 180), Math.sin(turn + (deg * Math.PI) / 180)];
const [fx, fy] = flat(0);
const eyeDir = norm([fx, fy, 0.66]);
const [kx, ky] = flat(62);
const keyDir = norm([kx, ky, 0.95]);
const [ax, ay] = flat(-118);
const rimADir = norm([ax, ay, 0.35]);
const [bx, by] = flat(140);
const rimBDir = norm([bx, by, 0.3]);

/** Что видит луч, улетевший мимо постройки. */
function sky(d, soft) {
  const up = 0.35 + 0.65 * Math.max(0, d[2]);
  const a = Math.max(0, dot(d, rimADir)) ** 7;
  const b = Math.max(0, dot(d, rimBDir)) ** 7;
  const k = soft ? 0 : Math.max(0, dot(d, keyDir)) ** 60 * 2;
  return [0, 1, 2].map((i) => look.sky[i] * up + look.rimA[i] * a + look.rimB[i] * b + look.key[i] * k);
}

const around = (n, spread) => {
  const u = rnd() * Math.PI * 2;
  const r = Math.sqrt(rnd()) * spread;
  const s = norm(cross(Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], n));
  const t = cross(n, s);
  const [p, q, h] = [r * Math.cos(u), r * Math.sin(u), Math.sqrt(Math.max(0, 1 - r * r))];
  return [0, 1, 2].map((i) => s[i] * p + t[i] * q + n[i] * h);
};

const noise = (x, y, z) => {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2147483647);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

const BEVEL = 0.11;
function radiance(o, d) {
  const sum = [0, 0, 0];
  let through = [1, 1, 1];
  let alpha = 1;
  let mirror = true;
  for (let depth = 0; depth < 4; depth++) {
    if (!trace(o, d)) {
      if (depth === 0) return [0, 0, 0, 0];
      const s = sky(d, !mirror);
      for (let i = 0; i < 3; i++) sum[i] += through[i] * s[i];
      break;
    }
    const { x, y, z, m, t, axis, side } = hit;
    const mat = materials[m];
    const p = [0, 1, 2].map((i) => o[i] + d[i] * t);
    if (mat.glow && (mirror || depth === 0)) for (let i = 0; i < 3; i++) sum[i] += through[i] * mat.rgb[i] * mat.glow;
    const face = [0, 0, 0];
    face[axis] = side;
    // Фаска: у открытого ребра нормаль заваливается к соседней грани,
    // и ребро ловит блик, как у настоящей пластиковой модели.
    const n = [...face];
    const cell = [x, y, z];
    for (let i = 0; i < 3; i++) {
      if (i === axis) continue;
      const f = p[i] - cell[i];
      const dir = f < BEVEL ? -1 : f > 1 - BEVEL ? 1 : 0;
      if (!dir) continue;
      const c = [...cell];
      c[i] += dir;
      if (!at(c[0], c[1], c[2])) n[i] += dir * (1 - (dir < 0 ? f : 1 - f) / BEVEL) * 0.9;
    }
    const nn = norm(n);
    const from = [0, 1, 2].map((i) => p[i] + face[i] * 1e-4);
    // Плоская текстура: крупные пиксели 4 на 4, разброс небольшой.
    const q = [0, 1, 2].map((i) => Math.floor((i === axis ? cell[i] + 0.5 : p[i]) * 4));
    const shade = 1 + ((noise(q[0], q[1], q[2]) - 0.5) * 0.16 + (noise(x + 900, y, z) - 0.5) * 0.14) * mat.grain;
    if (mat.gloss && rnd() < mat.gloss) {
      const k = 2 * dot(d, nn);
      d = norm([0, 1, 2].map((i) => d[i] - nn[i] * k + (rnd() - 0.5) * 0.04));
      if (d[axis] * side <= 0) break;
      o = from;
      mirror = true;
      continue;
    }
    through = through.map((v, i) => v * mat.rgb[i] * shade);
    mirror = false;
    // Ключевой свет с большим диском: тени мягкие.
    const l = around(keyDir, 0.13);
    const cos = dot(nn, l);
    if (cos > 0 && l[axis] * side > 0 && !trace(from, l)) for (let i = 0; i < 3; i++) sum[i] += through[i] * look.key[i] * cos * 0.8;
    if (lamps.length) {
      const lamp = lamps[Math.floor(rnd() * lamps.length)];
      const to = [lamp[0] + rnd() - p[0], lamp[1] + rnd() - p[1], lamp[2] + rnd() - p[2]];
      const dist = Math.hypot(to[0], to[1], to[2]);
      if (dist < 14 && dist > 0.6) {
        const ld = to.map((v) => v / dist);
        const lc = dot(nn, ld);
        const self = x === lamp[0] && y === lamp[1] && z === lamp[2];
        if (!self && lc > 0 && ld[axis] * side > 0 && trace(from, ld, dist + 1) && hit.x === lamp[0] && hit.y === lamp[1] && hit.z === lamp[2]) {
          const lm = materials[lamp[3]];
          const power = Math.min(6, (lc * lamps.length * lm.glow * 0.5) / (dist * dist + 1));
          for (let i = 0; i < 3; i++) sum[i] += through[i] * lm.rgb[i] * power;
        }
      }
    }
    o = from;
    d = around(nn, 1);
    if (d[axis] * side <= 0) d[axis] = -d[axis];
    alpha = 1;
  }
  // Ограничение ярких точек, чтобы не было «светлячков».
  return [Math.min(sum[0], 9), Math.min(sum[1], 9), Math.min(sum[2], 9), alpha];
}

// Камера: длинный объектив издалека, постройка вписана в кадр.
const center = lo.map((v, i) => (v + hi[i]) / 2);
const back = eyeDir;
const right = norm(cross([0, 0, 1], back));
const up = cross(back, right);
const reach = [0, 0];
for (let c = 0; c < 8; c++) {
  const v = [0, 1, 2].map((i) => (c & (1 << i) ? hi[i] : lo[i]) - center[i]);
  reach[0] = Math.max(reach[0], Math.abs(dot(v, right)));
  reach[1] = Math.max(reach[1], Math.abs(dot(v, up)));
}
const dist = Math.max(reach[0], reach[1]) * 5;
const half = Math.max(reach[0], (reach[1] * width) / height) * (1.09 / w.zoom);
const eye = center.map((v, i) => v + back[i] * dist);
const lens = reach[0] * 0.075 * w.blur;
// Резкость на верхней ближней части постройки, край подставки уходит в размытие.
const focus = dist - dot([0, 1, 2].map((i) => (i === 2 ? (hi[2] - lo[2]) * 0.12 : back[i] * reach[0] * 0.12)), back);

for (let row = Atomics.add(next, 0, 1); row < height; row = Atomics.add(next, 0, 1)) {
  seed = row * 7919 + 13;
  for (let col = 0; col < width; col++) {
    const total = [0, 0, 0, 0];
    for (let s = 0; s < spp; s++) {
      const u = (((col + rnd()) / width) * 2 - 1) * half;
      const v = ((1 - ((row + rnd()) / height) * 2) * half * height) / width;
      const target = [0, 1, 2].map((i) => center[i] + right[i] * u + up[i] * v);
      const ray = norm(target.map((c, i) => c - eye[i]));
      const k = focus / -dot(ray, back);
      const spot = eye.map((c, i) => c + ray[i] * k);
      const r = Math.sqrt(rnd()) * lens;
      const a = rnd() * Math.PI * 2;
      const o = eye.map((c, i) => c + right[i] * Math.cos(a) * r + up[i] * Math.sin(a) * r);
      const c = radiance(o, norm(spot.map((p, i) => p - o[i])));
      for (let i = 0; i < 4; i++) total[i] += c[i];
    }
    for (let i = 0; i < 4; i++) pixels[(row * width + col) * 4 + i] = total[i] / spp;
  }
}
