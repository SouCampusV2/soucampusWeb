import Image from "next/image";
import Link from "next/link";
import { DownloadSimple, Package } from "@phosphor-icons/react/dist/ssr";
import type { PurchasedItem } from "@/lib/orders";
import { BUTTON_COLORS } from "@/components/Button";
import { FreshBadge } from "@/components/FreshBadge";
import { LocalTime } from "@/components/LocalTime";
import { ReviewButton } from "@/components/RatingStars";

// Купленная карта на /purchases (22.12, владелец: «красивее, с картинками»).
// До этого — строка списка без обложки.

const ACTION =
  "flex h-11 w-full items-center justify-center gap-1.5 px-4 text-sm font-semibold transition-colors";

export function PurchaseCard({
  item,
  url,
  locked,
  review,
  autoOpenReview = false,
}: {
  item: PurchasedItem;
  /** Адрес скачивания; null — файла нет или он заблокирован. */
  url: string | null;
  /** Бесплатная карта, а доступа через Discord сейчас нет. */
  locked: boolean;
  review: { stars: number; body: string } | null;
  autoOpenReview?: boolean;
}) {
  // Обложка — ссылка-дубль названия: с клавиатуры и для скринридера
  // достаточно одной, поэтому эта спрятана от обоих.
  const cover = item.image ? (
    <Image
      src={item.image}
      alt=""
      fill
      sizes="(min-width: 1024px) 340px, (min-width: 640px) 45vw, 90vw"
      className="object-cover"
    />
  ) : (
    <span className="flex h-full items-center justify-center text-zinc-400 dark:text-zinc-600">
      <Package size={40} aria-hidden />
    </span>
  );
  const coverBox = "relative block aspect-video overflow-hidden bg-zinc-100 dark:bg-zinc-900";

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-[#fbfbff] dark:border-zinc-800 dark:bg-zinc-950">
      {item.slug ? (
        <Link href={`/marketplace/${item.slug}`} tabIndex={-1} aria-hidden className={`${coverBox} transition-opacity hover:opacity-90`}>
          {cover}
        </Link>
      ) : (
        <div className={coverBox}>{cover}</div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 truncate text-lg font-semibold text-zinc-950 dark:text-zinc-50">
            {item.slug ? (
              <Link href={`/marketplace/${item.slug}`} className="hover:text-orange-600 dark:hover:text-orange-400">
                {item.title}
              </Link>
            ) : (
              item.title
            )}
          </h2>
          {/* «Сейчас» знает только браузер — разбор в самом компоненте. */}
          <FreshBadge purchasedAt={item.purchasedAt} />
        </div>
        {/* Момент покупки — в поясе читателя, поэтому LocalTime. */}
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {item.free ? "Free" : "Bought"} · <LocalTime value={item.purchasedAt} shape="date" />
        </p>
        <div className="mb-4 mt-3 flex items-center gap-2">
          <ReviewButton
            productId={item.productId}
            title={item.title}
            initial={review}
            autoOpen={autoOpenReview}
          />
        </div>

        <div className="mt-auto">
          {url && locked ? (
            // Без доступа вместо Download — путь к нему. /api/download увёл
            // бы туда же, но молча: человек не понял бы почему.
            <Link href="/settings?discord=required#discord" className={`${ACTION} ${BUTTON_COLORS.secondary}`}>
              How to download
            </Link>
          ) : url ? (
            // Обычный <a>, не next/link: см. downloadHref.
            <a href={url} className={`${ACTION} ${BUTTON_COLORS.primary}`}>
              <DownloadSimple size={16} weight="bold" aria-hidden />
              Download
            </a>
          ) : (
            <p className="py-2.5 text-center text-sm text-zinc-500 dark:text-zinc-400">
              {/* Заблокированный файл — решение площадки: «скоро» было бы
                  неправдой. */}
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
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
