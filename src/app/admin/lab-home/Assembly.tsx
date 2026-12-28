"use client";

import { useState } from "react";
import { Button } from "@/components/Button";
import { IsoCanvas } from "./IsoCanvas";
import { buyLabel, DARK_BUTTON, DARK_LINK, mapHref } from "./ui";
import { arena, castle } from "./voxels";
import type { ShopMap } from "./shop";

const WORLDS = [castle(), arena()];

export function Assembly({ maps }: { maps: ShopMap[] }) {
  const [active, setActive] = useState(0);
  const map = maps[active];
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <div className="grid items-center gap-8 overflow-hidden rounded-3xl bg-blue-300 p-8 text-zinc-950 sm:p-12 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Already built. Just press play.</h2>
          <div className="mt-8 flex flex-wrap gap-2">
            {maps.slice(0, 2).map((m, i) => (
              <button key={m.slug} type="button" aria-pressed={i === active} onClick={() => setActive(i)} className={`cursor-pointer rounded-2xl px-5 py-3 text-lg font-semibold transition-colors ${i === active ? "bg-zinc-950 text-zinc-50" : "bg-blue-200 hover:bg-blue-150"}`}>
                {m.title}
              </button>
            ))}
          </div>
          <p aria-live="polite" className="mt-5 line-clamp-4 min-h-24 max-w-md">{map.summary}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Button href={mapHref(map)} colorClassName={DARK_BUTTON}>{buyLabel(map)}</Button>
            <Button href="/marketplace" variant="tertiary" colorClassName={DARK_LINK}>All maps</Button>
          </div>
        </div>
        <IsoCanvas blocks={WORLDS[active]} className="aspect-square w-full" />
      </div>
    </section>
  );
}
