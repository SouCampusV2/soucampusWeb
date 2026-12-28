import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Storefront } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/Button";
import { FadeIn } from "@/components/FadeIn";
import { ProductCard } from "@/components/ProductCard";
import { BASE_RATE } from "@/lib/pricing";
import type { Product } from "@/lib/products";
import type { Project } from "@/lib/projects";
import { Hotbar } from "./Hotbar";

// Четыре варианта секции «магазин» для главной. Все берут настоящие карты
// витрины и не ломаются, когда карт две.

export const SECTION = "mx-auto w-full max-w-6xl px-6 py-16 sm:py-28";
export const H2 = "text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl";
export const LEAD = "mt-2 max-w-xl text-zinc-600 dark:text-zinc-400";

/** Короткие характеристики карты: тип, стиль, масштаб — что заполнено. */
export function specChips(map: Product): string[] {
  const { mapTypes, themes, mapSize } = map.specs;
  return [mapTypes[0], themes[0], mapSize].filter((x): x is string => Boolean(x));
}

/** Крупный кадр: второй снимок галереи. На обложке впечатаны рамка и плашки. */
const photo = (map: Product) => map.images[1] ?? map.image;

type Props = { maps: Product[]; projects: Project[] };

// М1. Полка: две свежие карты и оранжевая плитка со входом в магазин.
export function ShopShelf({ maps }: Props) {
  return (
    <section className={SECTION}>
      <FadeIn>
        <h2 className={H2}>Need a map today?</h2>
        <p className={LEAD}>The shop has finished builds. Pay, download, load the world.</p>
      </FadeIn>
      <FadeIn y={24} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {maps.slice(0, 2).map((map) => (
          <ProductCard key={map.id} product={map} />
        ))}
        <Link
          href="/marketplace"
          className="group flex min-h-56 flex-col justify-between rounded-2xl bg-orange-400 p-6 text-zinc-950 transition-colors hover:bg-orange-500 sm:col-span-2 lg:col-span-1"
        >
          <Storefront size={44} weight="fill" aria-hidden />
          <span>
            <span className="block text-2xl font-bold tracking-tight">Open the marketplace</span>
            <span className="mt-2 flex items-end justify-between gap-4">
              <span className="max-w-[16rem] text-sm">Every map stays in your account, so you can download it again.</span>
              <ArrowRight size={28} weight="bold" aria-hidden className="shrink-0 transition-transform duration-300 group-hover:translate-x-1" />
            </span>
          </span>
        </Link>
      </FadeIn>
    </section>
  );
}

// М2. Хотбар: карта во всю ширину, снизу слоты как в игре.
export function ShopHotbar({ maps }: Props) {
  return (
    <section className={SECTION}>
      <FadeIn>
        <h2 className={H2}>Pick one and play</h2>
        <p className={LEAD}>Finished maps from the shop, ready to download.</p>
      </FadeIn>
      <FadeIn y={24} className="mt-10">
        <Hotbar
          maps={maps.slice(0, 9).map((map) => ({
            slug: map.slug,
            title: map.title,
            image: photo(map),
            price: map.price,
            summary: map.summary,
          }))}
        />
      </FadeIn>
    </section>
  );
}

// М3. Два пути: заказать свою или взять готовую. Факты — из FAQ и pricing.ts.
export function ShopTwoWays({ maps, projects }: Props) {
  const map = maps[0];
  const project = [...projects].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  const cheapest = maps.filter((m) => m.priceCents > 0).sort((a, b) => a.priceCents - b.priceCents)[0];
  const ways = [
    {
      title: "Built for you",
      image: project?.image,
      alt: project?.title ?? "",
      rows: [
        ["Price", `By size. 100×100 is ${100 * BASE_RATE}€`],
        ["Wait", "About a week for 150×150"],
        ["Yours to", "Use, change and publish"],
      ],
      cta: <Button href="/contact" variant="secondary" pageTransition>Order a build</Button>,
    },
    {
      title: "Ready in the shop",
      image: photo(map),
      alt: map.title,
      rows: [
        ["Price", cheapest ? `From ${cheapest.price}` : "Free"],
        ["Wait", "None, it downloads right away"],
        ["Yours to", "Play, host and edit, not resell"],
      ],
      cta: <Button href="/marketplace">Open the marketplace</Button>,
    },
  ];
  return (
    <section className={SECTION}>
      <FadeIn>
        <h2 className={H2}>Two ways to get a map</h2>
        <p className={LEAD}>Order your own, or take one that is already built.</p>
      </FadeIn>
      <FadeIn y={24} className="mt-10 grid gap-4 md:grid-cols-2">
        {ways.map((way) => (
          <div key={way.title} className="flex flex-col overflow-hidden rounded-3xl bg-zinc-100 dark:bg-zinc-900">
            <div className="relative aspect-video bg-zinc-200 dark:bg-zinc-800">
              {way.image && (
                <Image src={way.image} alt={way.alt} fill quality={90} sizes="(min-width: 1152px) 544px, (min-width: 768px) 50vw, 100vw" className="object-cover" />
              )}
            </div>
            <div className="flex flex-1 flex-col p-6 sm:p-8">
              <h3 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{way.title}</h3>
              <dl className="mb-8 mt-5 divide-y divide-zinc-200 dark:divide-zinc-800">
                {way.rows.map(([name, value]) => (
                  <div key={name} className="grid grid-cols-[5.5rem_1fr] gap-3 py-3">
                    <dt className="text-zinc-500 dark:text-zinc-400">{name}</dt>
                    <dd className="font-semibold text-zinc-950 dark:text-zinc-50">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-auto">{way.cta}</div>
            </div>
          </div>
        ))}
      </FadeIn>
    </section>
  );
}

// М4. Список: крупные названия строками, фото строки проявляется под курсором.
export function ShopList({ maps }: Props) {
  return (
    <section className={SECTION}>
      <FadeIn className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h2 className={H2}>Fresh in the shop</h2>
          <p className={LEAD}>Maps you can download now instead of waiting for a build.</p>
        </div>
        <Button href="/marketplace" variant="tertiary">See all maps</Button>
      </FadeIn>
      <FadeIn y={24} className="mt-8">
        <ul className="grid gap-3">
          {maps.slice(0, 4).map((map) => (
            <li key={map.id}>
              <Link
                href={`/marketplace/${map.slug}`}
                className="group relative flex min-h-40 items-end overflow-hidden rounded-3xl bg-zinc-950 p-6 sm:min-h-48 sm:items-center sm:p-10"
              >
                <Image
                  src={photo(map)}
                  alt=""
                  fill
                  quality={90}
                  sizes="(min-width: 1152px) 1104px, 100vw"
                  className="object-cover opacity-80 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100"
                />
                <span className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-black/50" />
                <span className="relative flex w-full flex-wrap items-center justify-between gap-x-8 gap-y-3 text-white">
                  <span>
                    <span className="block text-3xl font-extrabold tracking-tight sm:text-5xl">{map.title}</span>
                    <span className="mt-2 block text-sm text-white/85">{specChips(map).join(", ")}</span>
                  </span>
                  <span className="flex items-center gap-4">
                    <span className="text-xl font-bold">{map.price}</span>
                    <span className="flex size-12 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm transition-colors duration-300 group-hover:bg-orange-500 group-hover:text-zinc-950">
                      <ArrowRight size={20} weight="bold" aria-hidden />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </FadeIn>
    </section>
  );
}
