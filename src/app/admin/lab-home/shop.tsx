import type { Product } from "@/lib/products";
import { Accordion } from "./Accordion";
import { ChunkView } from "./ChunkView";
import { LookAround } from "./LookAround";
import { PhotoPile } from "./PhotoPile";
import { WorldSelect } from "./WorldSelect";

// Второй заход секции «магазин» (29.12). Первый (полка, хотбар, два пути,
// афиши) владелец отклонил целиком. Здесь всё держится на кадрах карт: на
// витрине две карты, но у каждой их четыре-пять.

export type ShopMap = { slug: string; title: string; price: string; summary: string; kind: string; shots: string[] };

/** Обложку пропускаем: на ней впечатаны рамка и плашки. */
export function toShopMap(map: Product): ShopMap {
  const { mapTypes, themes, mapSize } = map.specs;
  return {
    slug: map.slug,
    title: map.title,
    price: map.price,
    summary: map.summary,
    kind: [mapTypes[0], themes[0], mapSize].filter(Boolean).join(", "),
    shots: map.images.length > 1 ? map.images.slice(1, 6) : [map.image],
  };
}

export const SHOP = [
  { name: "Выбор карты", note: "Высокие полосы, как экран выбора в игре. Наводишь на карту, она раскрывается, остальные сжимаются.", View: Accordion },
  { name: "Осмотр", note: "Ведёшь мышкой по фото, и карта показывает другие ракурсы. На телефоне листается пальцем.", View: LookAround },
  { name: "Загрузка чанков", note: "Нажми на название или на фото: новый кадр собирается блоками, как мир прогружается в игре.", View: ChunkView },
  { name: "Стопка фото", note: "Пачка снимков на столе. Нажал на верхний, он улетает под низ и открывает следующий.", View: PhotoPile },
  { name: "Выбор мира", note: "Экран «Select world» из Minecraft: список карт, фон меняется вместе с выбранной.", View: WorldSelect },
];
