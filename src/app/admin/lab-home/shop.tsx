import type { Product } from "@/lib/products";
import { Accordion } from "./Accordion";
import { Bento } from "./Bento";
import { Cards } from "./Cards";
import { Chest } from "./Chest";
import { ChunkView } from "./ChunkView";
import { Dig } from "./Dig";
import { Flower } from "./Flower";
import { Fox } from "./Fox";
import { LookAround } from "./LookAround";
import { Loupe } from "./Loupe";
import { MapPicker } from "./MapPicker";
import { Matcher } from "./Matcher";
import { PhotoPile } from "./PhotoPile";
import { Slider } from "./Slider";
import { Train } from "./Train";
import { Words } from "./Words";
import { WorldSelect } from "./WorldSelect";

// Секция «магазин» для главной (29.12). Первые четыре варианта владелец
// отклонил. 1–5 — второй заход, 6–17 — третий: он в языке самой главной
// (спокойный заголовок, цветные плитки, клики). Номера не менять: по ним
// владелец называет выбор. Карт на витрине две, код живёт и с одной.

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
  { name: "Плитки", note: "Как блок «Who is SouCampus»: фото карт, цена крупно на цветной плитке, искры.", View: Bento },
  { name: "Ползунок", note: "Две карты в одном кадре. Тянешь ручку и решаешь, какая твоя.", View: Slider },
  { name: "Список и фото", note: "Близнец секции «Got the map. Now what?»: слева карты, справа большое фото.", View: MapPicker },
  { name: "Мне нужен…", note: "Человек выбирает, что ему нужно, и сразу получает карту. Последний пункт ведёт на заказ.", View: Matcher },
  { name: "Сундук", note: "Нажал на пиксельный сундук, крышка открылась, вылетела карта. Закрыл и открыл — другая.", View: Chest },
  { name: "Лупа", note: "Водишь лупой по фото и видишь каждый блок. На телефоне водишь пальцем.", View: Loupe },
  { name: "Лис советует", note: "Разговор как с жителем в игре: лис предлагает карту, ты просишь другую.", View: Fox },
  { name: "Поезд карт", note: "Едущая лента в пару к флагам стран. Под мышкой останавливается.", View: Train },
  { name: "Карточки", note: "Коллекционные карточки: нажал, перевернулась, на обороте описание и кнопка.", View: Cards },
  { name: "Раскопки", note: "Фото засыпано блоками. Ломаешь их мышкой и откапываешь карту.", View: Dig },
  { name: "Слова из карт", note: "Название карты вырезано из её же фото, буквы на всю ширину.", View: Words },
  { name: "Цветок", note: "Фото в форме твоего цветка. Нажал — повернулся и показал другой кадр.", View: Flower },
];
