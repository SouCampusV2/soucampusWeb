import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Unbounded } from "next/font/google";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getCurrentUser } from "@/lib/current-user";
import { getPurchasesForUser } from "@/lib/orders";
import { downloadHref } from "@/lib/downloads";
import { readUserRatings } from "@/lib/ratings";
import { ReviewButton } from "@/components/RatingStars";
import { PageGlow } from "@/components/PageGlow";
import { BUTTON_COLORS } from "@/components/Button";
import { LocalTime } from "@/components/LocalTime";
import { FreshBadge } from "@/components/FreshBadge";
import { FreeMapsAccessBanner } from "@/components/FreeMapsAccessBanner";
import { canGetFreeMaps, getDiscordAccess, type DiscordAccess } from "@/lib/discord-access";

const displayFont = Unbounded({ weight: "800", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "My purchases",
  robots: { index: false },
};

// Личная страница — не кэшируем, гасим унаследованный от (site)
// revalidate = 60 (подробно — в notifications/page.tsx). Покупка
// появляется по вебхуку Stripe, то есть тоже без участия смотрящего.
export const dynamic = "force-dynamic";

// Только покупки — ни карточки профиля, ни его редактирования (просьба
// владельца 2026-07-30). Раньше всё это жило одной страницей /profile, и
// пункт меню «My purchases» вёл на страницу, где покупки были третьим
// блоком сверху. Профиль теперь редактируется в /settings, свои карты —
// в /resources, здесь только купленное.
export default async function PurchasesPage({
  searchParams,
}: {
  searchParams: Promise<{ review?: string }>;
}) {
  // ?review=<id карты> — из письма о покупке (21.12): окно отзыва на эту
  // карту открывается само. Чужой или выдуманный id ни на что не влияет —
  // он сравнивается только со своими покупками ниже.
  const { review: reviewProductId } = await searchParams;
  const supabase = await createSupabaseServer();
  const user = await getCurrentUser(supabase);

  if (!user) {
    // Вход не должен терять просьбу об отзыве: письмо открывают и там,
    // где человек ещё не вошёл.
    const next = reviewProductId
      ? `/purchases?review=${encodeURIComponent(reviewProductId)}`
      : "/purchases";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }

  // Ссылка на скачивание — наш обработчик, а не подписанный адрес
  // Storage (с 2026-09-26): он пишет журнал скачиваний и подписывает
  // файл в момент клика. Раньше здесь подписывался каждый файл на
  // каждый показ страницы, и факт скачивания не видел никто.
  const purchases = await getPurchasesForUser(user.id);
  const downloads = purchases.map((p) => ({
    ...p,
    url: p.filePath ? downloadHref(p.productId) : null,
  }));

  // Бесплатные карты скачиваются только участнику Discord-сервера (замок
  // в /api/download). Спрашиваем, только если такие карты есть; сбой
  // чтения — молчим, а не пугаем: замок всё равно на сервере.
  let freeAccess: DiscordAccess | null = null;
  if (downloads.some((d) => d.free)) {
    try {
      freeAccess = await getDiscordAccess(user.id);
    } catch (err) {
      console.error("[purchases] Discord не прочитался:", err instanceof Error ? err.message : err);
    }
  }
  const freeLocked = freeAccess !== null && !canGetFreeMaps(freeAccess);

  // Свои отзывы — чтобы окно открывалось с прежними звёздами и текстом.
  const userRatings = await readUserRatings(supabase, user.id);

  return (
    <main className="relative w-full overflow-x-clip px-6">
      <PageGlow color="rgba(249,115,22,0.28)" />
      <section className="relative pb-28 pt-10 sm:pt-20">
        {/* max-w-3xl — одна колонка с /resources (17.11, владелец: «как
            Your resources»); до этого 2xl. */}
        <div className="mx-auto max-w-3xl">
          <h1
            className={`${displayFont.className} text-center text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-5xl`}
          >
            My purchases
          </h1>

          {downloads.length === 0 ? (
            <div className="mt-10 rounded-3xl border border-zinc-200 bg-[#fbfbff] p-12 text-center dark:border-zinc-800 dark:bg-zinc-950">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                You haven&apos;t bought any maps yet.
              </p>
              <Link
                href="/marketplace"
                className="mt-3 inline-block text-sm font-semibold text-orange-500 underline decoration-2 underline-offset-4 hover:text-orange-600 dark:text-orange-400 dark:hover:text-orange-500"
              >
                Browse the marketplace
              </Link>
            </div>
          ) : (
            <>
            {freeLocked && freeAccess && <FreeMapsAccessBanner access={freeAccess} />}
            <ul className={`${freeLocked ? "mt-4" : "mt-10"} space-y-3`}>
              {downloads.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 bg-[#fbfbff] px-5 py-4 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {item.slug ? (
                        <Link
                          href={`/marketplace/${item.slug}`}
                          className="truncate font-semibold text-zinc-950 hover:underline dark:text-zinc-50"
                        >
                          {item.title}
                        </Link>
                      ) : (
                        <span className="truncate font-semibold text-zinc-950 dark:text-zinc-50">
                          {item.title}
                        </span>
                      )}
                      {/* «Сейчас» знает только браузер — почему так и
                          что это меняет, разобрано в самом компоненте. */}
                      <FreshBadge purchasedAt={item.purchasedAt} />
                    </div>

                    <div className="mt-1.5 flex items-center gap-2">
                      {/* Момент покупки — в поясе читателя, поэтому
                          LocalTime, а не formatDate: тот пришпилен к UTC
                          и предназначен для дней-ключей (столбики
                          графика), а не для «когда это случилось». */}
                      <LocalTime
                        value={item.purchasedAt}
                        className="text-xs text-zinc-500 dark:text-zinc-400"
                      />
                      <span className="text-xs text-zinc-300 dark:text-zinc-700">
                        ·
                      </span>
                      {/* Отзыв — звёзды и обязательный текст (26.10),
                          правится в окне. */}
                      <ReviewButton
                        productId={item.productId}
                        title={item.title}
                        initial={userRatings.get(item.productId) ?? null}
                        autoOpen={item.productId === reviewProductId}
                      />
                    </div>
                  </div>

                  {/* Бесплатная карта без доступа: вместо Download — путь к
                      нему. Кнопка вела бы туда же (/api/download уводит в
                      Settings), но молча — человек не понял бы почему. */}
                  {item.url && item.free && freeLocked ? (
                    <Link
                      href="/settings?discord=required#discord"
                      className={`inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-sm font-semibold transition-colors ${BUTTON_COLORS.secondary}`}
                    >
                      How to download
                    </Link>
                  ) : /* Обычный <a>, не next/link: см. downloadHref. */
                  item.url ? (
                    <a
                      href={item.url}
                      className={`inline-flex shrink-0 items-center gap-1.5 px-4 py-2 text-sm font-semibold transition-colors ${BUTTON_COLORS.primary}`}
                    >
                      <DownloadSimple size={16} weight="bold" />
                      Download
                    </a>
                  ) : (
                    <span className="shrink-0 text-xs text-zinc-400 dark:text-zinc-500">
                      {/* Заблокированный файл — решение площадки, а не
                          «ещё не загрузили»: обещать «скоро» здесь значило
                          бы соврать. */}
                      {item.fileBlocked ? (
                        <>
                          File withdrawn:{" "}
                          <Link href="/support" className="underline underline-offset-2">
                            contact support
                          </Link>
                        </>
                      ) : (
                        "File coming soon"
                      )}
                    </span>
                  )}
                </li>
              ))}
            </ul>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
