"use client";

import { useState } from "react";
import { MoonStars, Sun } from "@phosphor-icons/react";
import { Button } from "@/components/Button";
import { IsoCanvas } from "./IsoCanvas";
import { DARK_BUTTON } from "./ui";
import { stall } from "./voxels";
import type { ShopMap } from "./shop";

const STALL = stall();

export function Stall({ maps }: { maps: ShopMap[] }) {
  const [night, setNight] = useState(false);
  const free = maps.some((m) => m.price === "Free");
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className={`relative grid items-center gap-8 overflow-hidden rounded-3xl p-8 transition-colors duration-700 sm:p-12 lg:grid-cols-[2fr_3fr] ${night ? "bg-[#141a3c] text-zinc-50" : "bg-lime-300 text-zinc-950"}`}>
        <div className="max-lg:order-last">
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{night ? "Still open, by the way" : "The map shop is open"}</h2>
          <p className="mt-3 max-w-sm text-lg">
            Spawns, arenas and whole worlds, ready to download.{free && " Some of them cost nothing."}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button href="/marketplace" colorClassName={night ? "rounded-full bg-orange-400 text-zinc-950 hover:bg-orange-300" : DARK_BUTTON}>Come in</Button>
            <button type="button" onClick={() => setNight(!night)} aria-pressed={night} className={`flex h-12 cursor-pointer items-center gap-2 rounded-full border-2 px-6 font-semibold transition-colors sm:h-14 ${night ? "border-zinc-50/40 hover:border-zinc-50" : "border-zinc-950/40 hover:border-zinc-950"}`}>
              {night ? <Sun size={20} weight="bold" aria-hidden /> : <MoonStars size={20} weight="bold" aria-hidden />}
              {night ? "Bring the sun back" : "Visit at night"}
            </button>
          </div>
        </div>
        <IsoCanvas blocks={STALL} night={night} className="aspect-square w-full" />
      </div>
    </section>
  );
}
