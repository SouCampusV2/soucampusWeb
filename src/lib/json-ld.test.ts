import { describe, it, expect } from "vitest";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  JSON_LD_REVIEW_LIMIT,
  toJsonLdScript,
  type ProductJsonLdInput,
} from "./json-ld";

describe("toJsonLdScript", () => {
  it("не даёт значению закрыть тег <script>", () => {
    const out = toJsonLdScript({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script");
    expect(out).not.toContain("<");
  });

  it("не меняет смысл: разбирается обратно в те же данные", () => {
    const data = { name: "a < b </script>", nested: { list: ["<x>", 1, true] } };
    expect(JSON.parse(toJsonLdScript(data))).toEqual(data);
  });

  it("обычные данные выдаёт как JSON.stringify", () => {
    const data = { "@type": "Person", name: "SouCampus" };
    expect(toJsonLdScript(data)).toBe(JSON.stringify(data));
  });
});

const SITE = "https://example.test";

function input(over: Partial<ProductJsonLdInput> = {}): ProductJsonLdInput {
  return {
    slug: "hollow-wharf",
    title: "Hollow Wharf",
    summary: "A harbour town.",
    images: ["https://cdn.test/a.webp", "/local.webp"],
    priceCents: 1500,
    currency: "eur",
    buyUrl: null,
    creatorName: "SouCampus",
    rating: 4.25,
    ratingCount: 3,
    reviews: [],
    ...over,
  };
}

describe("buildProductJsonLd", () => {
  it("своя платная карта: цена, валюта, наличие, продавец — мы", () => {
    const d = buildProductJsonLd(input(), SITE, "SouCampus builds");
    expect(d["@type"]).toBe("Product");
    expect(d.url).toBe(`${SITE}/marketplace/hollow-wharf`);
    expect(d.offers).toMatchObject({
      price: "15.00",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE}/marketplace/hollow-wharf`,
      seller: { name: "SouCampus builds" },
    });
  });

  it("относительная картинка становится абсолютной", () => {
    const d = buildProductJsonLd(input(), SITE, "S");
    expect(d.image).toEqual(["https://cdn.test/a.webp", `${SITE}/local.webp`]);
  });

  it("бесплатная карта — честный ноль, а не отсутствие цены", () => {
    const d = buildProductJsonLd(input({ priceCents: 0 }), SITE, "S");
    expect(d.offers).toMatchObject({ price: "0.00" });
  });

  it("карта с BuiltByBit без цены — предложения нет вовсе", () => {
    const d = buildProductJsonLd(input({ priceCents: 0, buyUrl: "https://builtbybit.com/x" }), SITE, "S");
    expect(d.offers).toBeUndefined();
  });

  it("карта с BuiltByBit с ценой — ссылка и продавец BuiltByBit", () => {
    const d = buildProductJsonLd(input({ buyUrl: "https://builtbybit.com/x" }), SITE, "S");
    expect(d.offers).toMatchObject({ url: "https://builtbybit.com/x", seller: { name: "BuiltByBit" } });
  });

  it("без оценок нет aggregateRating", () => {
    const d = buildProductJsonLd(input({ rating: 0, ratingCount: 0 }), SITE, "S");
    expect(d.aggregateRating).toBeUndefined();
  });

  it("рейтинг округляется до десятых, как на странице", () => {
    const d = buildProductJsonLd(input(), SITE, "S");
    expect(d.aggregateRating).toMatchObject({ ratingValue: 4.3, ratingCount: 3, bestRating: 5 });
  });

  it("без автора нет brand", () => {
    expect(buildProductJsonLd(input({ creatorName: null }), SITE, "S").brand).toBeUndefined();
  });

  it("отзывов в разметке не больше лимита, дата — только день", () => {
    const reviews = Array.from({ length: 8 }, (_, i) => ({
      username: `u${i}`,
      stars: 4.5,
      body: "Great map, worked on my server.",
      createdAt: "2026-12-01T10:00:00Z",
    }));
    const d = buildProductJsonLd(input({ reviews }), SITE, "S");
    const list = d.review as { datePublished: string }[];
    expect(list).toHaveLength(JSON_LD_REVIEW_LIMIT);
    expect(list[0].datePublished).toBe("2026-12-01");
  });

  it("чужой текст в названии не закрывает <script> после toJsonLdScript", () => {
    const d = buildProductJsonLd(input({ title: "</script><b>x" }), SITE, "S");
    expect(toJsonLdScript(d)).not.toContain("<");
  });
});

describe("buildBreadcrumbJsonLd", () => {
  it("нумерует шаги с единицы и делает адреса абсолютными", () => {
    const d = buildBreadcrumbJsonLd(
      [
        { name: "Home", path: "/" },
        { name: "Marketplace", path: "/marketplace" },
      ],
      SITE
    );
    expect(d.itemListElement).toEqual([
      { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: "Marketplace", item: `${SITE}/marketplace` },
    ]);
  });
});
