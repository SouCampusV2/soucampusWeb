import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Unbounded } from "next/font/google";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getCurrentUser } from "@/lib/current-user";
import { getOwnProducts, type OwnProduct } from "@/lib/moderation";
import { getCreatorSales, type MapSales } from "@/lib/creator-sales";
import { formatMoney } from "@/lib/purchase-email";
import { LocalTime } from "@/components/LocalTime";
import { PageGlow } from "@/components/PageGlow";
import { Button } from "@/components/Button";
import { ResourceList } from "@/components/ResourceList";
import { CreatorStatusCard } from "@/components/CreatorStatusCard";
import {
  getOwnApplication,
  isCreator,
  getSubmissionBlock,
} from "@/lib/creator-applications";
import { CREATOR_SIGNUPS_OPEN } from "@/lib/flags";

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Your resources",
  robots: { index: false },
};

// Личная страница — не кэшируем, гасим унаследованный от (site)
// revalidate = 60 (подробно — в notifications/page.tsx). Здесь та же
// кнопка «обновить»: статус карты меняет модератор, а не тот, кто на
// список смотрит.
export const dynamic = "force-dynamic";

// Личный раздел креатора: его карты в одном списке — опубликованные,
// ждущие разбора и отклонённые. Раньше «Your resources» в меню вело на
// ПУБЛИЧНУЮ страницу /creator/<ник>, где видно только опубликованное и
// нечего редактировать; заявки при этом лежали на /profile. То есть свои
// же карты были размазаны по двум страницам, ни одна из которых не
// управляла ими. Здесь всё вместе и отсюда же правится.
export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const tab = (await searchParams).tab === "sales" ? "sales" : "maps";
  const supabase = await createSupabaseServer();
  const user = await getCurrentUser(supabase);

  // Гостя уводим НА ВИТРИНУ, а не на вход (правка 2026-09-06 по
  // замечанию владельца). Пока приём авторов заморожен, «войди, чтобы
  // попасть сюда» — обещание, которое мы не выполним: вошедший без
  // статуса тут же уедет на витрину следующим редиректом ниже. Два шага
  // там, где честный ответ — ноль.
  //
  // ⚠️ При разморозке креаторства вернуть /login?next=/resources: тогда
  // вход снова будет вести к чему-то, а не по кругу.
  if (!user) {
    redirect(CREATOR_SIGNUPS_OPEN ? "/login?next=/resources" : "/marketplace");
  }

  // Право загружать и состояние заявки — параллельно, они независимы.
  const [products, creator, application, blockedUntil] = await Promise.all([
    getOwnProducts(supabase, user.id),
    isCreator(supabase, user.id),
    getOwnApplication(supabase, user.id),
    getSubmissionBlock(supabase, user.id),
  ]);

  // Приём авторов заморожен — постороннему здесь нечего делать. Ссылок
  // сюда не осталось (пункт убран из навбара, кнопка с профиля тоже),
  // но адрес знают закладки и старые уведомления, и по нему человек
  // упёрся бы в форму заявки, которую база всё равно не примет.
  //
  // Уводим на витрину, а не показываем «пока закрыто»: объяснение — это
  // тот же анонс возможности, только другими словами. Автора (владельца)
  // редирект не касается, у него isCreator = true.
  if (!creator && !CREATOR_SIGNUPS_OPEN) {
    redirect("/marketplace");
  }

  // Продажи — только по своим картам (список выше пришёл под сессией).
  const sales = await getCreatorSales(products.map((p) => p.id));

  return (
    <main className="relative w-full overflow-x-clip px-6">
      <PageGlow color="rgba(249,115,22,0.28)" />
      <section className="relative pb-28 pt-20">
        <div className="mx-auto max-w-3xl">
          {/* Заголовок по центру — как у My purchases и Settings (24.11,
              владелец: три страницы одного меню выравнивались по-разному).
              Кнопки — строкой под ним, тоже по центру. */}
          <h1
            className={`${displayFont.className} text-center text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl`}
          >
            Your resources
          </h1>

          {/* Три состояния, и порядок проверок важен. Ещё не креатор —
              показываем заявку, а не «добавь первую карту»: кнопка вела
              бы на форму, с которой его развернёт гейт. Дальше обычное
              пустое состояние и, наконец, список. */}
          {/* Пауза после тяжёлого отказа — над списком и во всю ширину:
              это первое, что человек должен прочитать, зайдя сюда за
              «добавить карту». Правку уже отправленных карт она не
              трогает, и об этом сказано прямо — иначе он решит, что
              исправлять отклонённое тоже нельзя, и просто уйдёт. */}
          {blockedUntil && (
            <div className="mt-8 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 dark:border-red-900 dark:bg-red-950/40">
              <p className="text-sm font-semibold text-red-800 dark:text-red-200">
                New submissions are paused until{" "}
                {blockedUntil.toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="mt-1 text-sm text-red-700 dark:text-red-300">
                This came from a rejected submission, the reason is on the
                map below. You can still edit and resubmit the maps you have
                already uploaded.
              </p>
            </div>
          )}

          {!creator ? (
            <CreatorStatusCard application={application} />
          ) : products.length === 0 ? (
            // Пустое состояние — это не «пусто», а «начни»: крупный
            // призыв с объяснением, что будет дальше.
            <div className="mt-10 rounded-3xl border border-dashed border-zinc-300 bg-[#fbfbff] p-12 text-center dark:border-zinc-700 dark:bg-zinc-950">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 dark:bg-orange-950">
                <Plus size={24} weight="bold" className="text-orange-600 dark:text-orange-400" />
              </div>
              <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                No maps yet
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-zinc-600 dark:text-zinc-400">
                Upload your first map: screenshots, description and the file
                itself. It goes live on the marketplace once it&apos;s reviewed.
              </p>
              <div className="mt-6 flex justify-center">
                <Button href="/resources/new" size="md">
                  Add your first map
                </Button>
              </div>
            </div>
          ) : (
            // Панель вокруг карт (04.12, лаборатория: группы — вариант 4,
            // белая панель с тенью без обводки и серый поиск — вариант 2).
            // Две вкладки: карты — простым списком без цифр, продажи —
            // отдельно, место под графики на потом.
            <>
              <nav aria-label="Resources sections" className="mt-10 flex justify-center">
                <div className="inline-flex rounded-full bg-zinc-950/[0.05] p-1 dark:bg-zinc-50/[0.06]">
                  {(
                    [
                      ["maps", "Maps", "/resources"],
                      ["sales", "Sales", "/resources?tab=sales"],
                    ] as const
                  ).map(([key, label, href]) => (
                    <Link
                      key={key}
                      href={href}
                      aria-current={tab === key ? "page" : undefined}
                      className={`inline-flex h-9 items-center rounded-full px-5 text-sm font-semibold transition-colors ${
                        tab === key
                          ? "bg-white text-zinc-950 shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                          : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
                      }`}
                    >
                      {label}
                    </Link>
                  ))}
                </div>
              </nav>
              <section className="mt-6 rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_32px_-12px_rgb(0_0_0/0.15)] dark:bg-zinc-900/60 sm:p-6">
                {tab === "sales" ? (
                  <SalesPanel products={products} sales={sales} />
                ) : (
                  <ResourceList products={products} canAdd={!blockedUntil} />
                )}
              </section>
            </>
          )}
        </div>
      </section>
    </main>
  );
}

