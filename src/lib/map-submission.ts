import type { EditableSpecs, ProductCategory, ProductState } from "@/lib/products";
import { SHOP_CATEGORIES } from "@/lib/products";
import { isPendingObject } from "@/lib/upload-limits";
import { isLocalPath } from "@/lib/site";
import { DESCRIPTION_LINK_SITES, disallowedDescriptionLinks } from "@/lib/description-links";

// Свои адреса, которые картинками не бывают: обработчики и служебные
// маршруты. Запрос к ним из <img> — это действие от имени смотрящего.
const LOCAL_NOT_IMAGES = ["/api/", "/auth/", "/admin", "/_next/"];

// ============================================================
// Форма того, что браузер присылает шлюзу записи карты, и правила, по
// которым это принимается. Шлюз записи, путь №2 (2026-09-13).
//
// ПОЧЕМУ ОТДЕЛЬНЫЙ МОДУЛЬ. Здесь встречаются две стороны: формы
// (клиентские компоненты) и обработчик /api/creator/map (сервер со
// служебным ключом). Тот же приём, что notification-shape.ts и
// map-review-shape.ts: общая ФОРМА данных живёт там, куда можно смотреть с
// обеих сторон, и клиент не тянет за собой ничего серверного.
//
// ⚠️ EditableSpecs/EMPTY_SPECS/specsToColumns заодно переехали из
// SpecFields.tsx в products.ts. Тот помечен "use client", и обработчик,
// импортируя из него чистую функцию, тащил бы за ней клиентскую границу
// — а место характеристик и так рядом с остальной формой карты.
// ============================================================

/**
 * То, что форма присылает шлюзу. Ни состояния, ни автора, ни slug здесь
 * нет намеренно: их назначает сервер. Клиент называет СОДЕРЖИМОЕ — ровно
 * то же разделение, что в пути №1, где путь в бакете строил сервер.
 */
export type MapSubmission = {
  title: string;
  summary: string;
  /** HTML из Tiptap — санитизируется при показе (sanitize.ts), не здесь. */
  description: string;
  /** Обложка — выбранная автором картинка галереи. */
  coverUrl: string;
  /** Остальные картинки, по порядку. */
  galleryUrls: string[];
  priceCents: number;
  category: ProductCategory;
  /**
   * Путь файла карты в бакете product-files. При правке null означает
   * «файл не меняли»; при создании обязателен.
   */
  filePath: string | null;
  specs: EditableSpecs;
  reactionOptionId: string | null;
  /** Страница на BuiltByBit или null. Проверка — isBuiltByBitUrl. */
  buyUrl: string | null;
};

/**
 * Ссылка «Buy on BuiltByBit» (24.11): только https и только BuiltByBit —
 * кнопка с нашей страницы не должна уводить куда угодно. Та же проверка
 * стоит в базе (products_buy_url_check).
 */
export function isBuiltByBitUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      (url.hostname === "builtbybit.com" || url.hostname === "www.builtbybit.com") &&
      !url.username &&
      !url.port &&
      value.length <= 300 &&
      !/\s/.test(value)
    );
  } catch {
    return false;
  }
}

// ------------------------------------------------------------
// Потолки.
//
// ⚠️ Числа НЕ равны тем, что в базе (products_text_len), и это осознанно
// — то же разделение, что описано в самой миграции 20260820140000: база
// про «не клади мегабайт», обработчик про «это похоже на карту».
// Поставить их вплотную значит получить непонятную ошибку сохранения при
// первом же послаблении в интерфейсе.
// ------------------------------------------------------------
export const TITLE_MAX = 120;
export const SUMMARY_MAX = 300;
export const DESCRIPTION_MAX = 200_000;
/** Картинок всего (обложка + галерея) — столько же, сколько берёт GalleryPicker. */
export const GALLERY_MAX = 15;
/**
 * Потолок цены — €1000. Решение о продукте, а не о схеме, поэтому живёт
 * в коде: поднять — деплой, а не миграция (тот же раздел обязанностей,
 * что у чисел в rate-limit.ts). Нужен он не от злоумышленника —
 * переплата никому не вредит, — а от опечатки: «2500» вместо «25.00»
 * уходит на витрину ценой в две с половиной тысячи евро.
 */
