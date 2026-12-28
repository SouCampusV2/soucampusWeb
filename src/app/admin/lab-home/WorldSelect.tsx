"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import localFont from "next/font/local";
import type { ShopMap } from "./shop";

// Экран «Select world»: узнаётся с первого взгляда, при этом текстур и
// шрифта Mojang нет. Шрифт свой (SouPixel, из Monocraft, OFL-1.1), кнопки и
// рамки нарисованы стилями.
const pixel = localFont({ src: "../lab-shop-hero/fonts/SouPixel.woff2", display: "swap" });

const BUTTON =
  "flex h-14 items-center justify-center border-2 border-black bg-[#6f6f6f] px-4 text-center text-lg text-white shadow-[inset_2px_2px_0_rgba(255,255,255,0.35),inset_-2px_-4px_0_rgba(0,0,0,0.35)] [text-shadow:2px_2px_0_#3f3f3f] hover:bg-[#7c86b8] focus-visible:outline-2 focus-visible:outline-white";

export function WorldSelect({ maps }: { maps: ShopMap[] }) {
  const worlds = maps.slice(0, 4);
  const [active, setActive] = useState(0);
  const map = worlds[active];
  return (
    <section className={`${pixel.className} relative isolate overflow-hidden bg-zinc-900 text-white`}>
      {worlds.map((w, i) => (
        <Image
          key={w.slug}
          src={w.shots[1] ?? w.shots[0]}
          alt=""
          fill
          quality={90}
          sizes="100vw"
          className={`-z-10 object-cover transition-opacity duration-700 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute inset-0 -z-10 bg-black/35" />
      <div className="mx-auto max-w-3xl px-4 py-16 sm:py-24">
        <h2 className="text-center text-3xl [text-shadow:3px_3px_0_#3f3f3f] sm:text-4xl">Select a world</h2>
        <ul className="mt-8 grid gap-1 border-y-2 border-black/70 bg-black/60 p-3 sm:p-5">
          {worlds.map((w, i) => (
            <li key={w.slug}>
              <button
                type="button"
                aria-pressed={i === active}
                onClick={() => setActive(i)}
                className={`flex w-full cursor-pointer items-center gap-4 border-2 p-2 text-left ${i === active ? "border-white bg-black/60" : "border-transparent hover:bg-white/10"}`}
              >
                <span className="relative size-20 shrink-0 bg-zinc-700 sm:size-24">
                  <Image src={w.shots[0]} alt="" fill sizes="200px" className="object-cover" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="text-xl sm:text-2xl">{w.title}</span>
                    <span className="text-lg text-lime-300">{w.price}</span>
                  </span>
                  <span className="mt-1 line-clamp-2 text-base leading-snug text-zinc-300">{w.kind || w.summary}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <Link href={`/marketplace/${map.slug}`} className={BUTTON}>Play {map.title}</Link>
          <Link href="/marketplace" className={BUTTON}>See all maps</Link>
        </div>
      </div>
    </section>
  );
}
