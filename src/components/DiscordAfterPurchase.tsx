import Image from "next/image";
import Link from "next/link";
import { DiscordLogo } from "@phosphor-icons/react/dist/ssr";
import { BUTTON_COLORS, BUTTON_PILL, NEW_TAB } from "@/components/Button";
import { DISCORD_INVITE } from "@/lib/site";
import { isFreeMap, type Product } from "@/lib/products";
import { canGetFreeMaps, type DiscordAccess } from "@/lib/discord-access";

// Блок «заходи в Discord» на странице успешной оплаты (идея владельца 04.12,
// IDEAS.md). Человек только что заплатил — самый тёплый кандидат в участники
// сервера, а бесплатные карты скачиваются только участникам.
//
// Выбор владельца 07.12 после трёх вариантов в лаборатории: карточка с
// превью карт (вариант 1, состояние «не на сервере»), но на всю ширину
// страницы и с несколькими картами в ряд, а не узкой колонкой. И объяснить,
// что бесплатные карты качаются и здесь, на сайте, а не только в Discord.
//
// Кнопки — компактные пилюли (BUTTON_PILL): это действие внутри карточки,
// как «Check again» в Settings, а не главное действие страницы (DESIGN.md →
// «Кнопки: две высоты»).

/** Последние бесплатные карты витрины. «Последние», а не «самые
 *  скачиваемые»: так проще и без журнала скачиваний (IDEAS.md). */
export function latestFreeMaps(products: Product[], count = 4): Product[] {
  return products
    .filter((p) => isFreeMap(p.priceCents, p.buyUrl ?? null))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, count);
}

export function DiscordAfterPurchase({
  maps,
  access,
}: {
  maps: Product[];
  /** null — не знаем (сбой чтения): показываем приглашение, оно безвредно. */
  access: DiscordAccess | null;
}) {
  const member = access !== null && canGetFreeMaps(access);

  return (
    <section className="rounded-3xl border border-zinc-200 bg-gradient-to-b from-zinc-50 to-[#fbfbff] p-6 sm:p-8 dark:border-zinc-800 dark:from-zinc-900 dark:to-zinc-950">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {member ? "More free maps for you" : "Join our Discord for free maps"}
          </h2>
          <p className="mt-2 leading-7 text-zinc-600 dark:text-zinc-400">
            {member
              ? "You're on our Discord server, so every free map downloads right here on the site, no extra steps."
              : "Members of our Discord server get every free map. They download right here on the site, and new ones show up in the server first. Join the server and connect Discord in Settings."}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          {member ? (
            <Link href="/marketplace" className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
              Browse the marketplace
            </Link>
          ) : (
            <>
              <a href={DISCORD_INVITE} {...NEW_TAB} className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
                Join the server
                <DiscordLogo size={18} weight="fill" aria-hidden />
              </a>
              {!access?.linked && (
                <Link href="/settings#discord" className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary}`}>
                  Connect Discord
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {maps.length > 0 && (
        <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {maps.map((p) => (
            <li key={p.id}>
              <Link href={`/marketplace/${p.slug}`} className="group block">
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-800">
                  <Image
                    src={p.image}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 280px, 50vw"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {/* Тот же чип, что на карточке витрины (ProductCardImage). */}
                  <span className="absolute right-3 top-3 rounded-full bg-lime-500 px-3 py-1 text-xs font-semibold text-zinc-950 backdrop-blur-sm">
                    Free
                  </span>
                </div>
                <p className="mt-3 truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">{p.title}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
