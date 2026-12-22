import type { Product } from "@/lib/products";
import { ShopHero } from "./Heroes";

const VARIANTS = [
  { scene: "market", title: "Рынок", note: "3D-лавка: настоящие карты на стене, верстак с медным компасом (стрелка идёт за курсором), фонари, вывеска. В тёмной теме наступает вечер." },
  { scene: "wall", title: "Стена из блоков", note: "Фото карты сложено из кубов. Выбери другую карту — кубы перевернутся волной от лисы. Под курсором блоки тянутся навстречу." },
  { scene: "desk", title: "Стол картографа", note: "Большой медный компас, стрелка поворачивается к выбранной карте. Карты лежат на столе, их можно брать." },
] as const;

export function ShopHeroLab({ products }: { products: Product[] }) {
  return (
    <div className="mx-auto max-w-[90rem] pb-32">
      <p className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: первый экран магазина, второй заход</p>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Нажми на карту — лиса подбежит и покажет. Нажми на пол — прибежит. Нажми на лису — обрадуется. Переключи тему: день сменится вечером.
      </p>
      {VARIANTS.map(({ scene, title, note }, n) => (
        <section key={scene} id={`s${n + 1}`} className="mt-20">
          <p className="text-xl font-bold text-zinc-950 dark:text-zinc-50">{n + 1}. {title}</p>
          <p className="mb-6 mt-1 text-sm text-zinc-600 dark:text-zinc-400">{note}</p>
          <ShopHero scene={scene} products={products} />
        </section>
      ))}
    </div>
  );
}
