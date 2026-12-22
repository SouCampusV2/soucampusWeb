import type { PostHog } from "posthog-js";

// ⚠️ С 21.12 (вечер) — С БАННЕРОМ СОГЛАСИЯ, решение владельца: «пришёл в
// понедельник, купил в четверг» видно только с cookie, а cookie — только
// с согласия. Поэтому два режима:
//   — по умолчанию и после Decline — как описано ниже, без cookies;
//   — после Accept — persistence "localStorage+cookie": PostHog узнаёт
//     человека при следующих визитах.
// Сам выбор лежит в localStorage (CONSENT_KEY) — память о согласии
// согласия не требует. Переключение — setConsent, баннер — CookieConsent.
//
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
// Запросы идут не на posthog.com, а на наш /ingest — proxy.ts
// пересылает их в EU-облако PostHog, сняв куки входа. Так: CSP не надо открывать чужому
// домену, данные уходят в ЕС, а блокировщики режут меньше.
//
// Без ключа (локально, в CI, пока владелец не завёл проект) всё здесь —
// пустые операции: сайт работает как раньше.
//
// Загружается лениво: ~50 КБ скрипта не должны мешать первому экрану
// (RULES.md → «Приоритет производительности»). AnalyticsLoader зовёт
// loadAnalytics, когда браузер свободен.

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;

/** Аналитика вообще включена (ключ задан). Без неё и баннер не нужен. */
export const ANALYTICS_ENABLED = Boolean(KEY);

export type Consent = "accept" | "decline";
const CONSENT_KEY = "sc-analytics-consent";
/** Событие окна: «открой баннер снова» (ссылка Cookie settings в футере). */
export const CONSENT_OPEN_EVENT = "sc-consent-open";
/** Событие окна: «выбор записан» — баннер перечитывает его. */
export const CONSENT_CHANGE_EVENT = "sc-consent-change";

export function readConsent(): Consent | null {
  try {
    const v = window.localStorage.getItem(CONSENT_KEY);
    return v === "accept" || v === "decline" ? v : null;
  } catch {
    // Хранилище закрыто (приватный режим, запрет в браузере) — значит,
    // и cookies PostHog туда не лягут: считаем «не решил».
    return null;
  }
}

/**
 * Выполняется в <head> до первой отрисовки: у кого ответ уже есть, тому
 * баннер из серверного HTML не показывается ни на кадр (правило
 * data-consent-answered в globals.css).
 */
export const CONSENT_INIT_SCRIPT = `(function(){try{var c=localStorage.getItem(${JSON.stringify(CONSENT_KEY)});if(c==="accept"||c==="decline"){document.documentElement.setAttribute("data-consent-answered","");}}catch(e){}})();`;

const COOKIE_PERSISTENCE = "localStorage+cookie" as const;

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
          persistence: readConsent() === "accept" ? COOKIE_PERSISTENCE : "memory",
          // Профиль человека — только у вошедших (identify). Анонимы —
          // просто события, без карточки «посетитель №…».
          person_profiles: "identified_only",
          // Просмотры страниц — и первая загрузка, и переходы внутри сайта
          // (Next меняет адрес без перезагрузки).
          capture_pageview: "history_change",
          capture_pageleave: true,
          // Тепловая карта (23.12): где нажимают, где водят мышью, докуда
          // листают. Это координаты на странице, а не запись экрана.
          // true важнее переключателя в PostHog, но список страниц задаётся
          // там: на бесплатном тарифе их до трёх (OWNER-TASKS.md, п. 22).
          capture_heatmaps: true,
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

/**
 * Записать выбор и сразу переключить PostHog. Отказ после согласия
 * стирает то, что PostHog уже положил в браузер (reset чистит его cookie
 * и localStorage), и возвращает режим «только в памяти».
 */
export async function setConsent(choice: Consent): Promise<void> {
  const before = readConsent();
  try {
    window.localStorage.setItem(CONSENT_KEY, choice);
  } catch {
    // Не сохранилось — баннер спросит снова в следующий раз. Не беда.
  }
  window.dispatchEvent(new Event(CONSENT_CHANGE_EVENT));
  const posthog = await loadAnalytics();
  if (!posthog) return;
  if (choice === "accept") {
    posthog.set_config({ persistence: COOKIE_PERSISTENCE });
  } else if (before === "accept") {
    posthog.reset();
    posthog.set_config({ persistence: "memory" });
  }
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
