// Закраска куска картинки перед отправкой на чужую площадку (28.12): на
// обложках стоит «Download on soucampus.online», а BuiltByBit запрещает
// рекламу в карточках. Файл на нашем сайте не меняется.

/** Прямоугольник в ДОЛЯХ картинки: подходит к ней в любом размере. */
export type Patch = { x: number; y: number; w: number; h: number; color: string };
/** Адрес картинки → что на ней закрасить. */
export type Patches = Record<string, Patch[]>;

/**
 * Цвет фона вокруг надписи: самый частый на рамке выделения. Не средний:
 * задел край плашки — среднее дало бы цвет, которого на картинке нет.
 */
export function borderColor(data: ArrayLike<number>, width: number, height: number): string {
  const counts = new Map<string, number>();
  const add = (x: number, y: number) => {
    const at = (y * width + x) * 4;
    const color = `rgb(${data[at]}, ${data[at + 1]}, ${data[at + 2]})`;
    counts.set(color, (counts.get(color) ?? 0) + 1);
  };
  for (let x = 0; x < width; x++) {
    add(x, 0);
    add(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    add(0, y);
    add(width - 1, y);
  }
  return [...counts].reduce((best, next) => (next[1] > best[1] ? next : best))[0];
}

/** Доли → пиксели, с округлением наружу: краешек буквы не останется. */
export function patchPixels({ x, y, w, h }: Omit<Patch, "color">, width: number, height: number) {
  const left = Math.max(0, Math.floor(x * width));
  const top = Math.max(0, Math.floor(y * height));
  return {
    left,
    top,
    width: Math.max(1, Math.min(width, Math.ceil((x + w) * width)) - left),
    height: Math.max(1, Math.min(height, Math.ceil((y + h) * height)) - top),
  };
}

/** ⚠️ Второй экземпляр — в tools/form-filler/run.js: расширение не видит наш код. */
export function paintPatches(ctx: CanvasRenderingContext2D, patches: Patch[], width: number, height: number): void {
  for (const patch of patches) {
    const at = patchPixels(patch, width, height);
    ctx.fillStyle = patch.color;
    ctx.fillRect(at.left, at.top, at.width, at.height);
  }
}

/** Картинка на холсте, уже закрашенная. Только в браузере. */
export async function drawPicture(url: string, patches: Patch[] = []): Promise<HTMLCanvasElement> {
  // reload: в кэше может лежать ответ на обычный <img>, без разрешения CORS.
  const res = await fetch(url, { cache: "reload" });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  // У JPG нет прозрачности — без фона она стала бы чёрной.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  paintPatches(ctx, patches, canvas.width, canvas.height);
  return canvas;
}
