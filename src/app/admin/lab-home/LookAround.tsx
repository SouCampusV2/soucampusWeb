"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/Button";
import type { ShopMap } from "./shop";

// Один механизм на мышь и палец: лента с прилипанием. Палец листает её сам,
// мышь выбирает кадр положением курсора.
function Scrub({ map, tall }: { map: ShopMap; tall: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [shot, setShot] = useState(0);
  const [armed, setArmed] = useState(false);

  const show = (i: number) => {
    const el = track.current;
    if (el && i !== shot) el.scrollTo({ left: i * el.clientWidth, behavior: "instant" });
  };

  return (
    <article className={tall ? "" : "mt-12 md:mt-32"}>
      <Link
        href={`/marketplace/${map.slug}`}
        aria-label={`${map.title}, ${map.price}`}
        onPointerEnter={() => setArmed(true)}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse") return;
          const box = e.currentTarget.getBoundingClientRect();
          show(Math.min(map.shots.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * map.shots.length))));
        }}
        onPointerLeave={(e) => e.pointerType === "mouse" && show(0)}
        className="relative block overflow-hidden rounded-[2rem] bg-zinc-200 dark:bg-zinc-800"
      >
        <div
          ref={track}
          onScroll={(e) => setShot(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          className={`flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${tall ? "aspect-[4/5]" : "aspect-square"}`}
        >
          {map.shots.map((src, i) => (
            <span key={src} className="relative h-full w-full shrink-0 snap-center">
              <Image src={src} alt={i === 0 ? map.title : ""} fill quality={90} loading={armed ? "eager" : "lazy"} sizes="(min-width: 1152px) 720px, (min-width: 768px) 70vw, 140vw" className="object-cover" />
            </span>
          ))}
        </div>
        <span className="absolute inset-x-6 bottom-6 flex gap-1.5">
          {map.shots.map((src, i) => (
            <span key={src} className={`h-1.5 flex-1 rounded-full shadow-sm transition-colors duration-200 ${i === shot ? "bg-white" : "bg-white/40"}`} />
          ))}
        </span>
      </Link>
      <div className="mt-5 flex items-baseline justify-between gap-6">
        <h3 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-3xl">{map.title}</h3>
        <span className="text-xl font-bold text-orange-650 dark:text-orange-400">{map.price}</span>
      </div>
      <p className="mt-2 line-clamp-2 max-w-md text-zinc-600 dark:text-zinc-400">{map.summary}</p>
    </article>
  );
}

export function LookAround({ maps }: { maps: ShopMap[] }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
        <div className="md:contents">
          <div className="md:col-start-2 md:row-start-1">
            <h2 className="text-4xl text-balance font-extrabold leading-[1.05] tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-6xl">
              Look around before you move in
            </h2>
            <p className="mt-5 max-w-md text-lg text-zinc-600 dark:text-zinc-400">
              Slide across a photo to see the map from other sides. Like it? Download it today.
            </p>
            <Button href="/marketplace" className="mt-7">Visit the marketplace</Button>
            {maps[1] && <Scrub map={maps[1]} tall={false} />}
          </div>
        </div>
        <div className="md:col-start-1 md:row-start-1">
          <Scrub map={maps[0]} tall />
        </div>
      </div>
    </section>
  );
}