export const PRICE_MAX_CENTS = 100_000;
/** Минимальный платёж Stripe в евро — €0.50. Меньше он не проводит. */
export const PRICE_MIN_PAID_CENTS = 50;

const CATEGORY_SLUGS = new Set<string>(SHOP_CATEGORIES.map((c) => c.slug));

/**
 * Наша ли это картинка.
 *
 * Два разрешённых вида, и оба наши:
 *   - публичная ссылка бакета product-images;
 *   - свой же статический файл («/portfolio/…») — на таких стоит
 *     засеянный каталог, и правка такой карты не должна ломаться.
 *
 * ⚠️ Чужой хост запрещён не из аккуратности. Обложку показывает витрина
 * ВСЕМ посетителям, то есть браузер каждого сам сходит по этому адресу:
 * имея право положить туда что угодно, автор собирал бы IP всех, кто
 * открыл магазин. Это тот же вопрос, что пункт 11 приоритетов (img в
 * описании).
 *
 * ⚠️ С 2026-09-22 функцию зовут ДВОЕ: шлюз — про обложку и галерею, и
 * `sanitizeDescription` — про картинки внутри описания. Правило одно,
 * и меняется оно здесь: ослабишь — откроешь оба места сразу.
 */
export function isOwnImageUrl(url: string, supabaseUrl: string): boolean {
  if (typeof url !== "string" || url.length === 0 || url.length > 2048) return false;
  // Непроверенная загрузка — ещё не наша картинка, см. PENDING_PREFIX.
  if (isPendingObject(url)) return false;
  // Свой статический файл. «//evil.com» сюда НЕ попадает: это
  // протокол-относительный адрес, ведущий наружу — ровно та ловушка,
  // которую ловит safeHref в уведомлениях.
  //
  // ⚠️ Двух условий сверх этого (аудит 2026-11, S-21):
  //   1) isLocalPath, а не «один слэш в начале»: `/\evil.com` браузер
  //      открывает как `//evil.com` — картинка с чужого сервера, который
  //      видит IP каждого посетителя страницы;
  //   2) не обработчик. Картинка `/api/download?product=…` заставляла бы
  //      браузер каждого покупателя «скачивать» карту при открытии
  //      страницы — и писать строку в журнал, по которому решаются споры.
  if (url.startsWith("/")) {
    return isLocalPath(url) && !LOCAL_NOT_IMAGES.some((prefix) => url.startsWith(prefix));
  }
  if (!supabaseUrl) return false;
  const base = supabaseUrl.replace(/\/+$/, "");
  return url.startsWith(`${base}/storage/v1/object/public/product-images/`);
}

function badText(value: unknown, max: number): boolean {
  return typeof value !== "string" || value.trim().length === 0 || value.length > max;
}

/**
 * Проверка присланного — чистая функция, поэтому под тестами.
 *
 * Возвращает текст для ЧЕЛОВЕКА или null, если всё в порядке. Текст
 * человеческий, а не машинный, по той же причине, что в пути №1: на
 * другом конце автор, а не отладчик, и «bad request» он читает как
 * поломку сайта.
 */
