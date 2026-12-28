import { FadeIn } from "@/components/FadeIn";
import type { ShopMap } from "./shop";

/** Заголовок секции как у остальных на главной. */
export function Shell({ title, text, children }: { title: string; text?: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-16 sm:py-28">
      <FadeIn>
        <h2 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">{title}</h2>
        {text && <p className="mt-2 max-w-xl text-zinc-600 dark:text-zinc-400">{text}</p>}
      </FadeIn>
      <div className="mt-10">{children}</div>
    </section>
  );
}

export const mapHref = (map: ShopMap) => `/marketplace/${map.slug}`;
export const buyLabel = (map: ShopMap) => (map.price === "Free" ? "Get it free" : `Get it for ${map.price}`);
export const DARK_BUTTON = "rounded-full bg-zinc-950 text-zinc-50 hover:bg-zinc-800";
export const DARK_LINK = "text-zinc-950 underline decoration-2 underline-offset-4 hover:text-zinc-700";
