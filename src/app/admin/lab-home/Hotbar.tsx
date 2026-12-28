"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/Button";

type Slot = { slug: string; title: string; image: string; price: string; summary: string };

// Хотбар из игры: девять слотов (на телефоне пять), пустые остаются пустыми,
// поэтому две карты на витрине выглядят задумкой, а не нехваткой. Текстур
// Mojang нет: слоты нарисованы стилями.
const SLOTS = 9;
const SLOTS_ON_PHONE = 5;

export function Hotbar({ maps }: { maps: Slot[] }) {
  const [active, setActive] = useState(0);
  // Большие фото грузим только для слотов, которые открывали.
  const [seen, setSeen] = useState<number[]>([0]);
  const map = maps[active];

  const pick = (i: number) => {
    setActive(i);
    setSeen((s) => (s.includes(i) ? s : [...s, i]));
  };

  return (
    <div className="relative flex min-h-[34rem] flex-col justify-end overflow-hidden rounded-[2.5rem] bg-zinc-900 sm:min-h-[38rem]">
      {seen.map((i) => (
        <Image
          key={maps[i].slug}
          src={maps[i].image}
          alt={i === active ? maps[i].title : ""}
          fill
          quality={90}
          sizes="(min-width: 1152px) 1104px, 100vw"
          className={`object-cover transition-opacity duration-500 ${i === active ? "opacity-100" : "opacity-0"}`}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

      <div className="relative p-6 sm:p-10">
        <div className="flex flex-wrap items-end justify-between gap-6 text-white">
          <div className="max-w-xl" aria-live="polite">
            <h3 className="text-3xl font-extrabold tracking-tight sm:text-5xl">{map.title}</h3>
            <p className="mt-3 line-clamp-2 text-white/85">{map.summary}</p>
          </div>
          <div className="flex items-center gap-5">
            <span className="text-2xl font-bold">{map.price}</span>
            <Button href={`/marketplace/${map.slug}`}>View map</Button>
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <div className="flex border-4 border-black/70 bg-black/55 backdrop-blur-sm">
            {Array.from({ length: SLOTS }, (_, i) => {
              const slot = maps[i];
              const size = `size-12 sm:size-16 lg:size-20 ${i >= SLOTS_ON_PHONE ? "hidden sm:block" : ""}`;
              if (!slot) return <span key={i} aria-hidden className={`${size} border-2 border-white/15`} />;
              return (
                <button
                  key={slot.slug}
                  type="button"
                  aria-label={slot.title}
                  aria-pressed={i === active}
                  onClick={() => pick(i)}
                  className={`${size} relative cursor-pointer border-2 border-white/15 outline-offset-0 transition-[outline-color] ${
                    i === active ? "z-10 outline-4 outline-white" : "outline-4 outline-transparent hover:outline-white/50 focus-visible:outline-orange-400"
                  }`}
                >
                  <Image src={slot.image} alt="" fill sizes="160px" className="object-cover p-1" />
                </button>
              );
            })}
          </div>
        </div>
        <p className="mt-4 text-center">
          <Link href="/marketplace" className="text-sm font-semibold text-white underline decoration-2 underline-offset-4 hover:text-orange-300">
            All maps in the marketplace
          </Link>
        </p>
      </div>
    </div>
  );
}
