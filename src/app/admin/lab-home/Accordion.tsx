"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import type { ShopMap } from "./shop";

// Полосы раскрываются ростом flex-grow. Фото внутри шире полосы и не меняет
// размер, поэтому при раскрытии картинка открывается, а не растягивается.
const GROW = "transition-[flex-grow] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none";

export function Accordion({ maps }: { maps: ShopMap[] }) {
  const [active, setActive] = useState(0);
  return (
    <section className="py-16 sm:py-28">
      <h2 className="mx-auto max-w-6xl px-6 text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-6xl">
        Choose your next world
      </h2>
      <div className="mt-8 flex h-[40rem] flex-col gap-2 px-2 sm:mt-12 md:h-[38rem] md:flex-row md:gap-3 md:px-3">
        {maps.slice(0, 4).map((map, i) => {
          const open = i === active;
          return (
            <Link
              key={map.slug}
              href={`/marketplace/${map.slug}`}
              style={{ flexGrow: open ? 5 : 1 }}
              onPointerEnter={(e) => e.pointerType === "mouse" && setActive(i)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(i)}
              // Палец сначала раскрывает полосу, вторым касанием открывает карту.
              onClick={(e) => {
                if (open) return;
                e.preventDefault();
                setActive(i);
              }}
              className={`group relative min-h-0 min-w-0 basis-0 overflow-hidden rounded-3xl bg-zinc-800 ${GROW}`}
            >
              <span className="absolute left-1/2 top-1/2 h-[34rem] w-[100vw] -translate-x-1/2 -translate-y-1/2 md:h-full md:w-[72vw]">
                <Image src={map.shots[0]} alt="" fill quality={90} sizes="(min-width: 768px) 72vw, 100vw" className="object-cover" />
              </span>
              <span className={`absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent transition-opacity duration-500 ${open ? "opacity-100" : "opacity-80"}`} />
              <span
                aria-hidden={open}
                className={`absolute inset-0 flex items-center px-6 text-2xl font-bold text-white transition-opacity duration-300 md:items-end md:justify-center md:p-8 ${open ? "opacity-0" : "opacity-100"}`}
              >
                <span className="whitespace-nowrap md:rotate-180 md:[writing-mode:vertical-rl]">{map.title}</span>
              </span>
              <span
                aria-hidden={!open}
                className={`absolute bottom-0 left-0 w-[calc(100vw-1rem)] p-6 text-white transition-opacity duration-300 md:w-[min(40rem,55vw)] md:p-10 ${open ? "opacity-100 delay-200" : "opacity-0"}`}
              >
                <span className="block text-4xl font-extrabold tracking-tight md:text-6xl">{map.title}</span>
                <span className="mt-3 line-clamp-2 max-w-lg text-white/85">{map.summary}</span>
                <span className="mt-6 inline-flex h-12 items-center gap-3 rounded-full bg-orange-500 px-6 font-semibold text-zinc-950 transition-colors group-hover:bg-orange-400">
                  {map.price === "Free" ? "Get it free" : `Get it for ${map.price}`}
                  <ArrowRight size={18} weight="bold" aria-hidden />
                </span>
              </span>
            </Link>
          );
        })}
        <Link
          href="/marketplace"
          className="group flex shrink-0 items-center justify-between gap-4 rounded-3xl bg-orange-500 p-6 text-zinc-950 transition-colors hover:bg-orange-400 md:w-36 md:flex-col md:items-center md:p-8"
        >
          <ArrowRight size={36} weight="bold" aria-hidden className="order-2 transition-transform duration-300 group-hover:translate-x-1 md:order-1" />
          <span className="text-2xl font-bold md:order-2 md:rotate-180 md:[writing-mode:vertical-rl]">All maps</span>
        </Link>
      </div>
    </section>
  );
}
