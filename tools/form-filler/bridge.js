/* global chrome */
// Мостик на нашем сайте: страница /admin/crosspost просит, расширение делает.
// Стоит на всём сайте, потому что в админку приходят и без перезагрузки, но
// отвечает только на этой странице.
//
// Вид сообщений — src/components/FormFiller.tsx.

const here = () => location.pathname.startsWith("/admin/crosspost");
const tell = (message) => window.postMessage({ from: "soucampus-filler", ...message }, location.origin);
const hello = () => tell({ type: "ready", version: chrome.runtime.getManifest().version });

window.addEventListener("message", (event) => {
  if (event.source !== window || event.origin !== location.origin || !here()) return;
  const message = event.data;
  if (message?.to !== "soucampus-filler") return;
  try {
    if (message.type === "ping") hello();
    if (message.type === "fill") {
      const port = chrome.runtime.connect({ name: "fill" });
      port.onMessage.addListener(tell);
      port.onDisconnect.addListener(() => tell({ type: "end" }));
      port.postMessage(message.jobs);
    }
  } catch {
    // Расширение обновили, а страница осталась со старым мостиком.
    tell({ type: "end", error: "The extension was updated. Reload this page." });
  }
});

if (here()) hello();
