"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowSquareOut, ArrowsClockwise, Check, CheckCircle, DiscordLogo, Warning } from "@phosphor-icons/react";
import { BUTTON_COLORS, BUTTON_PILL, NEW_TAB } from "@/components/Button";
import { createSupabaseBrowser } from "@/lib/supabase-browser";
import { DISCORD_INVITE } from "@/lib/site";
import type { DiscordAccess } from "@/lib/discord-access";

// Блок Discord в /settings (04.12).
//
// Привязку делает Supabase Auth (linkIdentity) — это форма Auth, а не
// запись в наши таблицы, поэтому она идёт из браузера (INVARIANTS п. 1).
// Участие на сервере проверяет и записывает сервер в /auth/callback.
//
// Право на бесплатные карты отсюда не выдаётся и не отнимается: этот блок
// показывает состояние и ведёт к действиям. Замки — в /api/checkout и
// /api/download.

/** Код из адреса после возврата — что показать человеку. */
export type DiscordNotice =
  | "required"
  | "ok"
  | "not_member"
  | "taken"
  | "cancelled"
  | "check_failed";

const NOTICES: Record<DiscordNotice, { tone: "good" | "warn" | "bad"; text: string }> = {
  required: { tone: "warn", text: "Free maps are for members of our Discord server. Connect your Discord and join the server to get them." },
  ok: { tone: "good", text: "Discord connected and you're on the server. Free maps are unlocked." },
  not_member: { tone: "warn", text: "Discord connected, but you're not on our server yet. Join it, then check again." },
  taken: { tone: "bad", text: "This Discord account is already connected to another account on the site. One Discord, one account." },
  cancelled: { tone: "warn", text: "Discord wasn't connected. Try again when you're ready." },
  check_failed: { tone: "bad", text: "We couldn't ask Discord whether you're on the server. Try checking again in a minute." },
};

const TONE = {
  good: "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-300",
  warn: "bg-orange-50 text-orange-800 dark:bg-orange-950/40 dark:text-orange-200",
  bad: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
};

