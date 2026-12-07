import { isFreeMap } from "@/lib/products";

// Цена на странице карты (07.12, владелец): без плашки над ней
// («Free map» / «One-time purchase» дублировали саму цену), зато цена
// цветная — бесплатная зелёным (lime-500, основной зелёный бренда),
// платная оранжевым. Карта с BuiltByBit: у нас она обычно за ноль, и
// «€0.00» оранжевым врал бы — пишем, где она продаётся.
//
// Одна на оба места страницы (липкая карточка с lg и блок под фото на
// телефоне) и на лабораторию — чтобы цвет не разъехался.
export function MapPrice({
  priceCents,
  price,
  buyUrl,
  className = "",
}: {
  priceCents: number;
  price: string;
  buyUrl: string | null;
  className?: string;
}) {
  const free = isFreeMap(priceCents, buyUrl);
  const text = buyUrl && priceCents === 0 ? "On BuiltByBit" : price;
  return (
    <p
      className={`font-extrabold tracking-tight ${
        free ? "text-lime-500 dark:text-lime-400" : "text-orange-500 dark:text-orange-400"
      } ${className}`}
    >
      {text}
    </p>
  );
}
