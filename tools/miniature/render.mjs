// Рендер миниатюры: node tools/miniature/render.mjs <сцена|файл.schem> <куда.webp> [--spp 96] [--width 1100] [--turn 45]
// Трассировка путей на процессоре, без Blender и видеокарты. Фон прозрачный.
import os from "node:os";
import { Worker } from "node:worker_threads";
import sharp from "sharp";
import { SCENES } from "./scenes.mjs";
import { loadSchem } from "./schem.mjs";

const [name, out, ...rest] = process.argv.slice(2);
if (!name || !out) throw new Error("Нужны сцена (или .schem) и путь к картинке");
const opt = (key, fallback) => (rest.includes(`--${key}`) ? rest[rest.indexOf(`--${key}`) + 1] : fallback);
const width = Number(opt("width", 1100));
const height = Math.round(width * Number(opt("ratio", 1.1)));
const spp = Number(opt("spp", 96));
const scene = name.endsWith(".schem") ? { grid: loadSchem(name), look: opt("look", "warm") } : SCENES[name]();
const { grid, look } = scene;

// Низкий приоритет и два свободных ядра: компьютером можно пользоваться.
os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL);
const threads = Math.max(1, Math.min(6, os.cpus().length - 2));
const pixels = new Float32Array(new SharedArrayBuffer(width * height * 16));
const next = new Int32Array(new SharedArrayBuffer(4));
const started = Date.now();
await Promise.all(
  Array.from({ length: threads }, () =>
    new Promise((done, fail) => {
      const worker = new Worker(new URL("./worker.mjs", import.meta.url), {
        workerData: { size: [grid.sx, grid.sy, grid.sz], cells: grid.cells, materials: grid.materials, look, width, height, spp, pixels, next, turn: Number(opt("turn", 45)), zoom: Number(opt("zoom", 1)), blur: Number(opt("blur", 1)) },
      });
      worker.on("error", fail);
      worker.on("exit", (code) => (code ? fail(new Error(`поток упал: ${code}`)) : done()));
    }),
  ),
);

// Плёночная кривая (ACES) и sRGB. Цвет хранится умноженным на прозрачность.
const film = (v) => Math.min(1, Math.max(0, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)));
const bytes = Buffer.alloc(width * height * 4);
for (let i = 0; i < width * height; i++) {
  const a = pixels[i * 4 + 3];
  for (let c = 0; c < 3; c++) bytes[i * 4 + c] = a ? Math.round(film(pixels[i * 4 + c] / a) ** (1 / 2.2) * 255) : 0;
  bytes[i * 4 + 3] = Math.round(a * 255);
}
// Пустые края срезаются: в секции картинка стоит по своим границам.
const picture = sharp(await sharp(bytes, { raw: { width, height, channels: 4 } }).trim({ background: "#00000000", threshold: 3 }).png().toBuffer());
await (out.endsWith(".png") ? picture.png() : picture.webp({ quality: 90, alphaQuality: 95 })).toFile(out);
console.log(`${name}: ${grid.sx}x${grid.sy}x${grid.sz}, ${width}x${height}, ${spp} лучей, ${((Date.now() - started) / 1000).toFixed(0)} с`);
