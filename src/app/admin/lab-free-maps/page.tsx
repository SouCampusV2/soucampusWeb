import type { Metadata } from "next";
import { getAllProductsWithStats } from "@/lib/products";
import { ProductCard } from "@/components/ProductCard";
import { AddToCartButton } from "@/components/AddToCartButton";
import { FreeMapsDiscordNote } from "@/components/FreeMapsDiscordNote";
import { FreeMapsAccessBanner } from "@/components/FreeMapsAccessBanner";
import { DiscordConnect } from "@/components/DiscordConnect";
import { BUTTON_COLORS } from "@/components/Button";
import { MapPrice } from "@/components/MapPrice";
import { DISCORD_INVITE } from "@/lib/site";
import { DISCORD_SCOPES, type DiscordAccess } from "@/lib/discord-access";
import { CartProvider } from "@/lib/cart-context";
import { DiscordAfterPurchase, latestFreeMaps } from "@/components/DiscordAfterPurchase";
import { EditBanners, LinkedImageEditor, SaveDialogs, StartFrom } from "./LabClient";

// Лаборатория 07.12: все экраны бесплатных карт и правки карты в разных
// состояниях — посмотреть глазами, не создавая аккаунтов и карт. Только
// для админа (гейт в admin/layout). Состояния подставлены руками; кнопки,
// которые что-то делают по-настоящему (Connect/Disconnect Discord, Get it
// for free), обёрнуты в pointer-events-none — клик в лаборатории не должен
// отвязать настоящий Discord. Снести, когда станет не нужна.

export const metadata: Metadata = { title: "Lab: free maps", robots: { index: false } };
export const dynamic = "force-dynamic";

const someone = { discordId: "123456789012345678", username: "SouCampus", avatarUrl: null, checkedAt: null };
const NOT_LINKED: DiscordAccess = { linked: false, discordId: null, username: null, avatarUrl: null, inGuild: null, checkedAt: null };
const LEFT: DiscordAccess = { ...someone, linked: true, inGuild: false };
const UNCHECKED: DiscordAccess = { ...someone, linked: true, inGuild: null };
const OK: DiscordAccess = { ...someone, linked: true, inGuild: true };

