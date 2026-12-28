"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { Button } from "@/components/Button";
import { Sparkles } from "@/components/Sparkles";
import { buyLabel, DARK_BUTTON, mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const FACE = "absolute inset-0 overflow-hidden rounded-3xl p-3 [backface-visibility:hidden]";
const COLOR = ["bg-orange-400", "bg-lime-300", "bg-blue-300"];

function Card({ map, color, tilt }: { map: ShopMap; color: string; tilt: string }) {
  const [back, setBack] = useState(false);
  return (
    <div className={`w-full max-w-sm transition-transform duration-300 hover:rotate-0 ${tilt} [perspective:1400px]`}>
      <div className={`relative aspect-[5/7] transition-transform duration-600 ease-[cubic-bezier(0.23,1,0.32,1)] [transform-style:preserve-3d] motion-reduce:transition-none ${back ? "[transform:rotateY(180deg)]" : ""}`}>
        <button type="button" onClick={() => setBack(true)} inert={back} className={`${FACE} ${color} flex cursor-pointer flex-col text-left text-zinc-950`}>
          <span className="relative block w-full flex-1 overflow-hidden rounded-2xl bg-zinc-200">
            <Image src={map.shots[0]} alt="" fill quality={90} sizes="900px" className="object-cover" />
            <Sparkles />
          </span>
          <span className="flex items-center justify-between gap-4 px-3 pb-3 pt-5">
            <span>
              <span className="block text-2xl font-bold tracking-tight">{map.title}</span>
              <span className="font-semibold">{map.price}</span>
            </span>
            <ArrowsClockwise size={28} weight="bold" aria-hidden />
          </span>
        </button>
        <div inert={!back} className={`${FACE} ${color} [transform:rotateY(180deg)]`}>
          <div className="flex h-full flex-col justify-between rounded-2xl bg-[#fbfbff] p-6 text-zinc-950">
            <div>
              <p className="text-2xl font-bold tracking-tight">{map.title}</p>
              <p className="mt-1 font-semibold text-zinc-600">{map.kind}</p>
              <p className="mt-5 line-clamp-6">{map.summary}</p>
            </div>
            <div className="flex flex-col gap-2">
              <Button href={mapHref(map)} colorClassName={DARK_BUTTON}>{buyLabel(map)}</Button>
              <button type="button" onClick={() => setBack(false)} className="h-11 cursor-pointer font-semibold underline decoration-2 underline-offset-4">Flip back</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Cards({ maps }: { maps: ShopMap[] }) {
  return (
    <Shell title="Collect a world" text="Tap a card to see what's on the back.">
      <div className="flex flex-col items-center justify-center gap-10 md:flex-row md:gap-14">
        {maps.slice(0, 3).map((map, i) => (
          <Card key={map.slug} map={map} color={COLOR[i]} tilt={i % 2 ? "rotate-2" : "-rotate-2"} />
        ))}
      </div>
      <div className="mt-12 flex justify-center">
        <Button href="/marketplace" variant="secondary">See all maps</Button>
      </div>
    </Shell>
  );
}
