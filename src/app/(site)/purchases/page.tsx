import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getCurrentUser } from "@/lib/current-user";
import { getPurchasesForUser } from "@/lib/orders";
import { downloadHref } from "@/lib/downloads";
import { readUserRatings } from "@/lib/ratings";
import { Button } from "@/components/Button";
import { AccountPage, AccountPanel } from "@/components/AccountPage";
import { PurchaseCard } from "@/components/PurchaseCard";
import { FreeMapsAccessBanner } from "@/components/FreeMapsAccessBanner";
import { canGetFreeMaps, getDiscordAccess, type DiscordAccess } from "@/lib/discord-access";

export const metadata: Metadata = {
  title: "Purchases",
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
    <AccountPage title="Purchases">
      {freeLocked && freeAccess && <FreeMapsAccessBanner access={freeAccess} />}
      <AccountPanel>
        {downloads.length === 0 ? (
          <div className="py-10 text-center">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              You haven&apos;t bought any maps yet.
            </p>
            <div className="mt-5 flex justify-center">
              <Button href="/marketplace" size="md">
                Browse the marketplace
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              {downloads.length} {downloads.length === 1 ? "map" : "maps"}, newest first.
              Download them again whenever you need.
            </p>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {downloads.map((item) => (
                <PurchaseCard
                  key={item.productId}
                  item={item}
                  url={item.url}
                  locked={item.free && freeLocked}
                  review={userRatings.get(item.productId) ?? null}
                  autoOpenReview={item.productId === reviewProductId}
                />
              ))}
            </ul>
          </>
        )}
      </AccountPanel>
    </AccountPage>
  );
}
