import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { Unbounded } from "next/font/google";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { Biome, type Land } from "./Biome";
import { buyLabel, mapHref, Shell } from "./ui";
import crownhill from "./miniatures/crownhill.webp";
import plot from "./miniatures/plot.webp";
import wharf from "./miniatures/wharf.webp";
import type { ShopMap } from "./shop";

const display = Unbounded({ weight: "800", subsets: ["latin"] });

// Выбор владельца 29.12, в проработке. Постройки пока макеты: их рисует
// tools/miniature, туда же пойдут .schem владельца.
// У каждой карточки свой биом: цвета фона и блоков постройки из одной гаммы
// (BIOMES в tools/miniature/scenes.mjs). ramp: от ближнего плана к небу.
type Mood = { image: StaticImageData; land: Land; ramp: string[]; ink: string };
const MOODS: Mood[] = [
  { image: crownhill, land: "mesa", ramp: ["#3a1409", "#8f3414", "#cf5a1f", "#ee8a35", "#ffd08a"], ink: "#ffc18a" },
  { image: wharf, land: "sea", ramp: ["#06233f", "#0d4f8c", "#1c86cc", "#5bb8e6", "#c9f1f7"], ink: "#a5e4f2" },
];
const OWN: Mood = { image: plot, land: "forest", ramp: ["#12290a", "#2b5713", "#4f8f1f", "#8ecb3c", "#e9f8a6"], ink: "#cdf27a" };

function Poster({ href, title, facts, action, mood, className = "" }: { href: string; title: string; facts: [string, string][]; action: string; mood: Mood; className?: string }) {
  return (
    <Link href={href} className={`group relative isolate flex min-h-[38rem] flex-col justify-end overflow-hidden rounded-3xl bg-[#0c0b10] p-6 text-(--ink) focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-orange-500 lg:min-h-[42rem] ${className}`} style={{ "--ink": mood.ink } as React.CSSProperties}>
      <span className="absolute inset-0 -z-20" style={{ background: `linear-gradient(${mood.ramp[3]}, ${mood.ramp[1]} 50%, #0c0b10)` }} />
      <Biome land={mood.land} ramp={mood.ramp} className="absolute inset-0 -z-10" />
      <span className="absolute inset-x-2 top-4 -z-[5] h-[22rem] transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-3 motion-reduce:transition-none lg:h-[27rem]">
        <Image src={mood.image} alt="" fill quality={90} sizes="(min-width: 768px) 480px, 100vw" className="animate-[lab-float_7s_ease-in-out_infinite] object-contain drop-shadow-[0_26px_26px_rgba(0,0,0,0.55)] motion-reduce:animate-none" />
      </span>
      <span className={`${display.className} text-[1.7rem] leading-tight transition-colors duration-300 group-hover:text-[#fbfbff]`}>{title}</span>
      <span className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
        {facts.map(([label, value]) => (
          <span key={label}>
            <span className="block text-xs opacity-80">{label}</span>
            <span className="block font-bold leading-snug">{value}</span>
          </span>
        ))}
      </span>
      <span className="mt-5 flex items-center justify-between border-t border-current/25 pt-4 font-bold transition-colors duration-300 group-hover:text-[#fbfbff]">
        {action}
        <ArrowRight size={22} weight="bold" aria-hidden />
      </span>
    </Link>
  );
}

export function Miniatures({ maps }: { maps: ShopMap[] }) {
  return (
    <Shell title="Take a whole world home" text="Ready to download, or built just for you.">
      <style>{`@keyframes lab-float{50%{translate:0 -10px}}`}</style>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {maps.slice(0, 2).map((map, i) => (
          <Poster
            key={map.slug}
            href={mapHref(map)}
            title={map.title}
            facts={[...map.facts, ["Price", map.price]]}
            action={buyLabel(map)}
            mood={MOODS[i]}
          />
        ))}
        <Poster href="/contact" title="Your world" facts={[["Made for", "You"], ["Style", "Any"], ["Size", "Any"], ["Price", "On order"]]} action="Order a map" mood={OWN} className="md:max-lg:col-span-2" />
      </div>
    </Shell>
  );
}
