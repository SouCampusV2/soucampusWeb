"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BUTTON_COLORS, BUTTON_PILL, INLINE_LINK } from "@/components/Button";
import {
  ANALYTICS_ENABLED,
  CONSENT_CHANGE_EVENT,
  CONSENT_OPEN_EVENT,
  readConsent,
  setConsent,
  type Consent,
} from "@/lib/posthog";

// Баннер согласия на cookies аналитики (21.12, решение владельца). Разбор,
// что меняют Accept и Decline, — в шапке lib/posthog.ts.
//
// Решения по виду:
// — небольшая карточка в углу, а не полоса во всю ширину: сайт можно
//   читать и не отвечая, ничего не закрыто;
// — Accept и Decline ОДНОГО размера и рядом: отказаться должно быть так
//   же легко, как согласиться (так требуют регуляторы ЕС, и это честно);
// — без ключа PostHog (локально, CI) баннера нет: спрашивать не о чем;
// — лежит в серверном HTML (22.12). Раньше появлялся после гидратации, и
//   на телефоне его абзац был самым большим текстом первого экрана, то есть
//   LCP ждал весь JavaScript (docs/PERF.md, 22.12). Чтобы баннер не мигал у
//   тех, кто уже ответил, скрипт в <head> (CONSENT_INIT_SCRIPT) до первой
//   отрисовки ставит на <html> data-consent-answered, а CSS прячет баннер.
// Выбор читается через useSyncExternalStore: localStorage — «внешнее
// хранилище», и это штатный способ React читать его без мигания. На
// сервере снимок "none" — баннер в HTML есть, в браузере — настоящий ответ.
function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function CookieConsent() {
  const consent = useSyncExternalStore(
    subscribe,
    () => readConsent() ?? "none",
    () => "none"
  );
  // «Cookie settings» в футере открывает баннер снова, даже если ответ есть.
  const [reopened, setReopened] = useState(false);

  useEffect(() => {
    const reopen = () => setReopened(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
  }, []);

  if (!ANALYTICS_ENABLED || (consent !== "none" && !reopened)) return null;

  const choose = (choice: Consent) => {
    setReopened(false);
    void setConsent(choice);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Cookie preferences"
      // Открыли снова из футера — прятать нельзя, хотя ответ и есть.
      data-consent-banner={reopened ? undefined : ""}
      className="fixed bottom-4 left-4 right-4 z-[90] rounded-2xl border border-zinc-200 bg-[#fbfbff] p-5 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 sm:right-auto sm:max-w-sm"
    >
      <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Cookies for shop statistics</p>
      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        May we remember your browser between visits? It helps us see what brings people back to a
        map. Decline and the site works the same, we just won&apos;t recognise you next time.{" "}
        <Link href="/privacy#counting-visits" className={`font-medium ${INLINE_LINK}`}>
          Details
        </Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => choose("accept")} className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
          Accept
        </button>
        <button type="button" onClick={() => choose("decline")} className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
          Decline
        </button>
      </div>
    </div>
  );
}

/** Ссылка «Cookie settings» — открыть баннер снова и передумать. */
export function CookieSettingsButton({ className = "" }: { className?: string }) {
  if (!ANALYTICS_ENABLED) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT))}
      className={className}
    >
      Cookie settings
    </button>
  );
}