/**
 * Вкладка Sales: сколько и на сколько, по каждой карте — кто получил.
 * Пока числами и списками; графики — следующим шагом, когда продаж станет
 * достаточно, чтобы линия что-то показывала.
 */
function SalesPanel({
  products,
  sales,
}: {
  products: OwnProduct[];
  sales: Record<string, MapSales>;
}) {
  const rows = products
    .map((product) => ({ product, s: sales[product.id] }))
    .filter((r): r is { product: OwnProduct; s: MapSales } => !!r.s && r.s.count > 0)
    .sort((a, b) => b.s.count - a.s.count);

  const sold = rows.filter((r) => r.s.revenueCents > 0);
  const free = rows.filter((r) => r.s.revenueCents === 0);
  const revenue = sold.reduce((sum, r) => sum + r.s.revenueCents, 0);
  const soldCount = sold.reduce((sum, r) => sum + r.s.count, 0);
  const freeCount = free.reduce((sum, r) => sum + r.s.count, 0);

  return (
    <div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="Revenue" value={formatMoney(revenue, "eur")} />
        <Stat label="Sold" value={String(soldCount)} />
        <Stat label="Free downloads" value={String(freeCount)} />
      </div>

      {rows.length === 0 ? (
        <p className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No sales or downloads yet. They show up here as soon as someone gets one of your maps.
        </p>
      ) : (
        <ul className="mt-6 overflow-hidden rounded-2xl bg-zinc-100/70 dark:bg-zinc-950/60">
          {rows.map(({ product, s }, i) => {
            const isFree = s.revenueCents === 0;
            return (
              <li
                key={product.id}
                className={`p-3 ${i === 0 ? "" : "border-t border-zinc-950/[0.05] dark:border-zinc-50/[0.05]"}`}
              >
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={product.image} alt="" className="h-11 w-16 shrink-0 rounded-lg object-cover" />
                  <span className="min-w-0 flex-1 truncate font-semibold text-zinc-950 dark:text-zinc-50">
                    {product.title}
                  </span>
                  <span className="shrink-0 text-right text-sm text-zinc-700 dark:text-zinc-300">
                    {s.count} {isFree ? (s.count === 1 ? "download" : "downloads") : "sold"}
                    {!isFree && (
                      <span className="block font-semibold text-zinc-950 dark:text-zinc-50">
                        {formatMoney(s.revenueCents, "eur")}
                      </span>
                    )}
                  </span>
                </div>
                {/* Кто получил — ник и дата, новые сверху (24.11). Почту
                    автор не видит; это записано в /privacy. */}
                <details className="mt-2 pl-20 text-sm">
                  <summary className="cursor-pointer list-none font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50">
                    {isFree ? "Who got it" : "Who bought it"} ({s.buyers.length})
                  </summary>
                  <ul className="mt-2 space-y-1 pb-1">
                    {s.buyers.slice(0, 50).map((b, j) => (
                      <li key={j} className="flex justify-between gap-4 text-zinc-700 dark:text-zinc-300">
                        {b.username ? (
                          <Link href={`/@${b.username}`} className="font-medium hover:underline">
                            @{b.username}
                          </Link>
                        ) : (
                          <span className="italic">deleted account</span>
                        )}
                        <LocalTime value={b.at} shape="date" />
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-zinc-100/70 px-4 py-3 dark:bg-zinc-950/60">
      <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-zinc-50">{value}</p>
    </div>
  );
}
