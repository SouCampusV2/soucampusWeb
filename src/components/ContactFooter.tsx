"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CookieSettingsButton } from "@/components/CookieConsent";
import { ANALYTICS_ENABLED } from "@/lib/posthog";
import { Unbounded } from "next/font/google";
import {
  DiscordLogo,
  InstagramLogo,
  TiktokLogo,
  Planet,
  PatreonLogo,
  RedditLogo,
  XLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SiteMark } from "@/components/brand/SiteMark";
import { DISCORD_INVITE, NAV_LINKS } from "@/lib/site";
import { SHOP_NAV_LINKS } from "@/lib/products";
import { isMarketplaceRoute } from "@/lib/marketplace-routes";

// Same display font as the navbar brand name — the footer logo rhymes with it.
const displayFont = Unbounded({
  weight: "800",
  subsets: ["latin"],
});

// Порядок задаёт раскладку 4×2 в футере: первые четыре — верхний ряд,
// следующие четыре — нижний. 24.11 владелец убрал GitHub и ChunkFactory
// (GitHub — «так надо», ChunkFactory — для симметрии), было 5×2.
// href "#" — заглушки для аккаунтов, которых ещё нет. Такие в structured data
// (SITE_SAMEAS) НЕ попадают, только реальные ссылки. Сейчас заглушек нет —
// все десять ведут на живые профили.
const SOCIALS = [
  // Верхний ряд
  { label: "Discord", href: DISCORD_INVITE, icon: DiscordLogo },
  {
    label: "Patreon",
    href: "https://www.patreon.com/c/SouCampus",
    icon: PatreonLogo,
  },
  {
    label: "PlanetMinecraft",
    href: "https://www.planetminecraft.com/member/soucampus/",
    icon: Planet,
  },

  // Нижний ряд
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@soucampus",
    icon: TiktokLogo,
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/soucampusbuilds/",
    icon: InstagramLogo,
  },
  { label: "X", href: "https://x.com/SouCampusBuilds", icon: XLogo },
  {
    label: "YouTube",
    href: "https://www.youtube.com/@SouCampus",
    icon: YoutubeLogo,
  },
  {
    label: "Reddit",
    href: "https://www.reddit.com/user/SouCampus/",
    icon: RedditLogo,
  },
];

