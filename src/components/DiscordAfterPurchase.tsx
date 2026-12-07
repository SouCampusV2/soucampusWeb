import Image from "next/image";
import Link from "next/link";
import { ArrowRight, DiscordLogo } from "@phosphor-icons/react/dist/ssr";
import { Button } from "@/components/Button";
import { ProductCard } from "@/components/ProductCard";
import { DISCORD_INVITE } from "@/lib/site";
import { isFreeMap, type Product } from "@/lib/products";
import { canGetFreeMaps, type DiscordAccess } from "@/lib/discord-access";

// Блок «заходи в Discord» после покупки (идея владельца 04.12, IDEAS.md).
// Человек только что заплатил — самый тёплый кандидат в участники сервера,
// а бесплатные карты скачиваются только участникам (с привязкой Discord).
//
// Три варианта — на выбор владельцу в /admin/lab-free-maps (07.12). Текст
// зависит от человека: кто уже на сервере и привязан, тому звать в Discord
// незачем — ему «бесплатные карты твои». access = null — не знаем (не
// должно случаться на success, там всегда вход), показываем приглашение.

export type DiscordAfterPurchaseVariant = 1 | 2 | 3;

/** Последние бесплатные карты витрины — для блока. «Последние», а не «самые
 *  скачиваемые»: так проще и без журнала скачиваний (IDEAS.md). */
export function latestFreeMaps(products: Product[], count = 3): Product[] {
  return products
    .filter((p) => isFreeMap(p.priceCents, p.buyUrl ?? null))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, count);
}

function copyFor(access: DiscordAccess | null) {
  if (access && canGetFreeMaps(access)) {
    return {
      member: true,
      title: "Free maps are yours too",
      text: "You're on our Discord server, so every free map on the site is yours to download.",
      cta: null,
    };
  }
  return {
    member: false,
    title: "Join our Discord for free maps",
    text: "Members of our Discord server download our free maps here on the site. Join, then connect Discord in Settings.",
    cta: access?.linked ? null : ("/settings#discord" as const),
  };
}

export function DiscordAfterPurchase({
  maps,
  access,
  variant,
}: {
  maps: Product[];
  access: DiscordAccess | null;
  variant: DiscordAfterPurchaseVariant;
}) {
  const copy = copyFor(access);
  const { member } = copy;

  const join = member ? null : (
    <Button href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer" size="sm">
      Join the server
      <DiscordLogo size={18} weight="fill" aria-hidden />
    </Button>
  );
  const settings = copy.cta ? (
    <Button href={copy.cta} variant="secondary" size="sm">
      Connect Discord
    </Button>
  ) : null;
  const browse = member ? (
    <Button href="/marketplace" variant="secondary" size="sm">
      Browse maps
    </Button>
  ) : null;

  // 2 — одна строка без карт: самый тихий, не спорит с кнопками Download.
  if (variant === 2) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 px-5 py-4 dark:border-zinc-800">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          <span className="font-semibold text-zinc-950 dark:text-zinc-50">{copy.title}.</span>{" "}
          {copy.text}
        </p>
        <div className="flex flex-wrap gap-3">
          {join}
          {settings}
          {browse}
        </div>
      </div>
    );
  }

  // 3 — витрина: настоящие карточки бесплатных карт, как в магазине.
  if (variant === 3) {
    return (
      <section>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{copy.title}</h2>
        <p className="mt-2 leading-7 text-zinc-600 dark:text-zinc-400">{copy.text}</p>
        {maps.length > 0 && (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            {maps.slice(0, 2).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">{join}{settings}{browse}</div>
      </section>
    );
  }

  // 1 — карточка: текст, кнопки и маленькие превью трёх бесплатных карт.
  return (
    <section className="rounded-3xl border border-zinc-200 bg-gradient-to-b from-zinc-50 to-[#fbfbff] p-6 sm:p-8 dark:border-zinc-800 dark:from-zinc-900 dark:to-zinc-950">
      <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">{copy.title}</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{copy.text}</p>
      {maps.length > 0 && (
        <ul className="mt-6 grid grid-cols-3 gap-3">
          {maps.map((p) => (
            <li key={p.id}>
              <Link href={`/marketplace/${p.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <Image
                    src={p.image}
                    alt=""
                    fill
                    sizes="200px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <p className="mt-2 flex items-center gap-1 truncate text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  <span className="truncate">{p.title}</span>
                  <ArrowRight size={12} weight="bold" aria-hidden className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-6 flex flex-wrap gap-3">{join}{settings}{browse}</div>
    </section>
  );
}
