// Проверка входа /api/discord/members снаружи — так, как его зовёт бот.
//
//   DISCORD_BRIDGE_SECRET=… node scripts/check-discord-members.mjs <адрес сайта> [--full] [ID ...]
//
// Секрет — то же значение, что в Vercel. В git и в чат его не писать:
// задать переменной только на время команды.
//
// Что делает:
//   1. запрос без подписи → ждём 404 (вход не выдаёт себя);
//   2. подписанный запрос → ждём 200 и { ok, linked }.
// По умолчанию — mode "event" (два ID «вошли»): трогает только эти ID.
// --full шлёт mode "full": ВСЕ остальные строки discord_members станут
// in_guild = false. На preview это снимет и твою зелёную плашку — вернёт
// «Check again» в Settings. На проде --full не запускать: это делает бот.
// Свой Discord ID можно дописать аргументом — тогда он будет в linked.
import { createHmac } from "node:crypto";

const args = process.argv.slice(2);
const base = args.find((a) => a.startsWith("http"));
const full = args.includes("--full");
const extraIds = args.filter((a) => /^[0-9]{17,20}$/.test(a));
const secret = process.env.DISCORD_BRIDGE_SECRET ?? "";
const guildId = process.env.DISCORD_GUILD_ID || "1196455838987063347";

if (!base || !secret) {
  console.error("Нужно: DISCORD_BRIDGE_SECRET=… node scripts/check-discord-members.mjs https://… [--full] [ID ...]");
  process.exit(2);
}

const url = new URL("/api/discord/members", base).toString();
const ids = ["100000000000000001", "100000000000000002", ...extraIds];
const body = JSON.stringify(
  full
    ? { guildId, mode: "full", memberIds: ids }
    : { guildId, mode: "event", members: ids.map((discordId) => ({ discordId, inGuild: true })) }
);

let failed = false;
const check = (ok, label, detail) => {
  console.log(`${ok ? "✓" : "✗"} ${label}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failed = true;
};

const unsigned = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
check(unsigned.status === 404, "без подписи → 404", `ответ ${unsigned.status}`);

const timestamp = String(Math.floor(Date.now() / 1000));
const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
const signed = await fetch(url, {
  method: "POST",
  headers: { "content-type": "application/json", "x-bocampus-timestamp": timestamp, "x-bocampus-signature": signature },
  body,
});
const text = await signed.text();
let json = null;
try {
  json = JSON.parse(text);
} catch {}
check(
  signed.status === 200 && json?.ok === true && Array.isArray(json.linked),
  `подписанный ${full ? "full" : "event"} → 200 и linked`,
  `ответ ${signed.status} ${text.slice(0, 200)}`
);

process.exit(failed ? 1 : 0);
