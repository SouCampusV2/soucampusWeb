import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  getPaidOrder,
  buildPaidOrderFromSession,
  ownsOrder,
  recordPaidOrder,
  type PaidOrder,
} from "@/lib/orders";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getCurrentUser } from "@/lib/current-user";
import { downloadHref, SESSION_ID_PATTERN } from "@/lib/downloads";
import { Button, INLINE_LINK } from "@/components/Button";
import { ClearCartOnSuccess } from "@/components/ClearCartOnSuccess";
import { RefreshWhilePending } from "@/components/RefreshWhilePending";
import { CircleNotch } from "@phosphor-icons/react/dist/ssr";

// Ожидание заказа после возврата со Stripe: 8 попыток по 2 секунды —
// около 16 секунд сверх первого рендера. Вебхук обычно успевает за 1–3.
const CONFIRM_ATTEMPTS = 8;
const CONFIRM_INTERVAL_MS = 2000;
import { DISCORD_INVITE } from "@/lib/site";
import { WAIVER_TEXT } from "@/lib/legal";
import { getAllProductsWithStats } from "@/lib/products";
import { getDiscordAccess, type DiscordAccess } from "@/lib/discord-access";
import { DiscordAfterPurchase, latestFreeMaps } from "@/components/DiscordAfterPurchase";
import { readUserRatings } from "@/lib/ratings";
import { ReviewButton } from "@/components/RatingStars";
import { TrackOnMount } from "@/components/AnalyticsLoader";

// Страница персональная (у каждого свой session_id в адресе) — кэшировать
// и предсобирать нечего, рендерится на каждый запрос.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Order complete",
  // Персональная страница с временными ссылками — поисковику здесь
  // делать нечего, как на /terms.
  robots: { index: false, follow: false },
};

// Формат id Checkout Session ("cs_test_..." / "cs_live_...") —
// SESSION_ID_PATTERN из downloads.ts: тот же пропуск проверяет
// /api/download. Всё, что не похоже, отбрасываем до похода в БД и Stripe.

/**
 * Ищет оплаченный заказ. Обычно его уже записал вебхук, но покупатель
 * может вернуться со Stripe РАНЬШЕ, чем вебхук дошёл (или в локальной
 * разработке вебхук вообще не настроен). Тогда спрашиваем Stripe
 * напрямую по секретному ключу — это наш сервер спрашивает Stripe, а не
 * браузер утверждает "я оплатил", верить можно — и записываем заказ
 * сами. recordPaidOrder идемпотентна, поэтому кто бы ни успел первым
 * (вебхук или эта страница), второй ничего не задвоит.
 */
