"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowsHorizontal } from "@phosphor-icons/react";
import { buyLabel, mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

export function Slider({ maps }: { maps: ShopMap[] }) {
  const [a, b = maps[0]] = maps;
  const [x, setX] = useState(50);
  return (
    <Shell title="Which one is yours?" text="Drag the handle. Both maps are ready to download.">
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-zinc-200 sm:aspect-[16/8] dark:bg-zinc-800">
        <Image src={b.shots[0]} alt={b.title} fill quality={90} sizes="(min-width: 1152px) 1104px, 180vw" className="object-cover" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }}>
          <Image src={a.shots[0]} alt={a.title} fill quality={90} sizes="(min-width: 1152px) 1104px, 180vw" className="object-cover" />
        </div>
        {/* Ползунок настоящий: работают мышь, палец и стрелки клавиатуры. */}
        <input
          type="range"
          min={4}
          max={96}
          step={0.5}
          value={x}
          onChange={(e) => setX(Number(e.target.value))}
          aria-label={`Compare ${a.title} and ${b.title}`}
          className="peer absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
        />
        <div className="pointer-events-none absolute inset-y-0 w-1 -translate-x-1/2 bg-[#fbfbff] outline-orange-500 peer-focus-visible:outline-4" style={{ left: `${x}%` }}>
          <span className="absolute left-1/2 top-1/2 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-orange-500 text-zinc-950">
            <ArrowsHorizontal size={30} weight="bold" aria-hidden />
          </span>
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {[a, b].map((map, i) => (
          <Link key={i} href={mapHref(map)} className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-3xl p-6 text-zinc-950 transition-colors ${i ? "bg-lime-300 hover:bg-lime-200" : "bg-orange-400 hover:bg-orange-300"}`}>
            <span className="text-2xl font-bold tracking-tight">{map.title}</span>
            <span className="font-semibold underline decoration-2 underline-offset-4">{buyLabel(map)}</span>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
