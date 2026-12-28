import type { Product } from "@/lib/products";
import { Assembly } from "./Assembly";
import { Board } from "./Board";
import { Ledger } from "./Ledger";
import { Miniatures } from "./Miniatures";
import { Portal } from "./Portal";
import { Signpost } from "./Signpost";
import { Stall } from "./Stall";
import { TreasureMap } from "./TreasureMap";

// Секция «магазин» для главной (29.12), четвёртый заход. Варианты 1–17 и
// первые четыре владелец отклонил: везде был скриншот карты, подпись и
// кнопка. Здесь скриншотов нет, всё нарисовано кодом. Удалённые варианты
// лежат в истории git (коммит 6cadeba). Номера идут с 18, не менять.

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

export const FIRST = 18;

export const SHOP = [
  { name: "Миниатюры", note: "Каждая карта стоит как игрушечный мир из кубиков. Навёл мышку — собрался заново.", View: Miniatures },
  { name: "Мир собирается", note: "Один большой остров падает по блокам на место. Кнопками меняешь карту.", View: Assembly },
  { name: "Лавка лиса", note: "Рыночная лавка из кубиков, лис за прилавком. Кнопка включает ночь и фонари.", View: Stall },
  { name: "Карта сокровищ", note: "Старая пиксельная карта с крестиками. Нажал на крестик, узнал, что там.", View: TreasureMap },
  { name: "Указатель", note: "Деревянный столб с досками у дороги, рядом лис. Каждая доска — ссылка.", View: Signpost },
  { name: "Портал", note: "Живой портал из пикселей. Клик перенастраивает его на другую карту.", View: Portal },
  { name: "Табло вылетов", note: "Перекидное табло, как в аэропорту: буквы щёлкают и складываются в карты.", View: Board },
  { name: "Прайс строками", note: "Только крупный текст. Строка под мышкой заливается цветом.", View: Ledger },
];
