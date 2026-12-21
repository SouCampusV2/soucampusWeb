import type { Product } from "@/lib/products";
import { HeroBanner, HeroOnCards, HeroTour } from "./Heroes";

function Section({ n, title, note, children }: { n: number; title: string; note: string; children: React.ReactNode }) {
  return (
    <section id={`s${n}`} className="mt-20">
      <p className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{n}. {title}</p>
      <p className="mb-6 mt-1 text-sm text-zinc-600 dark:text-zinc-400">{note}</p>
      {children}
    </section>
  );
}

export function ShopHeroLab({ products }: { products: Product[] }) {
  return (
    <div className="mx-auto max-w-[90rem] pb-32">
      <p className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: лиса на первом экране магазина</p>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Лиса из твоего скина. Нажми на пол — прибежит, нажми на неё — ответит. Голова следит за курсором.
      </p>
      <Section n={1} title="Баннер" note="Фото самой популярной карты, лиса бегает по нижней кромке."><HeroBanner products={products} /></Section>
      <Section n={2} title="Экскурсия" note="Раз в 11 секунд лиса убегает за край, фото меняется, она возвращается и называет карту."><HeroTour products={products} /></Section>
      <Section n={3} title="По карточкам" note="Без баннера: страница как сейчас, лиса бегает по верхней кромке карточек."><HeroOnCards products={products} /></Section>
    </div>
  );
}
