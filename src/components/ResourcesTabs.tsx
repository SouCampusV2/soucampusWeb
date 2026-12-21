"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { AccountPanel } from "@/components/AccountPage";

// Вкладки Resources / Analytics на /resources (04.12, вариант 1 из
// лаборатории: стеклянная панель, таблетка слева, внутри панели).
//
// Обе вкладки рисует СЕРВЕР и приносит сюда готовыми — компонент только
// показывает одну из них. Поэтому переключение мгновенное, без запроса, и
// его можно оживить: подложка выбранной вкладки переезжает (layoutId), а
// содержимое меняется с лёгким сдвигом. Адрес обновляется (?tab=analytics),
// чтобы ссылка и перезагрузка открывали ту же вкладку.

export type ResourcesTab = "resources" | "analytics";

const TABS: [ResourcesTab, string][] = [
  ["resources", "Resources"],
  ["analytics", "Analytics"],
];

export function ResourcesTabs({
  initial,
  resources,
  analytics,
}: {
  initial: ResourcesTab;
  resources: React.ReactNode;
  analytics: React.ReactNode;
}) {
  const [tab, setTab] = useState<ResourcesTab>(initial);
  const reduce = useReducedMotion();

  function pick(next: ResourcesTab) {
    setTab(next);
    const url = next === "analytics" ? "/resources?tab=analytics" : "/resources";
    window.history.replaceState(null, "", url);
  }

  return (
    <AccountPanel>
      <div role="tablist" aria-label="Resources sections" className="inline-flex rounded-full bg-zinc-950/[0.05] p-1 dark:bg-zinc-50/[0.06]">
        {TABS.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => pick(key)}
            className={`relative inline-flex h-9 cursor-pointer items-center rounded-full px-5 text-sm font-semibold transition-colors ${
              tab === key
                ? "text-zinc-950 dark:text-zinc-50"
                : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
            }`}
          >
            {tab === key && (
              <motion.span
                layoutId="resources-tab"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 500, damping: 40 }}
                className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-zinc-700"
              />
            )}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {tab === "resources" ? resources : analytics}
          </motion.div>
        </AnimatePresence>
      </div>
    </AccountPanel>
  );
}
