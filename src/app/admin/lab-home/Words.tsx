import { getImageProps } from "next/image";
import Link from "next/link";
import { Unbounded } from "next/font/google";
import { Button } from "@/components/Button";
import { mapHref, Shell } from "./ui";
import type { ShopMap } from "./shop";

const display = Unbounded({ weight: "800", subsets: ["latin"] });

// Название карты вырезано из её же фото. Размер букв считается от длины
// слова, чтобы любое название занимало всю ширину.
export function Words({ maps }: { maps: ShopMap[] }) {
  return (
    <Shell title="Worlds you can walk into" text="Ready-made maps from the marketplace.">
      <ul className="@container grid gap-6">
        {maps.slice(0, 3).map((map) => {
          const { props } = getImageProps({ src: map.shots[0], alt: "", width: 1920, height: 1080, quality: 90 });
          return (
            <li key={map.slug}>
              <Link href={mapHref(map)} className="group block border-t-2 border-zinc-950 pt-4 dark:border-zinc-50">
                <span className="flex flex-wrap justify-between gap-x-6 font-semibold text-zinc-700 dark:text-zinc-300">
                  <span>{map.kind}</span>
                  <span className="text-orange-650 underline-offset-4 group-hover:underline dark:text-orange-400">{map.price}</span>
                </span>
                <span
                  className={`${display.className} block whitespace-nowrap bg-[length:150%_auto] bg-clip-text py-[0.12em] leading-[1.15] tracking-tight text-transparent dark:brightness-[1.8] transition-[background-position] duration-1000 [background-position:50%_72%] group-hover:[background-position:50%_45%] motion-reduce:transition-none`}
                  style={{ backgroundImage: `url("${props.src}")`, fontSize: `min(${(128 / map.title.length).toFixed(2)}cqw, 11rem)` }}
                >
                  {map.title}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Button href="/marketplace" className="mt-10">See all maps</Button>
    </Shell>
  );
}
