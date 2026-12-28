"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { buyLabel, mapHref } from "./ui";
import type { ShopMap } from "./shop";

// Разговор с лисом, как с жителем в игре: он предлагает карту, ты просишь другую.
export function Fox({ maps }: { maps: ShopMap[] }) {
  const [index, setIndex] = useState(0);
  const map = maps[index];
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid gap-4 lg:grid-cols-[1fr_3fr]">
        <div className="relative h-64 overflow-hidden rounded-3xl bg-orange-400 lg:h-auto">
          <Image src="/aboutme/soucampusModel.png" alt="SouCampus, a fox in a dark coat" fill sizes="(min-width: 1024px) 400px, 60vw" className="origin-bottom object-contain object-bottom pt-6 lg:scale-150 lg:pt-0" />
        </div>
        <div className="grid gap-4 rounded-3xl bg-zinc-100 p-6 sm:p-8 md:grid-cols-2 dark:bg-zinc-900">
          <div className="flex flex-col justify-between gap-8">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">Psst, need a map?</h2>
              <div aria-live="polite" className="mt-5 min-h-48 text-lg text-zinc-700 dark:text-zinc-300">
                <p className="font-semibold text-zinc-950 dark:text-zinc-50">
                  {map.price === "Free" ? `Take ${map.title}. It's on me.` : `Take ${map.title}, just ${map.price}.`}
                </p>
                <p className="mt-2 line-clamp-5">{map.summary}</p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <Button href={mapHref(map)}>{buyLabel(map)}</Button>
              {maps.length > 1 && (
                <Button onClick={() => setIndex((index + 1) % maps.length)} variant="secondary">Got anything else?</Button>
              )}
              <Button href="/marketplace" variant="tertiary">Show me everything</Button>
            </div>
          </div>
          <div className="relative aspect-square overflow-hidden rounded-2xl bg-zinc-200 max-md:order-first md:aspect-auto md:min-h-[30rem] dark:bg-zinc-800">
            {maps.slice(0, 5).map((m, i) => (
              <Image key={m.slug} src={m.shots[0]} alt="" fill quality={90} sizes="(min-width: 768px) 800px, 160vw" className={`object-cover transition-opacity duration-500 motion-reduce:transition-none ${i === index ? "opacity-100" : "opacity-0"}`} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
