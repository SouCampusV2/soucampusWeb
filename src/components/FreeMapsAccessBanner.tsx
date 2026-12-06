import Link from "next/link";
import { Warning } from "@phosphor-icons/react/dist/ssr";
import { DISCORD_INVITE } from "@/lib/site";
import type { DiscordAccess } from "@/lib/discord-access";

// Плашка в «My purchases» у того, кто взял бесплатные карты, но сейчас
// скачать их не может (07.12, владелец: «скачал и вышел с сервера — а
// карта у него в скачанных, нужно предупреждение»).
//
// Причина у каждого своя, и текст — под неё: не привязан Discord, привязан,
// но не на сервере, или ещё не проверяли. Общая фраза «нужен Discord»
// оставляла бы человека гадать, чего именно ему не хватает.
//
// Правило решает /api/download (canGetFreeMaps); здесь только объяснение.
// null — доступ есть, говорить нечего.
export function FreeMapsAccessBanner({ access }: { access: DiscordAccess }) {
  if (access.linked && access.inGuild === true) return null;
  const reason = !access.linked
    ? "Connect your Discord in Settings to download them."
    : access.inGuild === false
      ? "Your Discord is connected, but you're not on our server anymore. Join it again to download them."
      : "We haven't checked your Discord yet. Open Settings and press Check again.";

  const link = "font-semibold underline underline-offset-2 hover:text-orange-950 dark:hover:text-orange-50";
  return (
    <div className="mt-10 flex gap-2.5 rounded-2xl bg-orange-50 px-4 py-3 text-sm text-orange-800 dark:bg-orange-950/40 dark:text-orange-200">
      <Warning size={18} weight="fill" className="mt-0.5 shrink-0" />
      <p>
        Free maps download only for members of our Discord server. {reason}{" "}
        <a href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" className={link}>
          Join the server
        </a>
        {" · "}
        <Link href="/settings#discord" className={link}>
          Settings
        </Link>
        . Access can take up to 10 minutes to show up. Maps you paid for aren&apos;t affected.
      </p>
    </div>
  );
}
