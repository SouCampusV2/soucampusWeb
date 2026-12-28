import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Sparkles } from "@/components/Sparkles";
import { mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

function Photo({ map, className, sizes }: { map: ShopMap; className: string; sizes: string }) {
  return (
    <Link href={mapHref(map)} className={`group relative block overflow-hidden rounded-3xl bg-zinc-800 ${className}`}>
      <Image src={map.shots[0]} alt="" fill quality={90} sizes={sizes} className="object-cover" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
      <span className="absolute inset-x-6 bottom-5 flex items-end justify-between gap-4 text-white">
        <span className="text-2xl font-bold tracking-tight">{map.title}</span>
        <ArrowRight size={24} weight="bold" aria-hidden className="mb-1 shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
      </span>
    </Link>
  );
}

const SPARKS = [
  { top: "14%", left: "72%", size: 26, delay: 0 },
  { top: "46%", left: "54%", size: 12, delay: 1.2 },
  { top: "62%", left: "86%", size: 16, delay: 2 },
];

// Плитка цены того же вида, что «15 years in Minecraft» выше на главной.
function Price({ map, className }: { map: ShopMap; className: string }) {
  return (
    <Link href={mapHref(map)} className={`relative flex min-h-40 flex-col justify-between overflow-hidden rounded-3xl p-6 text-zinc-950 transition-colors ${className}`}>
      <span className="text-4xl font-extrabold tracking-tight">{map.price}</span>
      <span className="font-semibold">{map.kind || map.title}</span>
    </Link>
  );
}

export function Bento({ maps }: { maps: ShopMap[] }) {
  const [a, b = maps[0]] = maps;
  return (
    <Shell title="Maps you can play today" text="Ready-made worlds from the marketplace. Download one and jump in.">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:grid-rows-[17rem_12rem]">
        <Photo map={a} className="col-span-2 min-h-72 lg:row-span-2" sizes="(min-width: 1024px) 900px, 150vw" />
        <Price map={a} className="bg-orange-400 hover:bg-orange-300" />
        <Price map={b} className="bg-lime-300 hover:bg-lime-200" />
        <Photo map={b} className="max-lg:col-span-2 max-lg:min-h-56" sizes="(min-width: 1024px) 500px, 150vw" />
        <Link href="/marketplace" className="group relative flex min-h-40 flex-col justify-between overflow-hidden rounded-3xl bg-zinc-950 p-6 text-zinc-50 max-lg:col-span-2 dark:bg-zinc-800">
          <Sparkles sparks={SPARKS} className="text-orange-400" />
          <ArrowRight size={32} weight="bold" aria-hidden className="relative transition-transform duration-300 group-hover:translate-x-1" />
          <span className="relative text-xl font-bold">See all maps</span>
        </Link>
      </div>
    </Shell>
  );
}
