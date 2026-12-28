import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const FLOOD = ["before:bg-orange-400", "before:bg-lime-300", "before:bg-blue-300"];

/** Только текст: крупные строки, которые заливаются цветом под мышкой. */
export function Ledger({ maps }: { maps: ShopMap[] }) {
  const rows = [
    ...maps.slice(0, 4).map((m) => ({ href: mapHref(m), title: m.title, kind: m.kind, price: m.price })),
    { href: "/contact", title: "Your own map", kind: "Any size, any style", price: "On order" },
  ];
  return (
    <Shell title="What's in the shop">
      <ul className="border-t-2 border-zinc-950 dark:border-zinc-50">
        {rows.map((row, i) => (
          <li key={row.href} className="border-b-2 border-zinc-950 dark:border-zinc-50">
            <Link
              href={row.href}
              className={`group relative isolate grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 overflow-hidden px-2 py-6 text-zinc-950 transition-[padding,color] duration-300 before:absolute before:inset-0 before:-z-10 before:origin-bottom before:scale-y-0 before:transition-transform before:duration-300 before:ease-[cubic-bezier(0.23,1,0.32,1)] hover:px-6 hover:text-zinc-950 hover:before:scale-y-100 focus-visible:px-6 focus-visible:text-zinc-950 focus-visible:before:scale-y-100 motion-reduce:transition-none dark:text-zinc-50 sm:py-8 md:grid-cols-[1fr_16rem_7rem_2.5rem] ${FLOOD[i % 3]}`}
            >
              <span className="text-3xl font-extrabold tracking-tight sm:text-6xl">{row.title}</span>
              <span className="font-semibold max-md:order-last max-md:col-span-2">{row.kind}</span>
              <span className="text-right text-xl font-bold">{row.price}</span>
              <ArrowRight size={36} weight="bold" aria-hidden className="transition-transform duration-300 group-hover:translate-x-1 max-md:hidden" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/marketplace" className="mt-6 inline-block font-semibold text-orange-650 underline decoration-2 underline-offset-4 dark:text-orange-400">Open the marketplace</Link>
    </Shell>
  );
}
