"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, DARK_BUTTON, DARK_LINK, mapHref } from "./ui";
import type { ShopMap } from "./shop";

const MASK = 'url("/brand/smooth/transparent/flower-dark.svg") center / contain no-repeat';

// Фото карты в форме цветка SouCampus. Нажал — цветок повернулся с новым кадром.
export function Flower({ maps }: { maps: ShopMap[] }) {
  const [turn, setTurn] = useState(0);
  const most = Math.max(...maps.map((m) => m.shots.length));
  const views = Array.from({ length: most }, (_, i) => maps.slice(0, 4).flatMap((map) => (map.shots[i] ? [{ map, src: map.shots[i] }] : []))).flat().slice(0, 8);
  const active = turn % views.length;
  const { map } = views[active];
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-lime-300 p-8 text-zinc-950 sm:p-12 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Pick a petal, get a world</h2>
          <div aria-live="polite" className="mt-6 min-h-36">
            <p className="text-xl font-bold">{map.title}, {map.price === "Free" ? "free" : map.price}</p>
            <p className="mt-1 line-clamp-4 max-w-md">{map.summary}</p>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button href={mapHref(map)} colorClassName={DARK_BUTTON}>{buyLabel(map)}</Button>
            <Button href="/marketplace" variant="tertiary" colorClassName={DARK_LINK}>All maps</Button>
          </div>
        </div>
        <button type="button" onClick={() => setTurn(turn + 1)} aria-label="Next map view" className="relative mx-auto aspect-square w-full max-w-[36rem] cursor-pointer">
          <span className="absolute inset-0 transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none" style={{ mask: MASK, WebkitMask: MASK, transform: `rotate(${turn * 90}deg)` }}>
            {/* Фото крутится обратно, чтобы горизонт остался ровным. */}
            <span className="absolute -inset-[21%] transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none" style={{ transform: `rotate(${turn * -90}deg)` }}>
              {views.map((v, i) => (
                <Image key={v.src} src={v.src} alt="" fill quality={90} sizes="(min-width: 1024px) 1400px, 240vw" className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === active ? "opacity-100" : "opacity-0"}`} />
              ))}
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
