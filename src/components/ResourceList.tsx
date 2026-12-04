"use client";

import { useState } from "react";
import Link from "next/link";
import { MagnifyingGlass, PencilSimple, Plus } from "@phosphor-icons/react";
import { BUTTON_COLORS, BUTTON_PILL } from "@/components/Button";
import { RefreshButton } from "@/components/RefreshButton";
import { ResourceActions } from "@/components/ResourceActions";
import type { OwnProduct } from "@/lib/moderation";

// Список своих карт на /resources (04.12, вариант владельца из
// лаборатории: группы из варианта 4, цвета и поиск из варианта 2).
//
// Почему группы, а не один список по дате: автор приходит сюда чаще всего
// с вопросом «что с моими картами и надо ли мне что-то сделать». Группа
// «Needs your attention» сверху отвечает на него, не заставляя читать
// бейдж у каждой строки. Цифр продаж здесь нет намеренно — они живут на
// вкладке Sales, страница карт остаётся простой (решение владельца 04.12).
//
// Клиентский компонент — только ради поиска: фильтрует уже пришедший с
// сервера список, без запросов. Права, состав и причины решает сервер.

type GroupKey = "attention" | "review" | "live" | "hidden";

const GROUPS: { key: GroupKey; title: string; dot: string }[] = [
  { key: "attention", title: "Needs your attention", dot: "bg-red-500" },
  { key: "review", title: "In review", dot: "bg-zinc-400" },
  { key: "live", title: "Live", dot: "bg-lime-500" },
  { key: "hidden", title: "Hidden by you", dot: "bg-zinc-400" },
];

/**
 * В какую группу карта попадает. «Внимание» — всё, где автору есть что
 * прочитать или исправить: отказ, снятие, удаление площадкой, блокировка
 * файла. Блокировка — первой, как и в бейдже: она бьёт по купившим
 * прямо сейчас, в каком бы состоянии ни была карта.
 */
function groupOf(p: OwnProduct): GroupKey {
  if (p.fileBlocked) return "attention";
  if (p.state === "rejected" || p.state === "suspended" || p.state === "deleted") return "attention";
  if (p.state === "pending") return "review";
  if (p.state === "hidden") return "hidden";
  return "live";
}

