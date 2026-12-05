import Link from "next/link";
import { DISCORD_INVITE } from "@/lib/site";

// Подсказка у бесплатной карты (06.12, просьба владельца): бесплатное —
// только участникам Discord-сервера с привязанным аккаунтом. Раньше человек
// узнавал об этом, только нажав кнопку (403 → Settings). Одна на страницу
// карты и корзину, чтобы текст не разъехался.
//
// «До 10 минут» — слова владельца: сайт видит участие почти сразу (Check
// again — мгновенно, бот сверяет раз в 2 минуты), но на сервере есть своя
// проверка Discord, и обещать «сразу» нельзя.
//
// Правило решает сервер (discord-access.ts, замки в /api/checkout и
// /api/download) — эта надпись только объясняет.
export function FreeMapsDiscordNote({ className = "" }: { className?: string }) {
  const link = "underline underline-offset-2 hover:text-zinc-950 dark:hover:text-zinc-50";
  return (
    <p className={`text-xs leading-relaxed text-zinc-600 dark:text-zinc-300 ${className}`}>
      Free maps are for members of our Discord server.{" "}
      <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className={link}>
        Join the server
      </a>
      , then connect Discord in{" "}
      <Link href="/settings#discord" className={link}>
        Settings
      </Link>
      . Access can take up to 10 minutes to show up.
    </p>
  );
}