export function ContactFooter() {
  // Волна перехода — только на портфолио-стороне. Футер один на весь
  // сайт, поэтому на страницах магазина его ссылки запускали анимацию,
  // которой внутри магазина быть не должно (правило из CLAUDE.md).
  //
  // ⚠️ Решает страница, НА КОТОРОЙ стоим, а не та, КУДА ведём. Так же
  // устроены лого и пункты магазина в навбаре.
  //
  // undefined, а не false: PageTransition спрашивает hasAttribute, и
  // строку "false" он бы нашёл.
  //
  // ⚠️ Правило выше действует на ЛОГО и колонку Legal. У двух колонок
  // разделов своё решение (владелец, 2026-09-15), и оно по КОЛОНКЕ, а не
  // по странице:
  //   Studio      — волна ВСЕГДА, в том числе со страниц магазина: эти
  //                 ссылки ведут в студию, а волна — её язык. Пункт
  //                 "Studio" в навбаре магазина живёт так же (2026-11-14).
  //   Marketplace — волны НЕТ никогда, в том числе со страниц студии:
  //                 магазин живёт без неё, и входить в него волной значило
  //                 бы обещать анимацию, которой внутри не будет.
  const inShop = isMarketplaceRoute(usePathname());
  const wave = inShop ? undefined : "true";

  return (
    <section className="border-t border-zinc-200 dark:border-zinc-800">
      <footer className="px-6 py-12">
        <div className="mx-auto flex max-w-6xl flex-col gap-10 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-3">
              {/* Знак и ник — как в навбаре (17.11, владелец). */}
              <Link
                href="/"
                className={`${displayFont.className} flex items-center gap-2.5 text-lg tracking-tight text-[#ff6900]`}
                data-page-transition={wave}
              >
                <SiteMark />
                SouCampus
              </Link>
              <ThemeToggle />
            </div>
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
              Custom Minecraft builds on order: castles, spawns, cities, and
              everything in between.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 sm:gap-16">
            <div>
              {/* «Studio», а не «Navigate» (2026-08-21). Заголовок теперь
                  называет РАЗДЕЛ САЙТА, ровно как соседние «Marketplace» и
                  «Legal», — и тем самым сам объясняет, что студия и магазин
                  это две разные части. Прежнее «Navigate» описывало действие
                  («перемещайся»), а не содержимое, и в ряду из трёх
                  заголовков выбивалось. */}
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Studio
              </h3>
              {/* Ссылки футера — 18px по высоте при просвете 10px, то
                  есть шаг 28px: для пальца мало, промах попадает в
                  соседнюю строку. На тач-экранах у них появляется
                  вертикальный padding (шаг становится 40px); на десктопе
                  футер не меняется — там курсор, и лишняя высота только
                  растянула бы подвал. */}
              <ul className="mt-3 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                {/* Без пункта Marketplace (решение владельца 15.09): у
                    магазина своя колонка рядом, и ссылка на него внутри
                    «Studio» была дублем. Отбираем по href, а не по
                    позиции — тот же довод, что у колонки Marketplace ниже.
                    Из самого NAV_LINKS пункт НЕ убран: по нему навбар
                    студии переключается в режим магазина. */}
                {NAV_LINKS.filter((link) => link.href !== "/marketplace").map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="inline-block transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50"
                      data-page-transition="true"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {/* FAQ — в футере, но НЕ в NAV_LINKS: тот список рисует и
                    навбар студии, а там на 760px уже тесно (см. разбор
                    01.09 в CLAUDE.md). Страница студийная — вопросы в
                    основном про заказ, — поэтому и волна как у соседей. */}
                <li>
                  <Link
                    href="/faq"
                    className="inline-block transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50"
                    data-page-transition="true"
                  >
                    FAQ
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Marketplace
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                {/* Тот же список, что в навбаре (SHOP_NAV_LINKS) — раньше
                    категории здесь были неактивными заглушками «Coming soon»
                    и отстали от навбара, где давно работают.

                    Кроме выхода наружу: в навбаре пункт «Studio» — это
                    единственная дверь из магазина, и он там обязателен. В
                    футере обе двери и так стоят рядом двумя колонками, и
                    ссылка на студию внутри колонки «Marketplace» читалась
                    бы как раздел магазина. Отбираем по href, а не по
                    позиции в массиве: «последний» перестанет быть тем
                    пунктом при первом же добавлении раздела. */}
                {SHOP_NAV_LINKS.filter((link) => link.href !== "/").map((link) => (
                  <li key={link.href}>
                    {link.soon ? (
                      <span
                        title={link.title}
                        aria-disabled="true"
                        className="cursor-not-allowed text-zinc-400 dark:text-zinc-500"
                      >
                        {link.label} <span className="text-xs">soon</span>
                      </span>
                    ) : (
                      // Без data-page-transition вовсе — атрибут не
                      // ставится даже со значением undefined: волны у этой
                      // колонки нет ни с одной страницы (шапка компонента).
                      <Link
                        href={link.href}
                        className="inline-block transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50"
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Legal
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-zinc-500 dark:text-zinc-400">
                <li>
                  <Link
                    href="/terms"
                    className="inline-block transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50"
                    data-page-transition={wave}
                  >
                    Terms of Service
                  </Link>
                </li>
                <li>
                  <Link
                    href="/privacy"
                    className="inline-block transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50"
                    data-page-transition={wave}
                  >
                    Privacy Policy
                  </Link>
                </li>
                {/* Передумать про cookies аналитики (21.12). Без ключа
                    PostHog строки нет — спрашивать не о чем. */}
                {ANALYTICS_ENABLED && (<li>
                  <CookieSettingsButton className="inline-block cursor-pointer transition-colors hover:text-zinc-950 pointer-coarse:py-1.5 dark:hover:text-zinc-50" />
                </li>)}
              </ul>
            </div>
          </div>

          <div className="grid w-fit content-start self-start grid-cols-[repeat(4,auto)] gap-4">
            {SOCIALS.map(({ label, href, icon: Icon }) => {
              const isPlaceholder = href === "#";
              return (
                <a
                  key={label}
                  href={href}
                  target={isPlaceholder ? undefined : "_blank"}
                  rel={isPlaceholder ? undefined : "noopener noreferrer"}
                  aria-label={isPlaceholder ? `${label} (coming soon)` : label}
                  title={isPlaceholder ? "Coming soon" : label}
                  aria-disabled={isPlaceholder || undefined}
                  /* Иконка 22px = и зона нажатия 22px: соцсети стоят
                     в ряд вплотную, и на телефоне попасть в нужную
                     трудно. Растёт только зона, сама иконка прежняя —
                     ряд на вид не меняется. */
                  className={`flex items-center justify-center pointer-coarse:h-11 pointer-coarse:w-11 ${
                    isPlaceholder
                      ? "cursor-default text-zinc-300 dark:text-zinc-600"
                      : "cursor-pointer text-zinc-500 transition-colors hover:text-orange-500 dark:text-zinc-400 dark:hover:text-orange-400"
                  }`}
                >
                  <Icon size={22} weight="fill" />
                </a>
              );
            })}
          </div>
        </div>

        <p className="mx-auto mt-10 max-w-6xl border-t border-zinc-200 pt-6 text-center text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          © {new Date().getFullYear()} SouCampus builds. All rights reserved.
        </p>
      </footer>
    </section>
  );
}

