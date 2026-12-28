import Link from "next/link";
import { BUTTON_PILL, TOGGLE_PILL_COLORS } from "@/components/Button";
import { FIRST, SHOP, type ShopMap } from "./shop";

export function Pills({ active }: { active: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {SHOP.map((v, i) => (
        <Link key={v.name} href={`?shop=${i + FIRST}`} scroll={false} className={`${BUTTON_PILL} border ${TOGGLE_PILL_COLORS[active === i + FIRST ? "on" : "off"]}`}>
          {i + FIRST}. {v.name}
        </Link>
      ))}
    </div>
  );
}

export function HomeLab({ maps }: { maps: ShopMap[] }) {
  return (
    <div className="pb-32">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <p className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: магазин на главной, четвёртый заход</p>
        <p className="mb-6 mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
          Восемь вариантов без скриншотов карт. Кнопки показывают вариант на самой главной.
        </p>
        <Pills active={0} />
      </div>
      {SHOP.map(({ name, note, View }, i) => (
        <div key={name} id={`v${i + FIRST}`} className="scroll-mt-24 border-t border-zinc-200 pt-10 dark:border-zinc-800">
          <div className="mx-auto mb-10 max-w-6xl px-6">
            <p className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{i + FIRST}. {name}</p>
            <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{note}</p>
          </div>
          <View maps={maps} />
        </div>
      ))}
    </div>
  );
}
