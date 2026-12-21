"use client";

import { useEffect } from "react";
import { loadAnalytics, track, type AnalyticsEvent } from "@/lib/posthog";

// Подключает PostHog, когда браузер свободен (разбор — lib/posthog.ts).
// Стоит в layout группы (site): админка аналитикой не меряется.
export function AnalyticsLoader() {
  useEffect(() => {
    const start = () => void loadAnalytics();
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(start, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(start, 2000);
    return () => clearTimeout(id);
  }, []);
  return null;
}

/**
 * Одно событие при показе страницы — для серверных страниц, которым нужно
 * отметить шаг (страница успеха оплаты). Повторный показ той же страницы
 * (обновил) пошлёт событие ещё раз — PostHog различает их по session_id
 * в свойствах, если понадобится.
 */
export function TrackOnMount({
  event,
  props,
  userId,
}: {
  event: AnalyticsEvent;
  props?: Record<string, unknown>;
  userId?: string | null;
}) {
  useEffect(() => {
    void track(event, props, { userId });
    // Один раз на показ: props — новый объект на каждый рендер.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
