/* global chrome, importScripts, FILLERS, fillTab, inPage */
// Автооткрытие: по просьбе страницы /admin/crosspost открывает форму каждой
// площадки, ждёт её и заполняет. Публикует только человек.

importScripts("fillers.js", "run.js");

const WAIT_MS = 120_000;
let busy = false;

chrome.runtime.onConnect.addListener((port) => {
  let open = true;
  port.onDisconnect.addListener(() => (open = false));
  // Страницу могли закрыть: формы всё равно дозаполняем.
  const send = (message) => open && port.postMessage(message);
  port.onMessage.addListener(async (jobs) => {
    if (busy) return send({ type: "end", error: "Still filling the previous forms." });
    busy = true;
    try {
      for (const job of jobs) {
        const platform = job?.data?.platform;
        if (!Object.hasOwn(FILLERS, platform)) continue;
        const line = (entry) => send({ type: "line", platform, ...entry });
        const status = (text) => send({ type: "status", platform, text });
        // Адрес черновика отдаём сразу: сорвётся заполнение — второй не заведём.
        const found = (url) => send({ type: "form", platform, url });
        try {
          await runJob(job, line, status, found);
        } catch (err) {
          line({ ok: false, text: String(err?.message ?? err) });
        }
        send({ type: "done", platform });
      }
      // Возвращаемся к отчёту.
      await chrome.tabs.update(port.sender.tab.id, { active: true }).catch(() => {});
    } finally {
      busy = false;
      send({ type: "end" });
    }
  });
});

async function runJob({ url, data }, line, status, found) {
  const filler = FILLERS[data.platform];
  if (!filler.start.test(url)) throw new Error("This address isn't a form we know.");
  status("Opening the form…");
  // Вкладка на виду: в фоновой Chrome притормаживает чужие скрипты.
  const { id } = await chrome.tabs.create({ url, active: true });
  if (filler.createAt?.test(url)) {
    await waitFor(id, filler.createAt, filler.createReady, filler, status);
    const report = await inPage(id, filler.create, [data]);
    report?.forEach(line);
  }
  found(await waitFor(id, filler.open, filler.ready, filler, status));
  status("Filling…");
  await fillTab(id, data, line);
}

async function waitFor(tabId, address, ready, filler, status) {
  const { label } = filler;
  for (const started = Date.now(); Date.now() - started < WAIT_MS; ) {
    const tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) throw new Error("The tab was closed.");
    // Страница ещё грузится или просит войти: скрипт туда не попадёт, ждём.
    if (address.test(tab.url ?? "") && (await inPage(tabId, ready).catch(() => false))) return tab.url;
    // Промежуточная страница: идём по её ссылке, но только на саму форму.
    if (filler.passAt?.test(tab.url ?? "")) {
      const next = await inPage(tabId, filler.passLink).catch(() => null);
      if (next && filler.start.test(next)) await chrome.tabs.update(tabId, { url: next });
    }
    if (Date.now() - started > 8000) status(`Waiting for the form. If ${label} asks you to log in or shows a message, look at its tab.`);
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(`The form didn't open. Log in to ${label} in this browser and try again.`);
}
