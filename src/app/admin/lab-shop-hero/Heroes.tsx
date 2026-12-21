"use client";

import { useState } from "react";
import Image from "next/image";
import { Unbounded } from "next/font/google";
import { Button } from "@/components/Button";
import { sortByCollection, type Product } from "@/lib/products";
import { FoxRunner } from "./FoxRunner";

// Три места, где может жить бегающая лиса. Сама лиса везде одна и та же.

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });
const LINES = [
  "Hey! Looking for a map?",
  "Some of these maps are free.",
  "Click anywhere, I'll run there!",
  "Don't break my blocks!",
];

function Photo({ product, show = true }: { product: Product; show?: boolean }) {
  return (
    <Image
      src={product.image} alt="" fill quality={90} sizes="(min-width: 1440px) 90rem, 100vw"
      className={`object-cover transition-opacity duration-700 ${show ? "opacity-100" : "opacity-0"}`}
    />
  );
}

const BANNER = "relative isolate flex min-h-[30rem] overflow-hidden rounded-3xl bg-zinc-900 sm:min-h-[34rem]";
const SHADE = "absolute inset-0 bg-gradient-to-b from-zinc-950/75 via-zinc-950/35 to-zinc-950/10";

/** 1. Фото постройки во всю ширину, лиса бегает по нижней кромке. */
export function HeroBanner({ products }: { products: Product[] }) {
  return (
    <section className={`${BANNER} justify-center`}>
      <Photo product={sortByCollection(products, "popular")[0]} />
      <div aria-hidden className={SHADE} />
      <div className="relative px-6 pt-16 text-center sm:pt-24">
        <h1 className={`${displayFont.className} text-4xl tracking-tight text-zinc-50 sm:text-6xl`}>Marketplace</h1>
        <p className="mx-auto mt-4 max-w-md text-lg text-zinc-100">Ready-made maps and builds. Pick one and download it right away.</p>
      </div>
      <FoxRunner lines={LINES} />
    </section>
  );
}

/** 2. Экскурсия: лиса убегает за край, кадр меняется, она возвращается
 *  и называет следующую карту. */
export function HeroTour({ products }: { products: Product[] }) {
  const [index, setIndex] = useState(0);
  const maps = sortByCollection(products, "popular").slice(0, 4);
  const map = maps[index] ?? maps[0];
  return (
    <section className={BANNER}>
      {maps.map((p, i) => <Photo key={p.id} product={p} show={i === index} />)}
      <div aria-hidden className={SHADE} />
      <div className="relative px-7 pt-12 sm:px-12 sm:pt-16">
        <h1 className={`${displayFont.className} text-4xl tracking-tight text-zinc-50 sm:text-6xl`}>Marketplace</h1>
        <p className="mt-4 max-w-md text-lg text-zinc-100">Ready-made maps and builds. Pick one and download it right away.</p>
        <div className="mt-7"><Button href={`/marketplace/${map.slug}`} size="md">See {map.title}</Button></div>
      </div>
      <FoxRunner lines={maps.map((p) => `This one is ${p.title}!`)} tourEvery={maps.length > 1 ? 11 : undefined} onTour={setIndex} />
    </section>
  );
}

/** 3. Без баннера: страница как сейчас, лиса бегает по верхней кромке карточек. */
export function HeroOnCards({ products }: { products: Product[] }) {
  return (
    <section>
      <div className="relative pb-44 pt-10 lg:pb-16">
        <h1 className={`${displayFont.className} text-4xl tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl`}>Marketplace</h1>
        <p className="mt-4 max-w-md text-zinc-600 dark:text-zinc-400">Ready-made maps and builds. Pick one and download it right away.</p>
        <FoxRunner lines={LINES} className="lg:left-[42%]" />
      </div>
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {sortByCollection(products, "popular").slice(0, 4).map((p) => (
          <li key={p.id} className="relative aspect-[4/3] overflow-hidden rounded-t-2xl">
            <Image src={p.image} alt="" fill quality={90} sizes="(min-width: 1024px) 22rem, 50vw" className="object-cover" />
          </li>
        ))}
      </ul>
    </section>
  );
}
