import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { Unbounded } from "next/font/google";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { BlockLandscape, type Land } from "@/components/BlockLandscape";
import { FadeIn } from "@/components/FadeIn";
import type { Product } from "@/lib/products";
import crownhill from "./miniatures/crownhill.webp";
import plot from "./miniatures/plot.webp";
import wharf from "./miniatures/wharf.webp";

const display = Unbounded({ weight: "800", subsets: ["latin"], preload: false });

// Магазин на главной (выбор владельца 29.12). Постройки пока макеты: их рисует
// tools/miniature, туда же пойдут .schem владельца.
// Первая карточка ведёт во весь магазин, дальше карты, у которых есть своя
// миниатюра (MOODS, ключ — slug карты), последняя — заказ. Снятая с витрины
// карта пропадает сама.
// У каждой карточки свой биом: цвета фона и блоков постройки из одной гаммы
// (BIOMES в tools/miniature/scenes.mjs). ramp: от ближнего плана к небу.
type Mood = { image: StaticImageData; land: Land; ramp: string[]; ink: string };
const MOODS: Record<string, Mood> = {
  "hollow-wharf": { image: wharf, land: "sea", ramp: ["#0a1a4a", "#173fae", "#236ffe", "#51a2ff", "#bedbff"], ink: "#51a2ff" },
};
const ALL: Mood = { image: crownhill, land: "mesa", ramp: ["#3a1409", "#8f3414", "#cf5a1f", "#ee8a35", "#ffd08a"], ink: "#ffc18a" };
const OWN: Mood = { image: plot, land: "forest", ramp: ["#12290a", "#2b5713", "#4f8f1f", "#8ecb3c", "#e9f8a6"], ink: "#cdf27a" };

function Poster({ href, title, facts, action, mood, className = "" }: { href: string; title: string; facts: [string, string][]; action: string; mood: Mood; className?: string }) {
  return (
    <Link href={href} className={`group relative isolate flex min-h-[38rem] flex-col justify-end overflow-hidden rounded-3xl bg-[#0c0b10] p-6 text-(--ink) focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-orange-500 lg:min-h-[42rem] ${className}`} style={{ "--ink": mood.ink } as React.CSSProperties}>
      <span className="absolute inset-0 -z-20" style={{ background: `linear-gradient(${mood.ramp[3]}, ${mood.ramp[1]} 50%, #0c0b10)` }} />
      <BlockLandscape land={mood.land} ramp={mood.ramp} className="absolute inset-0 -z-10" />
      <span className="absolute inset-x-2 top-4 -z-[5] h-[22rem] transition-transform duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:-translate-y-3 motion-reduce:transition-none lg:h-[27rem]">
        <Image src={mood.image} alt="" fill quality={90} sizes="(min-width: 768px) 480px, 100vw" className="animate-[shop-float_7s_ease-in-out_infinite] object-contain drop-shadow-[0_26px_26px_rgba(0,0,0,0.55)] motion-reduce:animate-none" />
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

export function HomeShop({ products }: { products: Product[] }) {
  if (products.length === 0) return null;
  // В базе preview этих карт нет, там под миниатюры встают любые другие, чтобы
  // секцию было видно. На проде чужая карта под картинкой бухты — обман.
  const spare = process.env.VERCEL_ENV === "production" ? [] : products.filter((p) => !MOODS[p.slug]);
  const maps = Object.entries(MOODS).flatMap(([slug, mood]) => {
    const map = products.find((p) => p.slug === slug) ?? spare.shift();
    return map ? [{ map, mood }] : [];
  });
  const three = maps.length === 1;
  const styles = [...new Set(products.flatMap((p) => p.specs.themes))].slice(0, 2).join(", ");
  const free = products.some((p) => p.price === "Free");
  const paid = products.some((p) => p.price !== "Free");
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <style>{`@keyframes shop-float{50%{translate:0 -10px}}`}</style>
      <FadeIn>
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
          Ready-made Minecraft maps
        </h2>
        <p className="mt-2 max-w-xl text-zinc-600 dark:text-zinc-400">
          Download one from the marketplace today, or order your own.
        </p>
      </FadeIn>
      <div className={`mt-10 grid gap-4 md:grid-cols-2 ${three ? "lg:grid-cols-3" : ""}`}>
        <Poster
          href="/marketplace"
          title="All maps"
          facts={known([["Made for", "Your server"], ["Style", styles], ["Download", "Instant"], ["Price", free && paid ? "Free and paid" : free ? "Free" : "Paid"]])}
          action="Browse all maps"
          mood={ALL}
        />
        {maps.map(({ map: { slug, title, price, specs }, mood }) => (
          <Poster
            key={slug}
            href={`/marketplace/${slug}`}
            title={title}
            facts={known([["Made for", specs.mapTypes[0]], ["Style", specs.themes[0]], ["Size", specs.mapSize], ["Price", price]])}
            action={price === "Free" ? "Get it free" : `Get it for ${price}`}
            mood={mood}
          />
        ))}
        <Poster href="/contact" title="Your world" facts={[["Made for", "You"], ["Style", "Any"], ["Size", "Any"], ["Price", "On order"]]} action="Order a map" mood={OWN} className={three ? "md:max-lg:col-span-2" : ""} />
      </div>
    </section>
  );
}

/** Убирает строки, которых у карты нет. */
function known(facts: [string, string | null | undefined][]): [string, string][] {
  return facts.filter((f): f is [string, string] => Boolean(f[1]));
}
