import type { Product } from "@/lib/products";
import { Miniatures } from "./Miniatures";

// Секция «магазин» для главной. 29.12 владелец выбрал вариант 18
// («Миниатюры»), сейчас он в проработке. Остальные удалены, лежат в истории
// git: 1–17 в 6cadeba, 19–25 в 32c08ae.

export type ShopMap = { slug: string; title: string; price: string; summary: string; kind: string; facts: [string, string][]; shots: string[] };

/** Обложку пропускаем: на ней впечатаны рамка и плашки. */
export function toShopMap(map: Product): ShopMap {
  const { mapTypes, themes, mapSize } = map.specs;
  return {
    slug: map.slug,
    title: map.title,
    price: map.price,
    summary: map.summary,
    kind: [mapTypes[0], themes[0], mapSize].filter(Boolean).join(", "),
    facts: [["Made for", mapTypes[0]], ["Style", themes[0]], ["Size", mapSize]].filter((f): f is [string, string] => Boolean(f[1])),
    shots: map.images.length > 1 ? map.images.slice(1, 6) : [map.image],
  };
}

export const FIRST = 18;

export const SHOP = [
  { name: "Миниатюры", note: "ВЫБРАНО, в проработке. Настоящие рендеры со светом и размытием, у каждой карты свой биом. Постройки пока макеты.", View: Miniatures },
];
