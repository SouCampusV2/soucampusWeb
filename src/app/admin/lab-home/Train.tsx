import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { mapHref } from "./ui";
import type { ShopMap } from "./shop";

// Пара к ленте флагов: едет сама, под мышкой и при фокусе останавливается.
export function Train({ maps }: { maps: ShopMap[] }) {
  const most = Math.max(...maps.map((m) => m.shots.length));
  const cars = Array.from({ length: most }, (_, i) => maps.slice(0, 4).flatMap((map) => (map.shots[i] ? [{ map, src: map.shots[i] }] : []))).flat();
  return (
    <section className="overflow-hidden py-16 sm:py-28">
      <style>{`@keyframes lab-train{to{transform:translateX(-50%)}}`}</style>
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-4 px-6">
        <div>
          <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">Hop on, pick a world</h2>
          <p className="mt-2 text-zinc-600 dark:text-zinc-400">Ready-made maps from the marketplace.</p>
        </div>
        <Link href="/marketplace" className="group flex h-14 items-center gap-3 rounded-full bg-orange-500 px-7 font-semibold text-zinc-950 hover:bg-orange-600">
          All maps <ArrowRight size={18} weight="bold" aria-hidden className="transition-transform group-hover:translate-x-1" />
        </Link>
      </div>
      <div className="mt-10 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex w-max animate-[lab-train_70s_linear_infinite] hover:[animation-play-state:paused] focus-within:[animation-play-state:paused] motion-reduce:animate-none">
          {[0, 1].map((copy) => (
            <div key={copy} aria-hidden={copy === 1} className="flex gap-4 pr-4">
              {cars.map(({ map, src }, i) => (
                <Link key={src} href={mapHref(map)} tabIndex={copy ? -1 : undefined} className={`flex h-56 shrink-0 items-center overflow-hidden rounded-full p-3 text-zinc-950 transition-colors sm:h-72 ${["bg-lime-300 hover:bg-lime-200", "bg-orange-400 hover:bg-orange-300", "bg-blue-300 hover:bg-blue-200"][i % 3]}`}>
                  <span className="relative block h-full w-72 overflow-hidden rounded-full bg-zinc-200 sm:w-[30rem]">
                    <Image src={src} alt="" fill quality={90} sizes="(min-width: 640px) 520px, 420px" className="object-cover" />
                  </span>
                  <span className="px-7 sm:px-10">
                    <span className="block whitespace-nowrap text-2xl font-bold tracking-tight sm:text-3xl">{map.title}</span>
                    <span className="mt-1 block font-semibold">{map.price}</span>
                  </span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
