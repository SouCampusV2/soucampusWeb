import type { PostHog } from "posthog-js";

// Аналитика поведения — PostHog (2026-12-21, воронка покупки: порядок
// владельца 12.12, «страница карты → в корзину → оплата → успех»).
//
// ⚠️ БЕЗ COOKIES И БЕЗ localStorage — и это не мелочь, а условие, на
// котором держится решение «cookie-баннер не делаем» (RULES.md →
// «Юридическое», /privacy → «No cookie banner, and why»). По умолчанию
// PostHog кладёт в браузер свой cookie с номером посетителя на год — с
// ним баннер стал бы обязателен. persistence: "memory" держит номер только
// в памяти вкладки: закрыл вкладку или перезагрузил страницу — PostHog
// тебя не помнит. Переходы внутри сайта (это одно приложение) номер не
// теряют, поэтому «страница карты → в корзину → оплата» склеивается.
//
// Разрыв в одном месте — уход на Stripe и возврат: это полная загрузка
// страницы, номер в памяти пропадает. Склеивает его identify(id аккаунта):
// перед уходом на оплату (оплата и так требует входа) и на странице
// успеха. Анонимный хвост до входа PostHog присоединяет к тому же
// человеку сам.
//
// Запросы идут не на posthog.com, а на наш /ingest — next.config.ts
// пересылает их в EU-облако PostHog. Так: CSP не надо открывать чужому
// домену, данные уходят в ЕС, а блокировщики режут меньше.
//
// Без ключа (локально, в CI, пока владелец не завёл проект) всё здесь —
// пустые операции: сайт работает как раньше.
//
// Загружается лениво: ~50 КБ скрипта не должны мешать первому экрану
// (RULES.md → «Приоритет производительности»). AnalyticsLoader зовёт
// loadAnalytics, когда браузер свободен.

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let loading: Promise<PostHog | null> | null = null;

export function loadAnalytics(): Promise<PostHog | null> {
  if (!KEY || typeof window === "undefined") return Promise.resolve(null);
  if (!loading) {
    loading = import("posthog-js")
      .then(({ default: posthog }) => {
        posthog.init(KEY, {
          api_host: "/ingest",
          ui_host: "https://eu.posthog.com",
          // См. шапку: ничего не храним в браузере.
          persistence: "memory",
          // Профиль человека — только у вошедших (identify). Анонимы —
          // просто события, без карточки «посетитель №…».
          person_profiles: "identified_only",
          // Просмотры страниц — и первая загрузка, и переходы внутри сайта
          // (Next меняет адрес без перезагрузки).
          capture_pageview: "history_change",
          capture_pageleave: true,
          // Запись экрана ВЫКЛЮЧЕНА: на странице оплаты и в настройках
          // видна почта, в корзине — покупки. Включать только вместе с
          // маскировкой и строкой в /privacy.
          disable_session_recording: true,
          disable_surveys: true,
          respect_dnt: true,
          // Каждое событие уходит сразу, а не пачкой: сайт маленький, а
          // пачка, не успевшая уйти до перехода на Stripe, — потерянный
          // шаг воронки.
          request_batching: false,
        });
        return posthog;
      })
      .catch((err) => {
        console.warn("PostHog не загрузился:", err instanceof Error ? err.message : err);
        return null;
      });
  }
  return loading;
}

/** События воронки и не только. Имена — в одном месте, чтобы не разъехались. */
export type AnalyticsEvent =
  | "add_to_cart"
  | "checkout_started"
  | "free_map_claimed"
  | "purchase_completed"
  | "review_posted";

/**
 * Отправить событие. userId — привязать к аккаунту (см. шапку про
 * Stripe). beforeLeave — сразу за этим страница уходит (window.location):
 * событие отправляется немедленно, а ждём не дольше полсекунды, чтобы
 * сбой аналитики никогда не задерживал оплату.
 */
export function track(
  event: AnalyticsEvent,
  props?: Record<string, unknown>,
  opts: { userId?: string | null; beforeLeave?: boolean } = {}
): Promise<void> {
  const work = loadAnalytics().then((posthog) => {
    if (!posthog) return;
    if (opts.userId) posthog.identify(opts.userId);
    posthog.capture(event, props, opts.beforeLeave ? { send_instantly: true } : undefined);
  });
  const cap = new Promise<void>((resolve) => setTimeout(resolve, 500));
  return Promise.race([work, cap]).catch(() => {});
}