export function checkMapSubmission(
  input: MapSubmission,
  supabaseUrl: string
): string | null {
  if (badText(input.title, TITLE_MAX)) {
    return `Give the map a title, up to ${TITLE_MAX} characters.`;
  }
  if (badText(input.summary, SUMMARY_MAX)) {
    return `Write a short summary, up to ${SUMMARY_MAX} characters.`;
  }
  if (badText(input.description, DESCRIPTION_MAX)) {
    return "Write a description.";
  }
  // Ссылки описания — только на сайт и три площадки (аудит 2026-11,
  // S-18). Отказ здесь — чтобы автор увидел, какая ссылка не подошла, а
  // не обнаружил после сохранения, что она стала обычным текстом.
  // Защищает не эта строка, а санитайзер при показе: см. шапку
  // description-links.ts.
  const badLink = disallowedDescriptionLinks(input.description)[0];
  if (badLink !== undefined) {
    return `Links in the description can only lead to ${DESCRIPTION_LINK_SITES}. Remove the link to “${badLink.slice(0, 80)}”.`;
  }
  // «free» — не категория, а цена 0 (см. filterByCategory в products.ts).
  // Пришла она сюда — значит запрос собран мимо формы.
  if (!CATEGORY_SLUGS.has(input.category) || input.category === "free") {
    return "Pick a category from the list.";
  }
  if (
    !Number.isInteger(input.priceCents) ||
    input.priceCents < 0 ||
    input.priceCents > PRICE_MAX_CENTS
  ) {
    return `Enter a price between €0 and €${PRICE_MAX_CENTS / 100}.`;
  }
  // Платная цена ниже минимума Stripe не покупается вовсе: Stripe
  // отказывает в создании оплаты, и покупатель видит сбой (аудит
  // 2026-11, S-09). Ноль — бесплатная карта, она идёт мимо Stripe.
  if (input.priceCents > 0 && input.priceCents < PRICE_MIN_PAID_CENTS) {
    return `A paid map costs at least €${(PRICE_MIN_PAID_CENTS / 100).toFixed(2)}, or make it free.`;
  }
  if (!Array.isArray(input.galleryUrls) || input.galleryUrls.length + 1 > GALLERY_MAX) {
    return `You can have up to ${GALLERY_MAX} images.`;
  }
  for (const url of [input.coverUrl, ...input.galleryUrls]) {
    if (!isOwnImageUrl(url, supabaseUrl)) {
      return "Images have to be uploaded here. Links to other sites aren't accepted.";
    }
  }
  const specsProblem = checkSpecs(input.specs);
  if (specsProblem) return specsProblem;
  if (input.reactionOptionId !== null && typeof input.reactionOptionId !== "string") {
    return "Pick a reaction from the list, or none at all.";
  }
  if (input.buyUrl !== null && (typeof input.buyUrl !== "string" || !isBuiltByBitUrl(input.buyUrl))) {
    return "The buy link has to be a page on builtbybit.com, starting with https://.";
  }
  return null;
}

/**
 * Характеристики.
 *
 * ⚠️ Значения со словарями product-specs.ts НЕ сверяются, и это то же
 * решение, что у фильтров витрины: словарь там про вкус и пополняется
 * без миграции, а выбросив «неизвестное» значение, мы сделали бы старую
 * карту ненаходимой её же характеристикой. Проверяем ОБЪЁМ — сколько
 * значений и какой длины, — то есть ровно то, чем стережёт база
 * (ограничение products_specs_len).
 */
function checkSpecs(specs: EditableSpecs): string | null {
  if (!specs || typeof specs !== "object") {
    return "Something's off with the map details.";
  }
  const lists: [unknown, number][] = [
    [specs.mcVersions, 40],
    [specs.mapTypes, 12],
    [specs.gameModes, 12],
    [specs.themes, 12],
    [specs.fileFormats, 8],
  ];
  for (const [list, max] of lists) {
    if (!Array.isArray(list) || list.length > max) {
      return "Too many map details picked.";
    }
    if (list.some((v) => typeof v !== "string" || v.length > 32)) {
      return "Something's off with the map details.";
    }
  }
  if (
    specs.mapSize !== null &&
    (typeof specs.mapSize !== "string" || specs.mapSize.length > 32)
  ) {
    return "Something's off with the map details.";
  }
  return null;
}

// ------------------------------------------------------------
// Машина состояний при правке автором.
// ------------------------------------------------------------

/** Что правка автора делает с состоянием карты. */
export type EditOutcome = {
  state: ProductState;
  submissionKind: "after_takedown" | "after_rejection" | "file_changed" | "images_changed";
};