async function findOrRecordOrder(sessionId: string): Promise<PaidOrder | null> {
  const existing = await getPaidOrder(sessionId);
  if (existing) return existing;

  let input;
  try {
    input = await buildPaidOrderFromSession(sessionId);
  } catch (err) {
    // Несуществующий session_id — Stripe отвечает ошибкой при retrieve.
    // Для нас это просто "заказа нет", а не авария. В лог — всё равно:
    // 24.11 на preview страница раз за разом говорила «не нашли» сразу
    // после оплаты, и по логу нельзя было понять, на каком шаге.
    console.warn(
      "[success] Stripe не отдал сессию:",
      sessionId,
      err instanceof Error ? err.message : err
    );
    return null;
  }
  if (!input) {
    console.warn("[success] сессия не оплачена, чужой среды или пуста:", sessionId);
    return null;
  }

  // Запись заказа обёрнута намеренно: на этой странице покупатель уже
  // ЗАПЛАТИЛ, и она не имеет права отдать 500 — что бы ни случилось
  // дальше. Именно это и произошло 12.08: ограничение
  // `price_cents > 0` в схеме отвергало бесплатную карту, транзакция
  // падала целиком, и человек после успешной оплаты видел «A server
  // error occurred» — то есть худшее из возможных сообщений в этом
  // месте.
  //
  // Вместо аварии отдаём null: страница покажет «подтверждаем оплату,
  // обновите через несколько секунд». Это правда — вебхук Stripe
  // повторяет доставку, и когда причина устранена, заказ запишется без
  // участия покупателя. Ошибка при этом уходит в лог сервера громко:
  // молчать о ней нельзя, деньги списаны.
  try {
    await recordPaidOrder(input);
  } catch (err) {
    console.error(
      "Заказ не записан после оплаты:",
      sessionId,
      err instanceof Error ? err.message : err
    );
    return null;
  }

  return getPaidOrder(sessionId);
}

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string; attempt?: string }>;
}) {
  const { session_id: sessionId, attempt: attemptParam } = await searchParams;
  const validId = Boolean(sessionId && SESSION_ID_PATTERN.test(sessionId));

  // ⚠️ Страница — только хозяину заказа (аудит 2026-11, S-04 и S-07).
  //
  // Раньше её открывал любой, у кого есть адрес: без входа, бессрочно,
  // с почтой покупателя и рабочими кнопками Download. И каждый запрос с
  // любым правдоподобным id заставлял сервер идти в Stripe нашим
  // секретным ключом — без входа и без лимита.
  //
  // Теперь сначала спрашиваем, КТО пришёл. Со Stripe человек
  // возвращается обычным переходом, cookie сессии при нём, так что
  // покупатель разницы не заметит; истекла сессия — входит и попадает
  // сюда же.
  const supabase = await createSupabaseServer();
  const viewer = await getCurrentUser(supabase);
  if (!viewer && validId) {
    redirect(
      `/login?next=${encodeURIComponent(`/marketplace/success?session_id=${sessionId}`)}`
    );
  }

  const found = viewer && validId ? await findOrRecordOrder(sessionId!) : null;
  // Чужой заказ выглядит ровно как несуществующий: по разнице ответов
  // нельзя проверять, настоящий ли id.
  const order = found && viewer && ownsOrder(found, viewer) ? found : null;
  if (found && !order) {
    console.warn("[success] заказ найден, но не этого аккаунта:", sessionId);
  }

  // Заказа ещё нет, но id настоящий по виду — скорее всего, вебхук и
  // эта страница разминулись на секунду. Не пугаем «Order not found»,
  // а показываем ожидание и сами переспрашиваем сервер несколько раз.
  // Лимит в адресе (?attempt) — номер попытки; после последней страница
  // честно говорит «не нашли». Чужой и несуществующий id проходят те же
  // попытки, поэтому по ответу их по-прежнему не различить.
  const attempt = Number.parseInt(attemptParam ?? "0", 10) || 0;
  if (!order && viewer && validId && attempt < CONFIRM_ATTEMPTS) {
    return (
      <main className="w-full mx-auto max-w-6xl flex-1 px-6 py-16 sm:py-28">
        <div className="mx-auto max-w-2xl">
          <h1 className="flex items-center gap-4 text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
            <CircleNotch
              size={36}
              weight="bold"
              aria-hidden
              className="shrink-0 animate-spin text-orange-500"
            />
            Confirming your payment…
          </h1>
          <p className="mt-4 leading-7 text-zinc-600 dark:text-zinc-400">
            This usually takes a few seconds. Keep this page open. It
            updates on its own.
          </p>
        </div>
        <RefreshWhilePending intervalMs={CONFIRM_INTERVAL_MS} />
      </main>
    );
  }

  if (!order) {
    return (
      <main className="w-full mx-auto max-w-6xl flex-1 px-6 py-16 sm:py-28">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
            Order not found
          </h1>
          <p className="mt-4 leading-7 text-zinc-600 dark:text-zinc-400">
            We couldn&apos;t confirm this payment. If you&apos;ve just paid, wait a
            few seconds and refresh this page. Still nothing? Reach out on
            Discord and we&apos;ll sort it out.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Button href={DISCORD_INVITE} target="_blank" rel="noopener noreferrer">
              Contact on Discord
            </Button>
            <Button href="/marketplace" variant="secondary">
              Back to the marketplace
            </Button>
          </div>
        </div>
      </main>
    );
  }

  // Кнопка ведёт на /api/download с id сессии как пропуском: там
  // пишется журнал скачиваний и подписывается свежая ссылка на файл.
  // До 2026-09-26 ссылки подписывались здесь, при рендере, и факт
  // скачивания не записывал никто. sessionId здесь уже проверен —
  // иначе заказа бы не было.
  const items = order.items.map((item) => ({
    ...item,
    downloadUrl: item.filePath ? downloadHref(item.productId, sessionId) : null,
  }));

  // Блок «заходи в Discord» (07.12). Оба чтения — не повод ронять страницу
  // после оплаты: сбой витрины — блок без карт, сбой Discord — приглашение.
  // Свои отзывы — чтобы у уже оценённой карты (купил второй раз, вернулся
  // на страницу) кнопка звалась «Edit review» и открывалась с текстом.
  // Сбой — просто пусто: кнопка всё равно работает, отзыв перезапишется.
  const [freeMaps, discordAccess, userRatings] = await Promise.all([
    getAllProductsWithStats()
      .then((all) => latestFreeMaps(all))
      .catch((err) => {
        console.error("[success] бесплатные карты:", err instanceof Error ? err.message : err);
        return [];
      }),
    getDiscordAccess(viewer!.id).catch((err): DiscordAccess | null => {
      console.error("[success] Discord:", err instanceof Error ? err.message : err);
      return null;
    }),
    readUserRatings(supabase, viewer!.id).catch(
      (): Awaited<ReturnType<typeof readUserRatings>> => new Map()
    ),
  ]);

  return (
    <main className="w-full mx-auto max-w-6xl flex-1 px-6 py-16 sm:py-28">
      <ClearCartOnSuccess />
      {/* Последний шаг воронки. userId склеивает его с шагами до Stripe
          (разбор — lib/posthog.ts). */}
      <TrackOnMount
        event="purchase_completed"
        userId={viewer!.id}
        props={{
          order_ref: sessionId!.slice(-8),
          total_cents: order.items.reduce((sum, i) => sum + i.priceCents, 0),
          currency: order.currency,
          items: order.items.length,
        }}
      />
      <div className="mx-auto max-w-2xl">
        <h1 className="text-4xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">
          Thank you! 🎉
        </h1>
        <p className="mt-4 leading-7 text-zinc-600 dark:text-zinc-400">
          Payment confirmed. A receipt was sent to{" "}
          <span className="font-medium text-zinc-950 dark:text-zinc-50">
            {order.customerEmail}
          </span>
          . Your downloads are below, and they stay in My purchases
          whenever you&apos;re signed in.
        </p>

        <ul className="mt-10 space-y-4">
          {items.map((item) => (
            <li
              key={item.title}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800"
            >
              <div>
                <p className="font-semibold text-zinc-950 dark:text-zinc-50">
                  {item.title}
                </p>
                <div className="mt-1 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
                  {(item.priceCents / 100).toLocaleString("en-US", {
                    style: "currency",
                    currency: order.currency,
                  })}
                  {/* Просьба об отзыве (21.12, порядок владельца 12.12):
                      то же окно, что в My purchases. Отзыв под картой
                      видит следующий покупатель, и он же уходит в разметку
                      для поиска (звёзды в выдаче, lib/json-ld.ts). */}
                  <span className="text-zinc-300 dark:text-zinc-700">·</span>
                  <ReviewButton
                    productId={item.productId}
                    title={item.title}
                    initial={userRatings.get(item.productId) ?? null}
                    label="Review this map"
                  />
                </div>
              </div>
              {item.downloadUrl ? (
                // native: обычный <a> — см. проп в Button.tsx.
                <Button href={item.downloadUrl} size="sm" native>
                  Download
                </Button>
              ) : (
                // Файл ещё не загружен в Storage — честно говорим, как
                // получить покупку, а не показываем мёртвую кнопку.
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  File delivery via{" "}
                  <a
                    href={DISCORD_INVITE}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-medium ${INLINE_LINK}`}
                  >
                    Discord
                  </a>
                </p>
              )}
            </li>
          ))}
        </ul>

        {/* Подтверждение согласия после сделки (2026-09-26). Право ЕС
            требует подтвердить покупателю, что он согласился на
            немедленную выдачу и потерял право на отзыв, — повторяем здесь
            те же слова, что были у галочки. Бесплатные заказы сюда не
            приходят вовсе. */}
        <p className="mt-6 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          Played it already? A short review shows up on the map page and
          helps other players pick. You can also write it later from My
          purchases.
        </p>

        <p className="mt-10 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
          At checkout you agreed: “{WAIVER_TEXT}” Faulty files are fixed or
          refunded, see the{" "}
          <Link href="/terms#refunds" className={`font-medium ${INLINE_LINK}`}>
            refund policy
          </Link>
          .
        </p>

        <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
          Lost the link?{" "}
          <Link
            href="/contact"
            className={`font-medium ${INLINE_LINK}`}
          >
            Contact us
          </Link>{" "}
          with your receipt email and we&apos;ll resend it.
        </p>
      </div>

      {/* На всю ширину страницы, а не узкой колонкой заказа (владелец 07.12):
          так в ряд помещается несколько карт. */}
      <div className="mt-16">
        <DiscordAfterPurchase maps={freeMaps} access={discordAccess} />
      </div>
    </main>
  );
}