export function DiscordConnect({
  access,
  notice,
  scopes,
}: {
  /** null — сервер не смог прочитать состояние. */
  access: DiscordAccess | null;
  notice: DiscordNotice | null;
  scopes: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<null | "connect" | "check" | "disconnect">(null);
  const [error, setError] = useState<string | null>(null);

  // Возврат — в наш колбэк с меткой via=discord: там ключ Discord
  // обменивается на ответ «на сервере ли он».
  //
  // ⚠️ Адрес обязан быть в списке разрешённых Supabase (маска
  // /auth/callback** — та же, что у входа через Google).
  const redirectTo = () => `${window.location.origin}/auth/callback?via=discord`;

  async function connect() {
    setPending("connect");
    setError(null);
    const { error } = await createSupabaseBrowser().auth.linkIdentity({
      provider: "discord",
      options: { redirectTo: redirectTo(), scopes },
    });
    if (error) {
      setPending(null);
      // Текст Supabase показываем как есть: «Manual linking is disabled»,
      // «Unsupported provider» и подобное — это настройки проекта, и без
      // точной причины их не найти (04.12, первая проверка на preview).
      setError(`Couldn't reach Discord: ${error.message}`);
    }
  }

  // «Проверить снова» — тот же вход через Discord: он вернёт свежий ключ,
  // а Discord, раз доступ уже дан, второй раз не спрашивает (prompt=none).
  async function check() {
    setPending("check");
    setError(null);
    const { error } = await createSupabaseBrowser().auth.signInWithOAuth({
      provider: "discord",
      options: { redirectTo: redirectTo(), scopes, queryParams: { prompt: "none" } },
    });
    if (error) {
      setPending(null);
      // Текст Supabase показываем как есть: «Manual linking is disabled»,
      // «Unsupported provider» и подобное — это настройки проекта, и без
      // точной причины их не найти (04.12, первая проверка на preview).
      setError(`Couldn't reach Discord: ${error.message}`);
    }
  }

  async function disconnect() {
    setPending("disconnect");
    setError(null);
    const supabase = createSupabaseBrowser();
    const { data, error } = await supabase.auth.getUserIdentities();
    const identity = data?.identities.find((i) => i.provider === "discord");
    if (error || !identity) {
      setPending(null);
      setError("Couldn't find the connected Discord. Reload the page and try again.");
      return;
    }
    const { error: unlinkError } = await supabase.auth.unlinkIdentity(identity);
    setPending(null);
    if (unlinkError) {
      setError(unlinkError.message);
      return;
    }
    router.replace("/settings#discord");
    router.refresh();
  }

  const shown = notice ? NOTICES[notice] : null;

  return (
    <section
      id="discord"
      className="scroll-mt-28 rounded-3xl border border-zinc-200 bg-[#fbfbff] p-6 dark:border-zinc-800 dark:bg-zinc-950 sm:p-8"
    >
      <div className="flex items-center gap-3">
        <DiscordLogo size={28} weight="fill" className="shrink-0 text-[#5865F2]" aria-hidden />
        <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Discord</h2>
      </div>
      <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
        Free maps are for members of our Discord server. Paid maps don&apos;t
        need it.
      </p>

      {/* Что ждёт человека — заранее, тремя шагами (04.12, владелец:
          «надо объяснить, чтобы человек понимал»). Сделанный шаг
          отмечается галочкой, так видно, на каком он сейчас. */}
      <ol className="mt-4 space-y-2 text-sm">
        {[
          {
            done: !!access?.linked,
            text: "Connect your Discord account. Discord asks you to allow it, then sends you back here.",
          },
          {
            done: access?.inGuild === true,
            text: "Join our Discord server, if you're not there yet. The button appears here after step 1.",
          },
          {
            done: access?.inGuild === true,
            text: "Press Check again. We ask Discord once more, and every free map unlocks.",
          },
        ].map((step, i) => (
          <li key={i} className="flex items-start gap-3">
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                step.done
                  ? "bg-lime-500 text-zinc-950 dark:bg-lime-400"
                  : "bg-zinc-950/[0.07] text-zinc-700 dark:bg-zinc-50/[0.1] dark:text-zinc-200"
              }`}
            >
              {step.done ? <Check size={14} weight="bold" aria-label="Done" /> : i + 1}
            </span>
            <span className={`pt-0.5 ${step.done ? "text-zinc-500 line-through decoration-zinc-400/60 dark:text-zinc-500" : "text-zinc-700 dark:text-zinc-300"}`}>
              {step.text}
            </span>
          </li>
        ))}
      </ol>

      {shown && (
        <p className={`mt-4 rounded-2xl px-4 py-3 text-sm ${TONE[shown.tone]}`}>{shown.text}</p>
      )}

      <div className="mt-5">
        {!access ? (
          <p className="text-sm text-red-600 dark:text-red-400">
            We couldn&apos;t load your Discord status. Reload the page in a moment.
          </p>
        ) : !access.linked ? (
          <button
            type="button"
            onClick={connect}
            disabled={pending !== null}
            className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}
          >
            {pending === "connect" ? "Opening Discord…" : "Connect Discord"}
            <DiscordLogo size={16} weight="fill" />
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {access.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={access.avatarUrl} alt="" className="h-12 w-12 rounded-full" referrerPolicy="no-referrer" />
            ) : (
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#5865F2] text-white">
                <DiscordLogo size={24} weight="fill" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-zinc-950 dark:text-zinc-50">
                {access.username ?? "Discord account"}
              </p>
              {access.inGuild ? (
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-lime-700 dark:text-lime-400">
                  <CheckCircle size={16} weight="fill" aria-hidden />
                  On the server · free maps unlocked
                </p>
              ) : (
                <p className="mt-0.5 flex items-center gap-1.5 text-sm text-orange-700 dark:text-orange-300">
                  <Warning size={16} weight="fill" aria-hidden />
                  {access.inGuild === false ? "Not on our server yet" : "Not checked yet"}
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!access.inGuild && (
                <a href={DISCORD_INVITE} {...NEW_TAB} className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
                  Join the server
                  <ArrowSquareOut size={16} weight="bold" />
                </a>
              )}
              <button
                type="button"
                onClick={check}
                disabled={pending !== null}
                className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}
              >
                {pending === "check" ? "Checking…" : access.inGuild ? "Check again" : "I joined, check again"}
                <ArrowsClockwise size={16} weight="bold" />
              </button>
              <button
                type="button"
                onClick={disconnect}
                disabled={pending !== null}
                className={`${BUTTON_PILL} text-zinc-600 hover:bg-zinc-950/[0.05] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-50/[0.06] dark:hover:text-zinc-50`}
              >
                {pending === "disconnect" ? "Disconnecting…" : "Disconnect"}
              </button>
            </div>
          </div>
        )}
        {error && <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </section>
  );
}