export function ResourceList({
  products,
  canAdd,
  listClassName = "bg-zinc-100/70 dark:bg-zinc-950/60",
  inputClassName = "bg-zinc-100 dark:bg-zinc-950/60",
}: {
  products: OwnProduct[];
  /** false — пауза после тяжёлого отказа: кнопка вела бы на закрытую форму. */
  canAdd: boolean;
  /** Фон блока строк группы и поля поиска — зависят от панели вокруг. */
  listClassName?: string;
  inputClassName?: string;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? products.filter((p) => p.title.toLowerCase().includes(q)) : products;

  return (
    <div>
      <p className="max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
        Everything you&apos;ve uploaded, grouped by where it stands. Text and
        price change right away; a new file or new images go back to review
        first.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {/* Единственная главная кнопка страницы — остальные действия
            второстепенные (04.12, владелец). */}
        {canAdd && (
          <Link href="/resources/new" className={`${BUTTON_PILL} ${BUTTON_COLORS.primary}`}>
            Add a map
            <Plus size={16} weight="bold" />
          </Link>
        )}
        <label className="relative min-w-[12rem] flex-1">
          <span className="sr-only">Search your maps</span>
          <MagnifyingGlass
            size={16}
            aria-hidden
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your maps"
            className={`h-10 w-full rounded-full pl-10 pr-4 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 dark:text-zinc-50 ${inputClassName}`}
          />
        </label>
        {/* Статус карт меняет модерация, а не владелец страницы. */}
        <RefreshButton label="Check the status of your maps" />
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          No maps match &ldquo;{query.trim()}&rdquo;.
        </p>
      ) : (
        <div className="mt-6 space-y-7">
          {GROUPS.map((group) => {
            const items = shown.filter((p) => groupOf(p) === group.key);
            if (items.length === 0) return null;
            return (
              <section key={group.key}>
                <h3 className="mb-2.5 flex items-center gap-2 px-1 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  <span aria-hidden className={`h-2 w-2 rounded-full ${group.dot}`} />
                  {group.title}
                  {/* Число — плашкой, а не бледной цифрой: zinc-400 на
                      стекле почти пропадал (04.12, владелец). */}
                  <span className="rounded-full bg-zinc-950/[0.07] px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-50/[0.1] dark:text-zinc-200">
                    {items.length}
                  </span>
                </h3>
                {/* ⚠️ Без overflow-hidden: он обрезал меню «⋯» последней
                    строки, и выпадашка пряталась под следующей группой (04.12). */}
                <ul className={`rounded-2xl ${listClassName}`}>
                  {items.map((product, i) => (
                    <ResourceRow key={product.id} product={product} first={i === 0} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ResourceRow({ product, first }: { product: OwnProduct; first: boolean }) {
  const note = reasonOf(product);
  const badge = badgeOf(product);
  // Отклонённую и снятую автор чинит — подпись говорит, зачем идти в
  // форму. Кнопка всё равно второстепенная: главная на странице одна,
  // Add a map (04.12, владелец).
  const fixing = product.state === "rejected" || product.state === "suspended";
  const onMarketplace = product.state === "live" && product.creatorActive;

  return (
    <li
      className={`p-3 ${first ? "" : "border-t border-zinc-950/[0.05] dark:border-zinc-50/[0.05]"}`}
    >
      <div className="flex items-center gap-4">
        {/* Картинка и название — ссылка на витрину, если карта там есть
            (04.12, владелец: вместо отдельного глазика). У остальных
            публичной страницы нет (RLS), ссылка вела бы в 404 — там это
            просто текст. */}
        <MaybeLink
          href={onMarketplace ? `/marketplace/${product.slug}` : null}
          className="group flex min-w-0 flex-1 items-center gap-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={product.image}
            alt=""
            className={`h-14 w-24 shrink-0 rounded-xl object-cover ${onMarketplace ? "transition-opacity group-hover:opacity-85" : ""}`}
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`truncate font-semibold text-zinc-950 dark:text-zinc-50 ${onMarketplace ? "group-hover:text-orange-600 dark:group-hover:text-orange-400" : ""}`}
              >
                {product.title}
              </span>
              {badge && (
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                  {badge.label}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{product.price}</p>
          </div>
        </MaybeLink>

        {/* Edit на одном месте во всех строках (04.12): справа всегда две
            вещи — Edit и «⋯». У удалённой карты Edit нет, но место под
            него держим, чтобы «⋯» не прыгал. */}
        <div className="flex shrink-0 items-center gap-1">
          {product.state !== "deleted" ? (
            <Link
              href={`/resources/${product.slug}/edit`}
              className={`${BUTTON_PILL} ${BUTTON_COLORS.secondary} w-24`}
            >
              {fixing ? "Fix" : "Edit"}
              <PencilSimple size={16} weight="bold" />
            </Link>
          ) : (
            <span aria-hidden className="w-24" />
          )}
          {/* Обёртка держит ширину и у удалённой карты, где меню нет. */}
          <div className="w-10">
            <ResourceActions
              productId={product.id}
              title={product.title}
              state={product.state}
              slug={product.slug}
              onMarketplace={onMarketplace}
            />
          </div>
        </div>
      </div>

      {/* Причина — под строкой целиком: автор обязан прочитать её всю.
          Переносы сохраняем — текст собран списком пунктов. */}
      {note && (
        <p className="mt-2.5 whitespace-pre-line rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
          <span className="font-semibold">{note.label} </span>
          {note.text}
        </p>
      )}
    </li>
  );
}

/**
 * Бейдж — только там, где группа не говорит всего. В «Live» живая карта
 * без бейджа; «Paused» — если на витрине её нет из-за статуса автора.
 * В «Needs your attention» бейдж называет, ЧТО именно случилось.
 */
function badgeOf(p: OwnProduct): { label: string; className: string } | null {
  const red = "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400";
  const orange = "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300";
  if (p.fileBlocked) return { label: "File blocked", className: red };
  if (p.state === "rejected") return { label: "Rejected", className: red };
  if (p.state === "deleted") return { label: "Removed", className: red };
  if (p.state === "suspended") return { label: "Taken down", className: orange };
  if (p.state === "live" && !p.creatorActive) return { label: "Paused", className: orange };
  return null;
}

/**
 * Что случилось с картой и почему. Порядок веток — что важнее автору:
 * блокировка файла, удаление, отказ, снятие, и последним — пауза из-за
 * статуса автора (претензии к самой карте там нет).
 */
function reasonOf(p: OwnProduct): { label: string; text: string } | null {
  if (p.fileBlocked) {
    return {
      label: "File blocked by the site team:",
      text: `${p.fileBlockReason ?? "No reason was recorded."} Buyers can't download it and the map can't be bought. Write to support to sort it out.`,
    };
  }
  if (p.state === "deleted") {
    // Своё удаление сюда не доходит (getOwnProducts его не отдаёт), но
    // подпись «удалила площадка» под решением автора была бы обвинением
    // на пустом месте — ветка стоит на случай смены фильтра.
    if (p.deletedBy === "creator") {
      return {
        label: "You deleted this map:",
        text: "It is off the marketplace. The file is still kept. Write to support if you need it back.",
      };
    }
    return {
      label: "Removed by the site team:",
      text: p.suspensionReason ?? "No reason was recorded. Get in touch with support.",
    };
  }
  if (p.state === "rejected" && p.rejectionReason) {
    return { label: "Why it was rejected:", text: p.rejectionReason };
  }
  if (p.state === "suspended" && p.suspensionReason) {
    return { label: "Why it was taken down:", text: p.suspensionReason };
  }
  if (!p.creatorActive) {
    return {
      label: "Off the marketplace while your creator access is closed:",
      text: "Nothing is wrong with this map. It comes back with your creator status.",
    };
  }
  return null;
}

function MaybeLink({
  href,
  className,
  children,
}: {
  href: string | null;
  className: string;
  children: React.ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={className} title="View on the marketplace">
      {children}
    </Link>
  );
}
