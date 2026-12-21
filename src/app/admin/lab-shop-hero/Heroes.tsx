import Image from "next/image";
import Link from "next/link";
import { Unbounded } from "next/font/google";
import { SealCheck } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/Button";
import { creatorHref } from "@/lib/creators";
import { SHOP_CATEGORIES, isFreeMap, sortByCollection, type Product } from "@/lib/products";
import { FoxBody, FoxHead } from "./FoxSkin";

// Четыре варианта первого экрана магазина с лисой (просьба владельца 22.12).
// Данные настоящие — карты витрины; скидок нет, потому что их нет на сайте.

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });
const H1 = `${displayFont.className} tracking-tight text-zinc-950 dark:text-zinc-50`;
const LEAD = "text-zinc-600 dark:text-zinc-300";

const mapHref = (p: Product) => `/marketplace/${p.slug}`;
const priceOf = (p: Product) => (isFreeMap(p.priceCents, p.buyUrl) ? "Free" : p.buyUrl && p.priceCents === 0 ? "BuiltByBit" : p.price);

function PriceTag({ product }: { product: Product }) {
  return (
    <span className="rounded-full bg-zinc-950 px-2.5 py-1 text-xs font-bold text-zinc-50">{priceOf(product)}</span>
  );
}

function Bubble({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={`relative rounded-2xl bg-[#fbfbff] px-4 py-2.5 text-sm font-semibold text-zinc-950 shadow-lg ${className}`}>
      {children}
      <span aria-hidden className="absolute -bottom-1.5 right-8 h-3.5 w-3.5 rotate-45 bg-[#fbfbff]" />
    </p>
  );
}

