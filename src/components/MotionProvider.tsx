"use client";

import { LazyMotion } from "motion/react";

const loadFeatures = () => import("@/lib/motion-features").then((m) => m.default);

/**
 * Motion в два захода (22.12, docs/PERF.md): компоненты `m.*` рисуются
 * сразу, а код самих анимаций догружается после появления страницы.
 *
 * ⚠️ Навбар, переход между страницами и карусель отзывов есть на главной,
 * поэтому берут `m` из motion/react-m, а не `motion` из motion/react: один
 * импорт `motion` в них вернёт весь пакет в первую загрузку. В остальных
 * файлах обычный `motion` работает как раньше.
 *
 * Стоит в корневом layout: без провайдера выше по дереву `m.*` не
 * анимируется вовсе, а навбар есть и на 404.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <LazyMotion features={loadFeatures}>{children}</LazyMotion>;
}
