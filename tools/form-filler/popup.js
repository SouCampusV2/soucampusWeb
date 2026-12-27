/* global chrome, FILLERS, fillTab */
// Запасной путь: форма уже открыта руками, а данные скопированы кнопкой
// «Copy for the form filler». Главный путь — background.js.

const $ = (id) => document.getElementById(id);
const say = (title, note = "", isError = false) => {
  $("title").textContent = title;
  $("note").textContent = note;
  $("note").className = isError ? "bad" : "";
};
const line = ({ ok, text }) => {
  const li = document.createElement("li");
  li.textContent = text;
  if (ok === false) li.className = "bad";
  if (ok === null) li.className = "todo";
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
  say(data.title, `This replaces what is typed in the ${filler.label} form. You publish it yourself.`);
  const button = $("fill");
  button.disabled = false;
  button.addEventListener("click", async () => {
    button.disabled = true;
    button.textContent = "Filling… keep this window open";
    $("log").replaceChildren();
    try {
      await fillTab(tab.id, data, line);
      say(data.title, "Check every field, save a draft, look at it, then publish.");
    } catch (err) {
      line({ ok: false, text: String(err?.message ?? err) });
    }
    button.textContent = "Fill again";
    button.disabled = false;
  });
}

start();