/** 1. Лавка: лиса за прилавком, на прилавке три карты. */
export function HeroStall({ products }: { products: Product[] }) {
  const goods = sortByCollection(products, "popular").slice(0, 3);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-orange-100 dark:bg-zinc-900">
      <div className="grid items-end gap-x-8 lg:grid-cols-[5fr_6fr]">
        <div className="p-7 sm:p-12 lg:self-center">
          <h1 className={`${H1} text-4xl sm:text-5xl`}>Marketplace</h1>
          <p className={`${LEAD} mt-4 max-w-md text-lg`}>
            Ready-made maps and builds. Pick one and download it right away.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="/marketplace?collection=all" size="md">See all maps</Button>
            <Button href="/marketplace?category=free" size="md" variant="secondary">Free maps</Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-xl px-5 pt-0 sm:px-8 lg:max-w-none lg:pt-10 lg:pr-12">
          {/* Навес: полосы с пиксельной бахромой. */}
          <div aria-hidden className="relative z-10 -mx-2 flex h-14 overflow-hidden rounded-t-lg sm:h-20">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className={`flex-1 rounded-b-lg ${i % 2 ? "bg-[#fbfbff]" : "bg-orange-500"}`} />
            ))}
          </div>
          {/* Задняя стенка: без неё тёмное пальто сливалось с тёмной темой. */}
          <div aria-hidden className="absolute inset-x-5 bottom-0 top-10 bg-orange-200 dark:bg-zinc-700 sm:inset-x-8 lg:right-12" />
          <span aria-hidden className="absolute bottom-0 left-8 top-10 w-2.5 bg-[#7a4b2a]" />
          <span aria-hidden className="absolute bottom-0 right-8 top-10 w-2.5 bg-[#7a4b2a] lg:right-[3.75rem]" />
          <FoxBody crop="waist" className="z-[1] mx-auto mt-10 w-36 sm:mt-12 sm:w-52" />
          <div className="relative z-10 -mt-7 rounded-t-lg border-t-8 border-[#a8683a] bg-[#8a5530] px-4 pb-5 sm:-mt-9 sm:px-6">
            <ul className="grid -translate-y-5 grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
              {goods.map((p, i) => (
                <li key={p.id} className={i === 2 ? "hidden sm:block" : ""}>
                  <Link href={mapHref(p)} className="group block overflow-hidden rounded-xl bg-[#fbfbff] shadow-md transition-transform hover:-translate-y-1.5">
                    <span className="relative block aspect-[4/3]">
                      <Image src={p.image} alt="" fill sizes="220px" quality={90} className="object-cover" />
                      <span className="absolute bottom-1.5 left-1.5"><PriceTag product={p} /></span>
                    </span>
                    <span className="block truncate px-2.5 py-2 text-xs font-bold text-zinc-950 sm:text-sm">{p.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/** 2. Выбор лисы: фото одной карты во всю ширину, лиса на его фоне. */
export function HeroPick({ products }: { products: Product[] }) {
  const pick = sortByCollection(products, "popular")[0];
  return (
    <section className="relative flex min-h-[34rem] items-end overflow-hidden rounded-3xl bg-zinc-900 sm:min-h-[32rem] sm:items-center">
      <Image src={pick.image} alt="" fill sizes="(min-width: 1280px) 80rem, 100vw" quality={90} className="object-cover" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-zinc-950/60 to-transparent to-50%" />
      <div className="relative m-4 max-w-md rounded-3xl border border-zinc-950/[0.06] bg-[#fbfbff]/85 p-6 backdrop-blur-xl dark:border-zinc-50/[0.08] dark:bg-zinc-950/80 sm:m-10 sm:p-9">
        <h1 className={`${H1} text-3xl sm:text-4xl`}>Marketplace</h1>
        <p className={`${LEAD} mt-3`}>Ready-made maps and builds, yours to download right away.</p>
        <div className="mt-6 border-t border-zinc-950/10 pt-5 dark:border-zinc-50/10">
          <p className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{pick.title}</p>
          <p className={`${LEAD} mt-1 line-clamp-2 text-sm`}>{pick.summary}</p>
          <div className="mt-5 flex items-center gap-4">
            <Button href={mapHref(pick)} size="md">View map</Button>
            <span className="text-2xl font-extrabold text-zinc-950 dark:text-zinc-50">{priceOf(pick)}</span>
          </div>
        </div>
      </div>
      <div className="absolute right-3 top-5 sm:bottom-0 sm:right-12 sm:top-auto lg:right-24">
        <Bubble className="mb-4 ml-auto hidden w-fit sm:block">Start with this one</Bubble>
        <FoxBody className="ml-auto w-20 sm:w-40 lg:w-48" />
      </div>
    </section>
  );
}

/** 3. Лиса выглядывает: самый низкий вариант, каталог сразу под ним. */
export function HeroPeek({ products }: { products: Product[] }) {
  const free = products.filter((p) => isFreeMap(p.priceCents, p.buyUrl)).length;
  const chips = SHOP_CATEGORIES.filter((c) => c.slug === "free" ? free > 0 : products.some((p) => p.category === c.slug)).slice(0, 6);
  return (
    <section className="pt-6 text-center sm:pt-10">
      <h1 className={`${H1} text-4xl sm:text-6xl`}>Marketplace</h1>
      <p className={`${LEAD} mx-auto mt-4 max-w-xl text-lg`}>
        Ready-made maps and builds. Pick one and download it right away.
      </p>
      <div className="relative mt-24 sm:mt-28">
        {/* Голова за верхним краем плашки: видны уши-лоб и глаза. */}
        <div className="absolute -top-[4.9rem] left-1/2 -translate-x-1/2 sm:-top-24">
          <FoxHead follow className="w-28 sm:w-[8.5rem]" />
        </div>
        <div className="relative rounded-3xl bg-orange-500 px-5 py-7 dark:bg-orange-400 sm:px-10">
          <span aria-hidden className="absolute -top-2 left-1/2 ml-12 h-5 w-9 bg-[#ae5838] sm:ml-16" />
          <span aria-hidden className="absolute -top-2 left-1/2 -ml-[5.25rem] h-5 w-9 bg-[#ae5838] sm:-ml-[6.25rem]" />
          <p className="text-lg font-bold text-zinc-950">What are you building?</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            {chips.map((c) => (
              <Link key={c.slug} href={`/marketplace?category=${c.slug}`} className="inline-flex h-11 items-center rounded-full bg-[#fbfbff] px-5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-zinc-950 hover:text-zinc-50">
                {c.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** 4. Плитки: лиса, новая карта, паки или бесплатное, авторы. */
export function HeroTiles({ products }: { products: Product[] }) {
  const newest = sortByCollection(products, "recent")[0];
  const packs = products.filter((p) => p.category === "assets");
  const free = products.filter((p) => isFreeMap(p.priceCents, p.buyUrl));
  const second = packs.length > 0
    ? { title: "Asset packs", text: "Trees, props and parts for your own maps", href: "/marketplace?category=assets", item: packs[0] }
    : { title: "Free maps", text: "Download and play, no payment", href: "/marketplace?category=free", item: free[0] ?? products[0] };
  const creators = [...new Map(products.filter((p) => p.creator).map((p) => [p.creator!.handle, p.creator!])).values()].slice(0, 4);
  return (
    <section className="grid gap-4 lg:grid-cols-12 lg:grid-rows-2">
      <div className="relative flex min-h-[24rem] overflow-hidden rounded-3xl bg-orange-500 dark:bg-orange-400 lg:col-span-6 lg:row-span-2">
        <div className="relative z-10 p-7 sm:p-10">
          <h1 className={`${displayFont.className} text-3xl tracking-tight text-zinc-950 sm:text-5xl`}>Marketplace</h1>
          <p className="mt-4 max-w-xs text-lg font-medium text-zinc-950">Ready-made maps and builds. Pick one and download it right away.</p>
          <Button href="/marketplace?collection=all" size="md" className="mt-7" colorClassName="bg-zinc-950 text-zinc-50 hover:bg-zinc-800">See all maps</Button>
        </div>
        <div className="absolute -bottom-24 right-9 sm:-bottom-32 sm:right-14">
          <FoxBody className="w-32 sm:w-52" />
        </div>
      </div>
      <Link href={mapHref(newest)} className="group relative min-h-52 overflow-hidden rounded-3xl bg-zinc-900 lg:col-span-6">
        <Image src={newest.image} alt="" fill sizes="(min-width: 1024px) 40rem, 100vw" quality={90} className="object-cover transition-transform duration-500 group-hover:scale-105" />
        <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-zinc-950/85 to-transparent to-70%" />
        <span className="absolute inset-x-6 bottom-5 flex items-end justify-between gap-4 text-zinc-50">
          <span><span className="block text-sm font-medium">Just added</span><span className="block text-2xl font-bold">{newest.title}</span></span>
          <PriceTag product={newest} />
        </span>
      </Link>
      <Link href={second.href} className="group relative min-h-60 overflow-hidden rounded-3xl bg-lime-300 p-6 text-zinc-950 dark:bg-lime-400 lg:col-span-3">
        <span className="block text-xl font-bold">{second.title}</span>
        <span className="mt-1 block text-sm font-medium">{second.text}</span>
        <span className="absolute -bottom-3 left-6 right-6 top-28 block overflow-hidden rounded-t-xl transition-transform group-hover:-translate-y-2">
          <Image src={second.item.image} alt="" fill sizes="20rem" quality={90} className="object-cover" />
        </span>
      </Link>
      <div className="min-h-52 rounded-3xl bg-blue-200 p-6 text-zinc-950 dark:bg-blue-300 lg:col-span-3">
        <p className="text-xl font-bold">Creators</p>
        <ul className="mt-3 space-y-1.5">
          {creators.map((c) => (
            <li key={c.handle}>
              <Link href={creatorHref(c.handle)} className="inline-flex items-center gap-1.5 font-semibold hover:underline">
                {c.username}{c.isVerified && <SealCheck size={16} weight="fill" aria-label="Verified creator" />}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
