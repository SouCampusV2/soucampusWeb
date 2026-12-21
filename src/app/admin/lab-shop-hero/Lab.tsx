import type { Product } from "@/lib/products";
import { HeroPeek, HeroPick, HeroStall, HeroTiles } from "./Heroes";
import { ContrastSamples } from "./Contrast";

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
      <p className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: первый экран магазина и контраст</p>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Лиса собрана вектором по рендеру твоего скина. Карты настоящие, с витрины. Скидок нет: их ещё нет на сайте.
      </p>
      <Section n={1} title="Лавка" note="Лиса за прилавком, на прилавке три самые популярные карты."><HeroStall products={products} /></Section>
      <Section n={2} title="Выбор лисы" note="Одна карта во всю ширину, лиса на её фоне."><HeroPick products={products} /></Section>
      <Section n={3} title="Лиса выглядывает" note="Самый низкий, каталог сразу под ним. Голова следит за курсором."><HeroPeek products={products} /></Section>
      <Section n={4} title="Плитки" note="Карта, паки (пока нет паков — бесплатные карты) и авторы."><HeroTiles products={products} /></Section>
      <Section n={5} title="Контраст ссылок и подписей, светлая тема" note="Число — контраст с фоном, норма 4.5. Тёмная тема в норме и не меняется."><ContrastSamples /></Section>
    </div>
  );
}