/**
 * Куда уезжает карта, когда её правит автор.
 *
 * ⚠️ ЭТО ПОВТОРЕНИЕ ТРИГГЕРА guard_product_author_edit, и повторение
 * СОЗНАТЕЛЬНОЕ — значит, о нём надо сказать вслух, а не сделать молча.
 *
 * Пока правка шла из браузера, решал триггер. Шлюз пишет служебным
 * ключом, а триггер первой строкой проверяет
 * `auth.role() = 'authenticated'` и для служебной роли возвращает new как
 * есть. Иначе и нельзя: под той же ролью ходит модерация, которая как раз
 * состояния и назначает, — а отличить «наш сервер от имени автора» от
 * «наш сервер от имени владельца» база не может. Различать их —
 * обязанность того, кто знает, какую кнопку нажали, то есть обработчика.
 *
 * Триггер при этом НЕ удаляется. Он остаётся вторым рубежом на случай
 * бага здесь или ещё не мигрировавшего пути — defense in depth, ровно
 * как записано в ARCHITECTURE.md § 5.4, шаг 5.
 *
 * null означает «состояние не трогаем»: правка текста и цены живой карты
 * ничего не меняет (решение владельца 17.11).
 *
 * imagesChanged — появилась хоть одна НОВАЯ картинка (обложка или
 * галерея). Перестановка и удаление старых — нет: показать на витрине
 * то, чего модератор не видел, они не могут.
 */
export function outcomeOfAuthorEdit(
  state: ProductState,
  fileChanged: boolean,
  imagesChanged: boolean,
  /**
   * Правит модератор свою карту (07.12): одобренная остаётся одобренной —
   * ждать одобрения от самого себя незачем. Кто это — решает обработчик
   * по полному входу в админку, не флаг из формы.
   */
  selfModerated = false
): EditOutcome | null {
  if (state === "suspended") {
    return { state: "pending", submissionKind: "after_takedown" };
  }
  if (state === "rejected") {
    return { state: "pending", submissionKind: "after_rejection" };
  }
  // Без этого можно было бы провести безобидную карту через модерацию, а
  // потом подложить покупателям что угодно под нашим брендом.
  //
  // ⚠️ И спрятанную тоже (аудит 2026-11, S-13). До этого условие было
  // только про `live`, и защита обходилась в три нажатия: спрятать карту
  // → заменить файл (состояние hidden, очередь не срабатывает) → вернуть
  // на витрину. Спрятанная карта — это ОДОБРЕННАЯ карта, которую автор
  // вправе вернуть сам; значит, файл в ней обязан быть тем, что одобрен.
  // Триггер guard_product_author_edit повторяет это же условие — миграция
  // 20261110120000.
  //
  // Картинки — тем же путём (аудит 2026-11, S-18): без этого одобренная
  // карта меняла обложку и галерею на рекламу или чужую работу, и
  // модерация этого не видела. Миграция 20261203120000.
  if (state === "live" || state === "hidden") {
    if (selfModerated) return null;
    if (fileChanged) return { state: "pending", submissionKind: "file_changed" };
    if (imagesChanged) return { state: "pending", submissionKind: "images_changed" };
  }
  return null;
}

// ------------------------------------------------------------
// Не чаще раза в неделю (решение владельца 17.11, S-18).
// ------------------------------------------------------------

/** Сколько ждать между заменами файла или картинок одобренной карты. */
export const MEDIA_CHANGE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * До какого момента замена файла или картинок одобренной карты закрыта.
 * null — можно сейчас.
 *
 * Считается от media_changed_at — когда карту последний раз отправили в
 * очередь такой правкой. Неделя — не про нагрузку на сервер, а про
 * модерацию: каждая такая правка — ещё одна карта в очереди у владельца,
 * и карусель «заменил → одобрили → заменил» иначе ничем не ограничена.
 */
export function mediaChangeBlockedUntil(
  lastChangedAt: string | null,
  now: Date
): Date | null {
  if (!lastChangedAt) return null;
  const until = new Date(new Date(lastChangedAt).getTime() + MEDIA_CHANGE_COOLDOWN_MS);
  return until > now ? until : null;
}