function Section({ n, title, note, children }: { n: number | string; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section id={`s${n}`} className="mt-14">
      <h2 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
        {n}. {title}
      </h2>
      {note && <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{note}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Inert({ children }: { children: React.ReactNode }) {
  return <div className="pointer-events-none select-none">{children}</div>;
}

function PurchaseRow({ locked }: { locked: boolean }) {
  return (
    <li className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-[#fbfbff] px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="min-w-0">
        <p className="truncate font-semibold text-zinc-950 dark:text-zinc-50">Hollow Wharf</p>
        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">7 Dec 2026, 12:00 · Leave a review</p>
      </div>
      <span className={`inline-flex shrink-0 items-center px-4 py-2 text-sm font-semibold ${locked ? BUTTON_COLORS.secondary : BUTTON_COLORS.primary}`}>
        {locked ? "How to download" : "Download"}
      </span>
    </li>
  );
}

export default async function FreeMapsLab() {
  const all = await getAllProductsWithStats();
  const paid = all.find((p) => p.priceCents > 0) ?? all[0];
  if (!paid) return <p className="p-10">Нет ни одной карты на витрине — показать нечего.</p>;
  const free = { ...paid, price: "Free", priceCents: 0, buyUrl: null, salesCount: 12 };
  // Для блока Discord: настоящие бесплатные карты витрины; нет ни одной —
  // подставная из первой карты, чтобы было что показать.
  const freeMaps = latestFreeMaps(all);
  const afterPurchaseMaps = freeMaps.length > 0 ? freeMaps : [free, free, free].map((p, i) => ({ ...p, id: `${p.id}-${i}` }));

  // CartProvider здесь свой: админка живёт вне группы (site) и не наследует
  // её провайдер, а AddToCartButton без него бросает ошибку и роняет всю
  // страницу («This page couldn't load» на проде 07.12).
  return (
    <CartProvider>
    <div className="mx-auto max-w-4xl pb-32">
      <h1 className="text-3xl font-bold text-zinc-950 dark:text-zinc-50">Lab: free maps and map editing</h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        Состояния подставлены руками, данные — первая карта витрины. Кнопки, которые что-то меняют по-настоящему, здесь не нажимаются.
      </p>

      <Section n={1} title="Карточки на витрине" note="Бесплатная: зелёный Free и downloads. Платная — как была.">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <ProductCard product={free} />
          <ProductCard product={paid} />
        </div>
      </Section>

      <Section n={2} title="Страница бесплатной карты: блок покупки" note="Подсказка про Discord видна всем, до нажатия.">
        <Inert>
          <div className="max-w-sm rounded-3xl border border-orange-200/70 bg-gradient-to-b from-orange-50 to-[#fbfbff] p-6 dark:border-zinc-800 dark:from-zinc-900 dark:to-zinc-950">
            <MapPrice priceCents={0} price="Free" buyUrl={null} className="text-4xl" />
            <div className="mt-6">
              <AddToCartButton productId={free.id} product={{ slug: free.slug, title: free.title, price: "Free", priceCents: 0, image: free.image }} />
            </div>
          </div>
        </Inert>
      </Section>

      <Section n="2б" title="Цена на странице карты: платная и BuiltByBit" note="Бесплатная — в секции 2.">
        <div className="flex gap-6">
          {[
            { priceCents: paid.priceCents || 1500, price: paid.priceCents ? paid.price : "€15.00", buyUrl: null },
            { priceCents: 0, price: "€0.00", buyUrl: "https://builtbybit.com/resources/x" },
          ].map((v, i) => (
            <div key={i} className="w-64 rounded-3xl border border-orange-200/70 bg-gradient-to-b from-orange-50 to-[#fbfbff] p-6 dark:border-zinc-800 dark:from-zinc-900 dark:to-zinc-950">
              <MapPrice {...v} className="text-4xl" />
            </div>
          ))}
        </div>
      </Section>

      <Section n={3} title="Корзина с бесплатной картой">
        <div className="max-w-sm rounded-2xl border border-zinc-200 p-6 dark:border-zinc-800">
          <span className={`block w-full px-4 py-3 text-center text-sm font-semibold ${BUTTON_COLORS.primary}`}>Checkout</span>
          <FreeMapsDiscordNote className="mt-3 text-center" />
        </div>
      </Section>

      <Section n={4} title="My purchases: предупреждение" note="Сверху вниз: Discord не привязан · вышел с сервера · ещё не проверяли · всё в порядке (плашки нет).">
        {[NOT_LINKED, LEFT, UNCHECKED, OK].map((a, i) => {
          const locked = !(a.linked && a.inGuild === true);
          return (
            <div key={i} className="mb-8">
              <FreeMapsAccessBanner access={a} />
              <ul className={`${locked ? "mt-4" : "mt-0"} space-y-3`}>
                <PurchaseRow locked={locked} />
              </ul>
            </div>
          );
        })}
      </Section>

      <Section n={5} title="Settings → Discord (куда ведёт How to download)" note="Пришёл по How to download · привязан, но не на сервере · всё в порядке.">
        <Inert>
          <div className="space-y-8">
            <DiscordConnect access={NOT_LINKED} notice="required" scopes={DISCORD_SCOPES} />
            <DiscordConnect access={LEFT} notice={null} scopes={DISCORD_SCOPES} />
            <DiscordConnect access={OK} notice="ok" scopes={DISCORD_SCOPES} />
          </div>
        </Inert>
      </Section>

      <Section n={6} title="Правка живой карты: плашка над формой" note="Зелёная — твоя карта (вход в админку с кодом). Оранжевая — у креатора, как раньше.">
        <EditBanners />
      </Section>

      <Section n={7} title="Окно «Save changes?»" note="Нажми кнопку — откроется окно, как в форме правки. Ничего не сохраняет.">
        <SaveDialogs />
      </Section>

      <Section n={8} title="Новая карта: Start from one of your maps" note="Стоит над описанием. Список — названия твоих карт; здесь выбор ничего не грузит.">
        <div className="max-w-md">
          <StartFrom titles={all.slice(0, 5).map((p) => p.title)} />
        </div>
      </Section>

      <Section n={9} title="Картинка со ссылкой в редакторе" note="Настоящий редактор. На странице карты такая картинка кликается и ведёт на ссылку.">
        <LinkedImageEditor image={paid.image} discord={DISCORD_INVITE} />
      </Section>

      <Section
        n={10}
        title="После покупки: блок «заходи в Discord» — выбери вариант"
        note="Встанет на страницу успешной оплаты, под кнопками Download. Слева — человек не на сервере, справа — уже на сервере (ему не зовём, а говорим «бесплатные твои»)."
      >
        <div className="space-y-12">
          {([1, 2, 3] as const).map((v) => (
            <div key={v}>
              <p className="mb-3 text-sm font-semibold text-zinc-500">
                Вариант {v} — {v === 1 ? "карточка с превью трёх карт" : v === 2 ? "одна строка, без карт" : "витрина: две настоящие карточки"}
              </p>
              <div className="grid gap-6 lg:grid-cols-2">
                <Inert><DiscordAfterPurchase variant={v} maps={afterPurchaseMaps} access={NOT_LINKED} /></Inert>
                <Inert><DiscordAfterPurchase variant={v} maps={afterPurchaseMaps} access={OK} /></Inert>
              </div>
            </div>
          ))}
        </div>
      </Section>
    </div>
    </CartProvider>
  );
}
