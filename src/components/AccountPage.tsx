import type { ReactNode } from "react";
import { Unbounded } from "next/font/google";
import { PageGlow } from "@/components/PageGlow";

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });

// Рамка страниц кабинета: Resources и Purchases (22.12).
//
// Раньше каждая собирала её сама. Класс ширины у обеих был одинаковый
// (max-w-3xl), а на глаз они всё равно расходились: у Resources содержимое
// лежало в стеклянной панели с отступами, у Purchases строки шли от края
// до края. Теперь ширина, заголовок и панель — здесь, в одном месте.
// Ширина — max-w-6xl, как у навбара и у Settings из того же меню.

/** Стекло по канону DESIGN.md: под панелью — свечение PageGlow. */
const GLASS =
  "border border-white/60 bg-[#fbfbff]/70 backdrop-blur-2xl backdrop-saturate-150 backdrop-brightness-110 dark:border-white/10 dark:bg-zinc-900/70 dark:backdrop-brightness-75";

export function AccountPanel({ children }: { children: ReactNode }) {
  return <section className={`mt-10 rounded-3xl p-5 sm:p-6 ${GLASS}`}>{children}</section>;
}

export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="relative w-full overflow-x-clip">
      <PageGlow color="rgba(249,115,22,0.28)" />
      <div className="relative mx-auto w-full max-w-6xl px-6 pb-16 pt-10 sm:pb-28 sm:pt-20">
        <h1
          className={`${displayFont.className} text-center text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl`}
        >
          {title}
        </h1>
        {children}
      </div>
    </main>
  );
}
