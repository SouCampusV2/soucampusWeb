"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import type { ShopMap } from "./shop";

// Наклоны закреплены за снимком, а не за местом в стопке: снимок, который
// поднимается наверх, не вертится.
const TILT = [-3, 2.5, -1.5, 4, -4.5, 1.5, 3.5, -2.5];
const VISIBLE = 5;

export function PhotoPile({ maps }: { maps: ShopMap[] }) {
  // Кадры карт вперемежку: каждый следующий снимок — другая карта.
  const most = Math.max(...maps.map((m) => m.shots.length));
  const prints = Array.from({ length: most }, (_, i) => maps.slice(0, 3).flatMap((m) => (m.shots[i] ? [{ map: m, src: m.shots[i] }] : [])))
    .flat()
    .slice(0, 8);
  const [top, setTop] = useState(0);
  const [flying, setFlying] = useState<number | null>(null);
  const map = prints[top].map;

  const next = () => {
    if (flying !== null) return;
    setFlying(top);
    setTop((top + 1) % prints.length);
    window.setTimeout(() => setFlying(null), 320);
  };

  return (
    <section className="overflow-hidden bg-orange-400 text-zinc-950">
      <div className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-10 px-6 py-16 sm:py-24 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Places you can own tonight</h2>
          <div aria-live="polite" className="mt-6 min-h-32">
            <p className="text-2xl font-bold">{map.title}, {map.price === "Free" ? "free" : map.price}</p>
            <p className="mt-2 line-clamp-3 max-w-md text-lg">{map.summary}</p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button href={`/marketplace/${map.slug}`} colorClassName="rounded-full bg-zinc-950 text-zinc-50 hover:bg-zinc-800">See this map</Button>
            <Button href="/marketplace" variant="tertiary" colorClassName="text-zinc-950 underline decoration-2 underline-offset-4 hover:text-zinc-700">All maps</Button>
          </div>
        </div>
        <button type="button" onClick={next} aria-label="Next photo" className="relative mx-auto block aspect-[4/3] w-full max-w-2xl cursor-pointer lg:my-8">
          {prints.map((print, i) => {
            const depth = (i - top + prints.length) % prints.length;
            const away = flying === i;
            return (
              <span
                key={print.src}
                style={{
                  zIndex: away ? 50 : prints.length - depth,
                  transform: away
                    ? "translate(85%, -12%) rotate(14deg)"
                    : `translate(${depth * 6}px, ${depth * 5}px) rotate(${TILT[i % TILT.length]}deg)`,
                  opacity: away || depth < VISIBLE ? 1 : 0,
                }}
                className="absolute inset-0 rounded-md bg-[#fbfbff] p-2.5 pb-12 shadow-[0_12px_30px_rgba(60,25,0,0.28)] transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:p-4 sm:pb-16"
              >
                <span className="relative block h-full w-full overflow-hidden rounded-sm bg-zinc-200">
                  <Image src={print.src} alt="" fill quality={90} sizes="(min-width: 1024px) 640px, 100vw" className="object-cover" />
                </span>
                <span className="absolute inset-x-4 bottom-3 text-left text-lg font-bold sm:bottom-4 sm:text-xl">{print.map.title}</span>
              </span>
            );
          })}
        </button>
      </div>
    </section>
  );
}
