"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, DARK_BUTTON, mapHref } from "./ui";
import type { ShopMap } from "./shop";

export function Matcher({ maps }: { maps: ShopMap[] }) {
  const list = maps.slice(0, 4);
  const [active, setActive] = useState(0);
  const map: ShopMap | undefined = list[active];
  const words = [...list.map((m) => (m.kind.split(",")[0] || m.title).toLowerCase()), "one-of-a-kind world"];
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid overflow-hidden rounded-3xl bg-lime-300 text-zinc-950 lg:grid-cols-2">
        <div className="flex flex-col justify-between gap-12 p-8 sm:p-12">
          <div>
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">I need a</h2>
            <div className="mt-4 flex flex-col items-start gap-2">
              {words.map((word, i) => (
                <button
                  key={word + i}
                  type="button"
                  aria-pressed={i === active}
                  onClick={() => setActive(i)}
                  className={`cursor-pointer rounded-2xl px-5 py-2 text-left text-3xl font-bold tracking-tight transition-colors sm:text-4xl ${i === active ? "bg-zinc-950 text-lime-300" : "text-zinc-950/60 hover:bg-lime-200 hover:text-zinc-950"}`}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
          <div aria-live="polite" className="min-h-40">
            <p className="text-lg font-bold">{map ? `Take ${map.title}` : "Then I'll build it for you"}</p>
            <p className="mt-1 line-clamp-3 max-w-md">{map ? map.summary : "Tell me the size, style and deadline. You get a map nobody else has."}</p>
            <Button href={map ? mapHref(map) : "/contact"} colorClassName={DARK_BUTTON} className="mt-5">{map ? buyLabel(map) : "Order a map"}</Button>
          </div>
        </div>
        <div className="relative aspect-square bg-zinc-800 lg:aspect-auto lg:min-h-[36rem]">
          {list.map((m, i) => (
            <Image key={m.slug} src={m.shots[0]} alt="" fill quality={90} sizes="(min-width: 1024px) 1000px, 180vw" className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`} />
          ))}
          <span className={`absolute inset-0 flex items-center justify-center bg-zinc-950 text-[14rem] font-extrabold text-lime-300 transition-opacity duration-500 ${map ? "opacity-0" : "opacity-100"}`} aria-hidden>?</span>
        </div>
      </div>
    </section>
  );
}
