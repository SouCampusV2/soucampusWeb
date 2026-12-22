"use client";

import { useRef, useState } from "react";
import { useRefresh } from "@/lib/useRefresh";
import { useDismiss } from "@/lib/useDismiss";
import Link from "next/link";
import { ArrowSquareOut, DotsThree, EyeSlash, Eye, LinkSimple, Trash } from "@phosphor-icons/react";
import { BUTTON_PILL, DANGER_COLORS } from "@/components/Button";
import type { ProductState } from "@/lib/products";
import { discordShareUrl } from "@/lib/share";

// Что автор может сделать со своей картой помимо правки: спрятать её с
// витрины и удалить совсем.
//
// Меню, а не ещё две кнопки в строке: рядом уже стоят View и Edit —
// повседневные действия, и уравнивать с ними «удалить» неправильно.
// Опасное прячется на один клик глубже и подписано красным.
//
// Решение принимает /api/creator/product: здесь только намерение.
// Проверка «моя ли карта» и запрет удалять купленное живут на сервере —
// на эту форму полагаться нельзя, запрос отправляется и мимо неё.
export function ResourceActions({
  productId,
  title,
  state,
  slug,
  onMarketplace = false,
}: {
  productId: string;
  title: string;
  /** Для пунктов «посмотреть на витрине» и «скопировать ссылку» (04.12). */
  slug?: string;
  /** Карта на витрине — только тогда у неё есть публичная страница. */
  onMarketplace?: boolean;
  /**
   * Состояние карты — одно значение вместо трёх пропсов, которые раньше
   * приходилось согласовывать между собой на каждой странице.
   */
  state: ProductState;
}) {
  const refresh = useRefresh();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Клик мимо закрывает меню. Без этого оно остаётся висеть, пока не
  // ткнёшь ровно в ту же кнопку, — и на странице с десятком карт легко
  // открыть второе, не закрыв первое.
  //
  // ⚠️ Разбор «почему pointerdown в фазе перехвата, а не mousedown» жил
  // здесь и УЕХАЛ В ХУК целиком: этот довод (перехватчик ссылок из
  // PageTransition, задержка mousedown на тач-экранах) касается всех
  // выпадашек сайта, а не одного меню карты. Он же решил спор при
  // объединении — общим сделали не самый частый вариант из пяти, а
  // единственный, у которого была причина.
  useDismiss(wrapRef, () => setOpen(false), { enabled: open });

  async function send(action: "hide" | "unhide" | "delete") {
    setError(null);
    setPending(true);

    const response = await fetch("/api/creator/product", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId,
        action,
        confirmTitle: action === "delete" ? typed : undefined,
      }),
    });

    setPending(false);

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      // message приходит с лимитом частоты и написан для человека;
      // error — машинный код, годный как запасной вариант.
      setError(data.message ?? data.error ?? "Something went wrong.");
      return;
    }

    setOpen(false);
    setConfirming(false);
    setTyped("");
    refresh();
  }

  // Спрятать можно живую, вернуть — спрятанную автором. Ровно те же два
  // условия проверяет сервер, и ровно те переходы разрешает база: карту
  // в очереди прятать не с чего, а снятую площадкой автор не возвращает.
  const canHide = state === "live" || state === "hidden";
  // У удалённой карты меню не показываем вовсе: обе его кнопки упёрлись
  // бы в отказ сервера. Пустая кнопка «⋯», открывающая список из двух
  // нерабочих пунктов, хуже её отсутствия.
  if (state === "deleted") return null;
  // Сверяем без регистра и краевых пробелов — ровно как сервер.
  const titleMatches = typed.trim().toLowerCase() === title.toLowerCase();

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`More actions for ${title}`}
        aria-expanded={open}
        className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-zinc-600 transition-colors hover:bg-zinc-950/[0.05] dark:text-zinc-400 dark:hover:bg-zinc-50/[0.06]"
      >
        <DotsThree size={20} weight="bold" />
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-20 w-56 overflow-hidden rounded-2xl border border-zinc-200 bg-[#fbfbff] p-1 shadow-lg dark:border-zinc-800 dark:bg-zinc-950">
          {/* Витрина и ссылка — первыми: это частые и безопасные
              действия, опасное «удалить» остаётся последним (04.12). */}
          {onMarketplace && slug && (
            <>
              <Link
                href={`/marketplace/${slug}`}
                onClick={() => setOpen(false)}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-700 transition-colors hover:bg-zinc-950/[0.05] disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-50/[0.06]"
              >
                <ArrowSquareOut size={16} />
                View on the marketplace
              </Link>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(discordShareUrl(window.location.origin, `/marketplace/${slug}`));
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  } catch {
                    setError("Couldn't copy the link.");
                  }
                }}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-700 transition-colors hover:bg-zinc-950/[0.05] disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-50/[0.06]"
              >
                <LinkSimple size={16} />
                {copied ? "Link copied" : "Copy link"}
              </button>
            </>
          )}
          {canHide && (
            <button
              type="button"
              onClick={() => send(state === "live" ? "hide" : "unhide")}
              disabled={pending}
              className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-zinc-700 transition-colors hover:bg-zinc-950/[0.05] disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-zinc-50/[0.06]"
            >
              {state === "live" ? <EyeSlash size={16} /> : <Eye size={16} />}
              {state === "live"
                ? "Hide from the marketplace"
                : "Show in the marketplace"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-red-600 transition-colors hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
          >
            <Trash size={16} />
            Delete this map
          </button>

          {error && !confirming && (
            <p className="px-3 py-2 text-xs text-red-600 dark:text-red-400">{error}</p>
          )}
        </div>
      )}

      {confirming && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Delete ${title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-zinc-200 bg-[#fbfbff] p-6 dark:border-zinc-800 dark:bg-zinc-950">
            <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
              Delete this map?
            </h2>
            {/* Текст переписан вслед за поведением: удаление стало
                мягким (миграция 20260815150000), и обещать «стёрто
                навсегда» стало неправдой. Врать в диалоге подтверждения
                нельзя ни в какую сторону — ни пугая сильнее, чем есть,
                ни успокаивая: человек принимает решение по этому тексту. */}
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              It goes off the marketplace and out of your resources, and you
              can&apos;t undo it yourself. The site keeps the file, so support
              can bring it back, but if you only want it off the marketplace,
              hide it instead. Anyone who already bought it keeps their
              download.
            </p>

            {/* Ввод названия, а не «вы уверены?»: диалог с одной кнопкой
                подтверждается не глядя, а перепечатать название нельзя
                машинально — приходится посмотреть, что именно удаляешь. */}
            <label
              htmlFor={`confirm-${productId}`}
              className="mt-5 mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300"
            >
              Type <span className="font-semibold text-zinc-950 dark:text-zinc-50">{title}</span> to
              confirm
            </label>
            <input
              id={`confirm-${productId}`}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
              className="w-full rounded-2xl border border-zinc-950/[0.08] bg-transparent px-4 py-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/25 dark:border-zinc-50/[0.08] dark:text-zinc-50"
            />

            {error && (
              <p className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirming(false);
                  setTyped("");
                  setError(null);
                }}
                className={`${BUTTON_PILL} text-zinc-600 hover:bg-zinc-950/[0.05] dark:text-zinc-400 dark:hover:bg-zinc-50/[0.06]`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => send("delete")}
                disabled={pending || !titleMatches}
                className={`${BUTTON_PILL} ${DANGER_COLORS.solid}`}
              >
                {pending ? "Deleting…" : "Delete forever"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
