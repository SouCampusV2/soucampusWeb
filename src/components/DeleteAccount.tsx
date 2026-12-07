"use client";

import { useState } from "react";
import { BUTTON_PILL, DANGER_COLORS } from "@/components/Button";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { createSupabaseBrowser } from "@/lib/supabase-browser";
import { DELETE_WORD, isDeleteWord } from "@/lib/account-delete";

// Блок «Delete account» в /settings (07.12). Решает и удаляет сервер —
// /api/account/delete; здесь только окно и слово. Проверка слова в браузере —
// удобство (сразу видно опечатку), запрет стоит на сервере (INVARIANTS п. 3).

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reauth, setReauth] = useState(false);

  function close() {
    if (pending) return;
    setOpen(false);
    setWord("");
    setError(null);
  }

  async function signOut() {
    await createSupabaseBrowser().auth.signOut().catch(() => {});
  }

  async function confirm() {
    if (reauth) {
      await signOut();
      window.location.assign("/login?next=/settings%23delete-account");
      return;
    }
    if (!isDeleteWord(word)) {
      setError(`Type ${DELETE_WORD} in capital letters to confirm.`);
      return;
    }
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: word }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; reauth?: boolean };
      if (res.ok && data.ok) {
        // Аккаунта уже нет — cookie сессии больше ничего не открывает,
        // но убрать её из браузера всё равно надо.
        await signOut();
        window.location.assign("/");
        return;
      }
      if (data.reauth) setReauth(true);
      setError(data.error ?? "Something went wrong. Try again in a minute.");
    } catch {
      setError("Network error. Check your connection and try again.");
    }
    setPending(false);
  }

  return (
    <section
      id="delete-account"
      className="scroll-mt-28 rounded-3xl border border-zinc-200 bg-[#fbfbff] p-6 dark:border-zinc-800 dark:bg-zinc-950 sm:p-8"
    >
      <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">Delete account</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        Deletes your profile, reviews, comments and notifications for good. Your
        maps leave the marketplace; people who already got them keep their
        downloads. Order records stay without your account, because we have to
        keep them for accounting.
      </p>
      <div className="mt-5">
        {/* Компактная пилюля, как «Check again» в карточке Discord выше:
            действие внутри карточки, а не главное действие страницы
            (DESIGN.md → «Кнопки: две высоты»). Красная — по просьбе
            владельца 07.12: опасное действие видно цветом сразу. */}
        <button type="button" onClick={() => setOpen(true)} className={`${BUTTON_PILL} ${DANGER_COLORS.solid}`}>
          Delete account
        </button>
      </div>

      <ConfirmDialog
        open={open}
        title="Delete your account?"
        description="This can't be undone. Purchases and downloads tied to this account will be gone for you."
        confirmLabel={reauth ? "Sign in again" : "Delete account"}
        cancelLabel="Keep my account"
        danger={!reauth}
        pending={pending}
        error={error}
        onConfirm={confirm}
        onCancel={close}
      >
        {!reauth && (
          <label className="mt-4 block text-sm text-zinc-700 dark:text-zinc-300">
            Type <span className="font-semibold">{DELETE_WORD}</span> to confirm
            <input
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              spellCheck={false}
              className="mt-2 block w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-zinc-950 outline-none focus:border-orange-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            />
          </label>
        )}
      </ConfirmDialog>
    </section>
  );
}
