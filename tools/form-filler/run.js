/* global chrome, FILLERS */
// Общее для окошка (popup.js) и автооткрытия (background.js).

/** Запасной путь, если редактор площадки не разобрал BBCode сам. */
function toHtml(body) {
  const escaped = body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return escaped
    .replace(/\[(\/?)(b|i|s)\]/g, "<$1$2>")
    .replace(/\[url=(https:[^\]]+)\](.*?)\[\/url\]/g, '<a href="$1">$2</a>')
    .replace(/\[img\](https:.*?)\[\/img\]/g, '<img src="$1">')
    .replace(/\[list(=1)?\]([\s\S]*?)\[\/list\]\n?/g, (_, ordered, items) => {
      const tag = ordered ? "ol" : "ul";
      const list = items.split("[*]").slice(1).map((item) => `<li>${item.trim()}</li>`);
      return `<${tag}>${list.join("")}</${tag}>`;
    })
    .replace(/\n/g, "<br>");
}

/** Копия paintPatches из src/lib/picture-patches.ts, одинаковость держит тест. */
function paintPatches(ctx, patches, width, height) {
  for (const { x, y, w, h, color } of patches) {
    const left = Math.max(0, Math.floor(x * width));
    const top = Math.max(0, Math.floor(y * height));
    ctx.fillStyle = color;
    ctx.fillRect(
      left,
      top,
      Math.max(1, Math.min(width, Math.ceil((x + w) * width)) - left),
      Math.max(1, Math.min(height, Math.ceil((y + h) * height)) - top),
    );
  }
}

/** side — вырезать из середины квадрат такой стороны (значок товара). */
async function toJpg(url, name, maxBytes, patches = [], side) {
  const res = await fetch(url, { credentials: "omit" });
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  const original = await createImageBitmap(await res.blob());
  // Сначала закраска в полном размере, потом обрезка значка.
  const bitmap = new OffscreenCanvas(original.width, original.height);
  const paint = bitmap.getContext("2d");
  paint.drawImage(original, 0, 0);
  paintPatches(paint, patches, bitmap.width, bitmap.height);
  const cut = side ? Math.min(bitmap.width, bitmap.height) : 0;
  const [w, h] = side ? [cut, cut] : [bitmap.width, bitmap.height];
  const canvas = new OffscreenCanvas(side ?? w, side ?? h);
  const ctx = canvas.getContext("2d");
  // У JPG нет прозрачности: без подложки она станет чёрной.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, (bitmap.width - w) / 2, (bitmap.height - h) / 2, w, h, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.92, 0.8, 0.6]) {
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
    if (blob.size > maxBytes) continue;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return { name, base64: btoa(binary) };
  }
  throw new Error("picture is too big");
}

/** Скачивает картинки и отдаёт всё заполнителю площадки. line — строка отчёта. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- берут popup.js и background.js
async function fillTab(tabId, data, line) {
  const filler = FILLERS[data.platform];
  const all = data.images
    .map((url, i) => ({ url, patches: data.patches?.[i] ?? [] }))
    .filter(({ url }) => url.startsWith("https://"))
    .slice(0, filler.maxImages);
  const pictures = [];
  for (const [i, { url, patches }] of all.entries()) {
    try {
      pictures.push(await toJpg(url, `${data.slug}-${i + 1}.jpg`, filler.maxBytes, patches));
    } catch (err) {
      console.warn("Картинка не скачалась:", url, err);
      line({ ok: false, text: `Picture ${i + 1} couldn't be loaded` });
    }
  }
  const icon =
    filler.icon && all.length
      ? await toJpg(all[0].url, `${data.slug}-icon.jpg`, filler.maxBytes, all[0].patches, 512).catch(() => null)
      : null;
  const report = await inPage(tabId, filler.fill, [data, toHtml(data.body), pictures, icon]);
  (report ?? [{ ok: false, text: "The page didn't answer" }]).forEach(line);
}

/** Выполняет функцию внутри страницы и возвращает её ответ. */
async function inPage(tabId, func, args = []) {
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, world: "MAIN", func, args });
  return result;
}
