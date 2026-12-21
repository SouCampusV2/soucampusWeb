// JSON для вставки внутрь <script type="application/ld+json">.
//
// ⚠️ JSON.stringify НЕ БЕЗОПАСЕН ВНУТРИ <script>. Он экранирует кавычки и
// обратные слэши — то, что опасно для JSON, — но не `<`. А HTML-парсер
// браузера ищет конец тега раньше, чем кто-либо начнёт читать JSON: строка
// `</script><script>…` в любом значении закрывает наш тег и открывает свой.
//
// Сегодня JsonLd зовут только главная и /about, и данные там — наши
// константы. Но SEO-план требует JSON-LD на странице КАРТЫ, и тогда внутрь
// потечёт название от автора. Ловушка была записана в ARCHITECTURE.md § 7
// ещё в августе с пометкой «лечится одной строкой при добавлении»;
// закрыта заранее 2026-09-22 — строка, которую надо не забыть в будущем,
// хуже строки, которая уже стоит.
//
// `<` → `<` меняет только запись, а не смысл: для JSON-парсера это
// тот же символ, поисковик прочитает ровно то же, что и раньше.
export function toJsonLdScript(data: Record<string, unknown>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

// ─────────────────────────────────────────────────────────────────────────
// Разметка карты для поиска (2026-12-21, «магазин в поиске», порядок
// владельца 12.12).
//
// Что это даёт. Google читает с /marketplace/<slug> не только текст, но и
// этот JSON: «это товар, вот цена, вот наличие, вот рейтинг». Из него он
// строит богатый сниппет — звёзды и цена прямо в выдаче, — и карта может
// попасть во вкладку «Товары». Без разметки страница карты для поиска
// просто «какая-то страница с картинками».
//
// Функция чистая (данные на входе, объект на выходе), поэтому под тестами
// (json-ld.test.ts). Вставляет её страница карты через <JsonLd>, а
// безопасность вставки — toJsonLdScript выше: название и отзывы пишут
// посторонние люди.
//
// ⚠️ Правило честности: в разметке только то, что видно на странице.
// Google за расхождение (рейтинг в JSON есть, на странице нет) снимает
// богатые сниппеты со всего сайта, а не с одной карты.
// ─────────────────────────────────────────────────────────────────────────

export type ProductJsonLdInput = {
  slug: string;
  title: string;
  summary: string;
  /** Обложка + скриншоты; относительные адреса станут абсолютными. */
  images: string[];
  priceCents: number;
  currency: string;
  /** Карта продаётся на BuiltByBit — покупка там, а не у нас. */
  buyUrl: string | null;
  /** Имя автора (profiles.username); нет — автор удалил аккаунт. */
  creatorName: string | null;
  rating: number;
  ratingCount: number;
  /** Отзывы с текстом — те же, что показаны под описанием. */
  reviews: { username: string; stars: number; body: string; createdAt: string }[];
};

/** Сколько отзывов класть в разметку. Google больше и не читает. */
export const JSON_LD_REVIEW_LIMIT = 5;

export function buildProductJsonLd(
  input: ProductJsonLdInput,
  siteUrl: string,
  sellerName: string
): Record<string, unknown> {
  const pageUrl = `${siteUrl}/marketplace/${input.slug}`;
  const absolute = (url: string) => (url.startsWith("/") ? `${siteUrl}${url}` : url);

  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.title,
    description: input.summary,
    url: pageUrl,
    image: input.images.map(absolute),
    // sku — устойчивый номер товара. slug и есть наш постоянный адрес карты.
    sku: input.slug,
    category: "Minecraft maps",
  };

  // Бренд — автор карты: «чьё это» — то, что ищут («maps by SouCampus»).
  if (input.creatorName) {
    data.brand = { "@type": "Brand", name: input.creatorName };
  }

  // Предложение (цена и наличие). Три случая:
  //  — наша карта: цена в евро (бесплатная — честный 0), продаём мы;
  //  — карта с BuiltByBit и с ценой у нас: цена та же, ссылка — туда;
  //  — карта с BuiltByBit без цены: предложения НЕТ. Цену знает только
  //    BuiltByBit, а «0» означал бы «бесплатно», то есть враньё.
  const onBuiltByBit = Boolean(input.buyUrl);
  if (!(onBuiltByBit && input.priceCents === 0)) {
    data.offers = {
      "@type": "Offer",
      url: onBuiltByBit ? input.buyUrl : pageUrl,
      price: (input.priceCents / 100).toFixed(2),
      priceCurrency: input.currency.toUpperCase(),
      // Цифровой товар не кончается: файл скачивается сколько угодно раз.
      availability: "https://schema.org/InStock",
      seller: { "@type": "Organization", name: onBuiltByBit ? "BuiltByBit" : sellerName },
    };
  }

  // Рейтинг — только если он есть. «0 из 0» Google считает ошибкой
  // разметки, а на странице в этом случае написано «Not yet rated».
  if (input.ratingCount > 0) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: Number(input.rating.toFixed(1)),
      ratingCount: input.ratingCount,
      bestRating: 5,
      worstRating: 0.5,
    };
  }

  if (input.reviews.length > 0) {
    data.review = input.reviews.slice(0, JSON_LD_REVIEW_LIMIT).map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.username },
      datePublished: r.createdAt.slice(0, 10),
      reviewBody: r.body,
      reviewRating: { "@type": "Rating", ratingValue: r.stars, bestRating: 5, worstRating: 0.5 },
    }));
  }

  return data;
}

/**
 * Хлебные крошки «Home › Marketplace › <карта>» (21.12, совет из чек-листов
 * SEO-скиллов claude-seo и web-quality-skills). Google показывает их в
 * выдаче вместо голого адреса: «soucampus.online › Marketplace › Hollow
 * Wharf» читается лучше, чем «/marketplace/hollow-wharf».
 */
export function buildBreadcrumbJsonLd(
  trail: { name: string; path: string }[],
  siteUrl: string
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((step, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: step.name,
      item: `${siteUrl}${step.path}`,
    })),
  };
}
