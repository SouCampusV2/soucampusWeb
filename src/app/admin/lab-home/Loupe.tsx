"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const ZOOM = 2.2;

export function Loupe({ maps }: { maps: ShopMap[] }) {
  const [active, setActive] = useState(0);
  const [at, setAt] = useState({ x: 62, y: 45 });
  const map = maps[active];
  const pos = `${at.x}% ${at.y}%`;
  return (
    <Shell title="Look closer" text="Move the lens over the map. Every block was placed for a reason.">
      <div
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          setAt({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
        }}
        className="relative aspect-square touch-pan-y overflow-hidden rounded-3xl bg-zinc-200 sm:aspect-[16/9] sm:cursor-none dark:bg-zinc-800"
      >
        <Image src={map.shots[0]} alt={map.title} fill quality={90} sizes="(min-width: 1152px) 1104px, 180vw" className="object-cover" />
        {/* Круг вырезан ДО увеличения, поэтому радиус делится на ZOOM. */}
        <div className="absolute inset-0" style={{ clipPath: `circle(calc(clamp(4.5rem, 12vw, 8.5rem) / ${ZOOM}) at ${pos})`, transformOrigin: pos, transform: `scale(${ZOOM})` }}>
          <Image src={map.shots[0]} alt="" fill quality={90} sizes="(min-width: 640px) 2400px, 300vw" className="object-cover" />
        </div>
        <span aria-hidden style={{ left: `${at.x}%`, top: `${at.y}%` }} className="pointer-events-none absolute size-[clamp(9rem,24vw,17rem)] -translate-x-1/2 -translate-y-1/2 rounded-full border-[6px] border-orange-500" />
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-wrap gap-2">
          {maps.slice(0, 4).map((m, i) => (
            <button key={m.slug} type="button" aria-pressed={i === active} onClick={() => setActive(i)} className={`cursor-pointer rounded-2xl px-5 py-3 text-lg font-semibold transition-colors ${i === active ? "bg-orange-400 text-zinc-950" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"}`}>
              {m.title}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button href={mapHref(map)}>{buyLabel(map)}</Button>
          <Button href="/marketplace" variant="tertiary">All maps</Button>
        </div>
      </div>
    </Shell>
  );
}
