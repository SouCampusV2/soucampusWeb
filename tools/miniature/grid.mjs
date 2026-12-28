// Сетка кубиков, общая для всех потоков рендера. 0 — пусто, остальное — номер
// материала. z смотрит вверх.

export class Grid {
  constructor(sx, sy, sz) {
    Object.assign(this, { sx, sy, sz });
    this.cells = new Uint8Array(new SharedArrayBuffer(sx * sy * sz));
    this.materials = [null];
    this.ids = new Map();
  }
  /** Номер материала. glow — сколько света даёт, gloss — доля зеркала (вода, стекло). */
  mat(hex, { glow = 0, gloss = 0, grain = 1 } = {}) {
    const key = `${hex}/${glow}/${gloss}/${grain}`;
    if (!this.ids.has(key)) {
      if (this.materials.length > 255) return 1;
      const rgb = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
      this.materials.push({ rgb, glow, gloss, grain });
      this.ids.set(key, this.materials.length - 1);
    }
    return this.ids.get(key);
  }
  inside(x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz;
  }
  get(x, y, z) {
    return this.inside(x, y, z) ? this.cells[x + this.sx * (y + this.sy * z)] : 0;
  }
  put(x, y, z, m) {
    if (this.inside(x, y, z)) this.cells[x + this.sx * (y + this.sy * z)] = m;
  }
  box(x0, x1, y0, y1, z0, z1, m) {
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.put(x, y, z, m);
  }
}

export const hash = (x, y = 0, z = 0) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

export const smooth = (x, y) => {
  const [xi, yi] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - xi, y - yi].map((t) => t * t * (3 - 2 * t));
  const a = hash(xi, yi) * (1 - fx) + hash(xi + 1, yi) * fx;
  return a * (1 - fy) + (hash(xi, yi + 1) * (1 - fx) + hash(xi + 1, yi + 1) * fx) * fy;
};
