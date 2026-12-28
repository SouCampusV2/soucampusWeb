"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, DARK_BUTTON, DARK_LINK, mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

// Родной брат «Got the map. Now what?»: тот же список слева и панель справа.
export function MapPicker({ maps }: { maps: ShopMap[] }) {
  const list = maps.slice(0, 5);
  const [active, setActive] = useState(0);
  const map = list[active];
  return (
    <Shell title="Need a map right now?" text="Pick one. It is yours in a couple of clicks.">
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        <div className="flex flex-col gap-2">
          {list.map((m, i) => (
            <button
              key={m.slug}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-4 rounded-2xl px-6 py-4 text-left text-lg font-semibold transition-colors ${i === active ? "bg-orange-400 text-zinc-950" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}
            >
              {m.title}
              <span className="text-base">{m.price}</span>
            </button>
          ))}
          <div aria-live="polite" className="flex flex-1 flex-col justify-between gap-8 rounded-3xl bg-orange-400 p-8 text-zinc-950">
            <p className="line-clamp-4 text-xl font-bold leading-snug tracking-tight">{map.summary}</p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Button href={mapHref(map)} colorClassName={DARK_BUTTON}>{buyLabel(map)}</Button>
              <Button href="/marketplace" variant="tertiary" colorClassName={DARK_LINK}>All maps</Button>
            </div>
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-zinc-200 max-lg:order-first lg:aspect-auto lg:min-h-[32rem] dark:bg-zinc-800">
          {list.map((m, i) => (
            <Image key={m.slug} src={m.shots[0]} alt={i === active ? m.title : ""} fill quality={90} sizes="(min-width: 1024px) 900px, 130vw" className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`} />
          ))}
        </div>
      </div>
    </Shell>
  );
}
