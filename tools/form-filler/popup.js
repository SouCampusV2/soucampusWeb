/* global chrome, FILLERS */
// Читает скопированное кнопкой «Copy for the form filler», скачивает картинки
// и отдаёт всё заполнителю площадки из fillers.js.

const $ = (id) => document.getElementById(id);
const say = (title, note = "", isError = false) => {
  $("title").textContent = title;
  $("note").textContent = note;
  $("note").className = isError ? "bad" : "";
};
const line = ({ ok, text }) => {
  const li = document.createElement("li");
  li.textContent = text;
  if (!ok) li.className = "bad";
  $("log").append(li);
};

async function copied() {
  try {
    const data = JSON.parse(await navigator.clipboard.readText());
    return data?.soucampus === 1 && Object.hasOwn(FILLERS, data.platform) ? data : null;
  } catch {
    return null;
  }
}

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

async function toJpg(url, name, maxBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`picture answered ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d");
  // У JPG нет прозрачности: без подложки она станет чёрной.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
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

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const data = await copied();
  if (!data) {
    return say("Nothing to fill", "On our site open Post everywhere, pick a build and press “Copy for the form filler”. Then come back here.", true);
  }
  const filler = FILLERS[data.platform];
  if (!filler.open.test(tab?.url ?? "")) {
    return say(data.title, `Open the ${filler.label} form in this tab first.`, true);
  }
  say(data.title, `This replaces the title and text in the ${filler.label} form. You publish it yourself.`);
  const button = $("fill");
  button.disabled = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Filling… keep this window open";
    $("log").replaceChildren();
    const pictures = [];
    for (const [i, url] of data.images.slice(0, filler.maxImages).entries()) {
      try {
        pictures.push(await toJpg(url, `${data.slug}-${i + 1}.jpg`, filler.maxBytes));
      } catch (err) {
        console.warn("Картинка не скачалась:", url, err);
        line({ ok: false, text: `Picture ${i + 1} couldn't be loaded` });
      }
    }
    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        func: filler.fill,
        args: [data, toHtml(data.body), pictures],
      });
      (result ?? [{ ok: false, text: "The page didn't answer" }]).forEach(line);
      say(data.title, "Check every field, save a draft, look at it, then publish.");
    } catch (err) {
      line({ ok: false, text: String(err?.message ?? err) });
    }
    button.textContent = "Fill again";
    button.disabled = false;
  });
}

start();
