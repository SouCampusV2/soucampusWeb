"use client";

import { useState } from "react";
import Link from "next/link";
import { IsoCanvas } from "./IsoCanvas";
import { mapHref, Shell } from "./ui";
import { arena, castle, plot, type Block } from "./voxels";
import type { ShopMap } from "./shop";

function Tile({ href, title, note, blocks, color }: { href: string; title: string; note: string; blocks: Block[]; color: string }) {
  const [run, setRun] = useState(0);
  return (
    <Link href={href} onPointerEnter={(e) => e.pointerType === "mouse" && setRun((n) => n + 1)} className={`flex flex-col rounded-3xl p-6 text-zinc-950 transition-colors ${color}`}>
      <IsoCanvas blocks={blocks} run={run} className="aspect-[5/6] w-full max-md:aspect-[4/3]" />
      <span className="mt-4 text-2xl font-bold tracking-tight">{title}</span>
      <span className="mt-1 font-semibold">{note}</span>
    </Link>
  );
}

const WORLDS = [castle(), arena()];
const PLOT = plot();
const COLORS = ["bg-orange-300 hover:bg-orange-250", "bg-lime-300 hover:bg-lime-250"];

export function Miniatures({ maps }: { maps: ShopMap[] }) {
  return (
    <Shell title="Take a whole world home" text="Ready to download, or built just for you.">
      <div className="grid gap-4 md:grid-cols-3">
        {maps.slice(0, 2).map((map, i) => (
          <Tile key={map.slug} href={mapHref(map)} title={map.title} note={map.price} blocks={WORLDS[i]} color={COLORS[i]} />
        ))}
        <Tile href="/contact" title="Your own world" note="Built on order" blocks={PLOT} color="bg-blue-300 hover:bg-blue-250" />
      </div>
    </Shell>
  );
}
