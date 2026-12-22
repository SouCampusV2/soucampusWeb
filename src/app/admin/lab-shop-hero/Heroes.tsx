"use client";

import { useState } from "react";
import Image from "next/image";
import { Unbounded } from "next/font/google";
import { Button } from "@/components/Button";
import { MapPrice } from "@/components/MapPrice";
import { sortByCollection, type Product } from "@/lib/products";
import { Stage, type SceneName } from "./Stage";

// Три первых экрана магазина. Текст, стекло и кнопки у всех одни, меняется
// сцена. Человек сразу видит: здесь готовые карты, вот карта, вот цена,
// вот кнопка. Лиса и 3D помогают выбрать, но без них всё работает.

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });

const LINES = ["Welcome to my shop!", "Some of these maps are free.", "Pick a map, I'll show you!", "Pet me? I don't bite."];

const SKY: Record<SceneName, string> = {
  market: "from-[#7cc4f5] via-[#b9e0fa] to-[#ffe9cf] dark:from-[#0c1030] dark:via-[#2a2358] dark:to-[#6d4466]",
  wall: "from-[#9fd3f7] to-[#e6f3fd] dark:from-[#0c1030] dark:to-[#2a2358]",
  desk: "from-[#4a2f1f] to-[#38241a] dark:from-[#1c1420] dark:to-[#120d16]",
};
// Лёгкая тень под текстом: читается на любой сцене.
const VEIL: Record<SceneName, string> = {
  market: "",
  wall: "bg-gradient-to-t from-zinc-950/55 via-transparent to-transparent lg:bg-gradient-to-r lg:from-zinc-950/45",
  desk: "bg-gradient-to-t from-zinc-950/50 via-transparent to-transparent lg:bg-gradient-to-r lg:from-zinc-950/55",
};

const FLOOR: Record<SceneName, string> = {
  market: "bg-[#84868b] dark:bg-[#23212e]",
  wall: "bg-[#7d5a3a] dark:bg-[#2b1f22]",
  desk: "bg-[#7a3f1d] dark:bg-[#2c1612]",
};

/** Матовое стекло. На телефоне без размытия: под ним каждый кадр движется
 *  картинка, и телефон пересчитывал бы блюр заново (так же в Hero.tsx). */
const GLASS =
  "rounded-3xl border border-white/60 bg-[#fbfbff]/75 shadow-xl shadow-zinc-950/10 backdrop-blur-xl backdrop-saturate-150 pointer-coarse:bg-[#fbfbff]/92 pointer-coarse:backdrop-blur-none dark:border-white/10 dark:bg-zinc-950/55 dark:pointer-coarse:bg-zinc-950/88";

export function ShopHero({ scene, products }: { scene: SceneName; products: Product[] }) {
  const maps = sortByCollection(products, "popular").slice(0, 3);
  const [index, setIndex] = useState(0);
  const map = maps[index] ?? maps[0];
  const stats = [(map.ratingCount ?? 0) > 0 && `${map.rating?.toFixed(1)} / 5`, (map.salesCount ?? 0) > 0 && `${map.salesCount} downloads`].filter(Boolean);

  return (
    <section className={`relative isolate flex min-h-[46rem] flex-col justify-end overflow-hidden rounded-3xl bg-gradient-to-b lg:min-h-[37rem] lg:justify-center ${SKY[scene]}`}>
      {/* Под сценой — обычное фото: видно, пока 3D грузится, и если его нет. */}
      <Image src={map.image} alt="" fill loading="eager" quality={90} sizes="(min-width: 1440px) 90rem, 100vw" className={`object-cover ${scene === "wall" ? "" : "hidden"}`} />
      {/* На узком экране панель стоит под сценой — под ней продолжается земля. */}
      <div aria-hidden className={`absolute inset-x-0 bottom-0 h-[21.5rem] lg:hidden ${FLOOR[scene]}`} />
      <Stage scene={scene} maps={maps} selected={index} onSelect={setIndex} lines={LINES} className="max-lg:bottom-[21rem]" />
      <div aria-hidden className={`pointer-events-none absolute inset-0 ${VEIL[scene]}`} />

      <div className="pointer-events-none relative mx-auto w-full max-w-[30rem] p-4 lg:ml-4 lg:mr-0 lg:max-w-[27rem] lg:p-8">
        <div data-panel className={`${GLASS} pointer-events-auto p-5 sm:p-7`}>
          <h1 className={`${displayFont.className} text-3xl tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl`}>Marketplace</h1>
          <p className="mt-2 text-zinc-700 dark:text-zinc-300">Ready-made Minecraft maps. Pick one and download it right away.</p>

          <div className="mt-4 flex gap-2 sm:mt-6" role="group" aria-label="Featured maps">
            {maps.map((m, n) => (
              <button
                key={m.id} type="button" onClick={() => setIndex(n)} aria-pressed={n === index} aria-label={`Show ${m.title}`}
                className={`relative aspect-video w-24 cursor-pointer overflow-hidden rounded-xl outline-2 outline-offset-2 transition-[outline-color,opacity] ${n === index ? "outline-orange-500 dark:outline-orange-400" : "opacity-75 outline-transparent hover:opacity-100 focus-visible:outline-zinc-500"}`}
              >
                <Image src={m.image} alt="" fill sizes="6rem" className="object-cover" />
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-end justify-between gap-4" aria-live="polite">
            <div className="min-w-0">
              <p className="truncate text-xl font-bold text-zinc-950 dark:text-zinc-50">{map.title}</p>
              <p className="mt-0.5 truncate text-sm text-zinc-600 dark:text-zinc-400">{stats.join(" · ") || map.summary}</p>
            </div>
            <MapPrice priceCents={map.priceCents} price={map.price} buyUrl={map.buyUrl ?? null} className="shrink-0 text-2xl" />
          </div>

          <div className="mt-5 flex gap-3">
            <Button href={`/marketplace/${map.slug}`} size="sm" className="flex-1">View map</Button>
            <Button href="/marketplace?collection=all" size="sm" variant="secondary" className="flex-1">All maps</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
