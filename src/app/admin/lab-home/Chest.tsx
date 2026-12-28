"use client";

import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/Button";
import { PixelChest } from "@/components/PixelChest";
import { Sparkles } from "@/components/Sparkles";
import { buyLabel, DARK_BUTTON, DARK_LINK, mapHref } from "./ui";
import type { ShopMap } from "./shop";

const SPARKS = [
  { top: "62%", left: "50%", size: 20, delay: 0 },
  { top: "88%", left: "44%", size: 12, delay: 1.2 },
  { top: "70%", left: "94%", size: 22, delay: 2 },
  { top: "90%", left: "88%", size: 10, delay: 0.7 },
];

export function Chest({ maps }: { maps: ShopMap[] }) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const map = maps[index];
  const click = () => {
    if (open) setOpen(false);
    else setOpen(true);
    // Карта меняется, пока крышка закрыта.
    if (open) window.setTimeout(() => setIndex((i) => (i + 1) % maps.length), 350);
  };
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="relative grid items-center gap-8 overflow-hidden rounded-3xl bg-orange-400 p-8 text-zinc-950 sm:p-12 lg:grid-cols-[2fr_3fr]">
        <Sparkles sparks={SPARKS} className="text-orange-150" />
        <div className="relative">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">There is a map in this chest</h2>
          <div aria-live="polite" className="mt-3 min-h-44">
            {open ? (
              <>
                <p className="text-xl font-bold">{map.title}</p>
                <p className="mt-1 line-clamp-3 max-w-md">{map.summary}</p>
                <Button href={mapHref(map)} colorClassName={DARK_BUTTON} className="mt-5">{buyLabel(map)}</Button>
              </>
            ) : (
              <>
                <p className="max-w-md">Click it and see what drops. Every map comes from the marketplace.</p>
                <Button href="/marketplace" variant="tertiary" colorClassName={DARK_LINK} className="mt-3">Just show me all maps</Button>
              </>
            )}
          </div>
        </div>
        <button type="button" onClick={click} aria-expanded={open} aria-label={open ? "Close the chest" : "Open the chest"} className="relative mx-auto flex h-[19rem] w-full max-w-xl cursor-pointer items-end justify-center sm:h-[29rem]">
          <span className={`absolute inset-x-0 top-0 mx-auto aspect-video w-full overflow-hidden rounded-2xl border-4 border-[#fbfbff] bg-zinc-800 transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${open ? "-rotate-2 opacity-100" : "translate-y-[70%] scale-[0.25] opacity-0"}`}>
            <Image src={map.shots[0]} alt="" fill quality={90} sizes="(min-width: 640px) 640px, 110vw" className="object-cover" />
          </span>
          {/* Один сундук дважды: верхняя копия — крышка, она опускается. */}
          <span className="relative block aspect-[16/15] w-36 transition-transform active:scale-95 sm:w-52">
            <PixelChest className="absolute inset-0 h-full w-full [clip-path:inset(40%_0_0_0)]" />
            <span className={`absolute inset-0 transition-transform duration-300 motion-reduce:transition-none ${open ? "" : "translate-y-[26.7%]"}`}>
              <PixelChest className="h-full w-full [clip-path:inset(0_0_66.6%_0)]" />
            </span>
          </span>
        </button>
      </div>
    </section>
  );
}
