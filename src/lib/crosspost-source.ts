import { createHash } from "node:crypto";
import sharp from "sharp";
import type { User } from "@supabase/supabase-js";
import { getAllProducts, type Product } from "@/lib/products";
import { type Project } from "@/lib/projects";
import { getAllProjectsForAdmin } from "@/lib/projects-admin";
import { sanitizeDescription } from "@/lib/sanitize";
import { convertHtml, findSize, KNOWN_BANNERS, plainToHtml, type ListingSource } from "@/lib/crosspost";
import { channelForProduct, draftFromProduct, draftFromProject, normalizeShowcasePost, SHOWCASE_CHANNELS, type ShowcasePost } from "@/lib/discord-showcase";
import { DELIVERY_FIELDS, deliverablePath, type DeliveryRow } from "@/lib/downloads";
import { PRODUCT_FILES_BUCKET } from "@/lib/orders-shape";
import { readSchemSize } from "@/lib/schem-size";
import { SITE_URL } from "@/lib/site";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Откуда /admin/crosspost берёт карту или работу. Одно место на страницу и
// на /api/admin/crosspost: ИИ получает факты из базы, а не из браузера.

/**
 * ⚠️ Карты — только СВОИ. На витрине лежат и карты других креаторов:
 * выкладывать их от имени студии нельзя.
 */
export async function getCrosspostItems(
  admin: Pick<User, "id">
): Promise<{ products: Product[]; projects: Project[]; allProducts: Product[] }> {
  const [allProducts, projects] = await Promise.all([getAllProducts(), getAllProjectsForAdmin()]);
  return {
    allProducts,
    products: allProducts.filter((p) => p.creatorId === admin.id),
    projects: projects.filter((p) => p.isPublished),
  };
}

/** Пары без пустых значений — пустая строка характеристик хуже её отсутствия. */
function facts(pairs: [string, string | null | undefined][]): ListingSource["facts"] {
  return pairs.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

/** Размер, который автор назвал в тексте: «150 × 150». */
function sizeInText(p: Product): string | undefined {
  return findSize(convertHtml(sanitizeDescription(p.description), "text", true));
}

export function sourceFromProduct(p: Product): ListingSource {
  const size = sizeInText(p);
  return {
    kind: "map",
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    descriptionHtml: sanitizeDescription(p.description),
    images: p.images,
    priceCents: p.priceCents,
    price: p.price,
    specs: p.specs,
    size,
    facts: facts([
      ["Type", p.specs.mapTypes.join(", ")],
      ["Good for", p.specs.gameModes.join(", ")],
      ["Theme", p.specs.themes.join(", ")],
      ["Size", size ? `${size} blocks` : p.specs.mapSize],
      ["Minecraft versions", p.specs.mcVersions.join(", ")],
      ["Files", p.specs.fileFormats.join(", ")],
    ]),
  };
}

export function sourceFromProject(p: Project): ListingSource {
  return {
    kind: "work",
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    descriptionHtml: plainToHtml(p.description),
    images: [p.image, ...(p.gallery ?? [])],
    priceCents: null,
    facts: facts([
      ["Size", p.size],
      ["Built in", p.deadline],
    ]),
  };
}

/** Дальше этого размера файл ради трёх чисел не качаем. */
const MAX_SCHEM_FILE = 25 * 1024 * 1024;
const MAX_TEXT_IMAGES = 12;

/** Размер из файла карты. Того же, что получит покупатель. */
async function fileSizeOf(p: Product): Promise<ListingSource["fileSize"]> {
  if (p.specs.fileSizeBytes === null || p.specs.fileSizeBytes > MAX_SCHEM_FILE) return undefined;
  const db = getSupabaseAdmin();
  const { data } = await db.from("products").select(DELIVERY_FIELDS).eq("slug", p.slug).maybeSingle();
  const path = deliverablePath(data as DeliveryRow | null);
  if (!path) return undefined;
  const { data: file } = await db.storage.from(PRODUCT_FILES_BUCKET).download(path);
  return file ? ((await readSchemSize(new Uint8Array(await file.arrayBuffer()))) ?? undefined) : undefined;
}

/** Картинки внутри описания и что с ними делать. */
async function textImagesOf(html: string): Promise<ListingSource["textImages"]> {
  // sanitizeDescription пропускает только картинки из нашего хранилища.
  const urls = [...new Set([...html.matchAll(/<img[^>]*\ssrc="(https:[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, "&")))];
  return Promise.all(
    urls.slice(0, MAX_TEXT_IMAGES).map(async (url) => {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) throw new Error(`picture answered ${res.status}`);
        const bytes = Buffer.from(await res.arrayBuffer());
        const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 16);
        const { width = 0, height = 1 } = await sharp(bytes).metadata();
        // Плашка «размер · версия · тип · формат» у каждой карты своя, но
        // всегда узкая полоса: обычных картинок шире 9:1 не бывает.
        const role = KNOWN_BANNERS[hash] ?? (width / height > 9 ? "covered" : "picture");
        return { url, hash, role };
      } catch (err) {
        console.warn("Картинку описания не прочитать:", url, err);
        return { url, hash: url, role: "skip" as const };
      }
    })
  );
}

/** Карта со всем, что нужно странице: картинки описания, размер из файла. */
export async function fullSourceFromProduct(p: Product, all: Product[]): Promise<ListingSource> {
  const source = sourceFromProduct(p);
  const [textImages, fileSize] = await Promise.all([
    textImagesOf(source.descriptionHtml),
    fileSizeOf(p).catch((err) => {
      console.warn("Размер из файла не прочитать:", err);
      return undefined;
    }),
  ]);
  return { ...source, textImages, fileSize, otherTitles: all.filter((o) => o.slug !== p.slug).map((o) => o.title) };
}

export function projectForPost(project: Project) {
  return {
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    image: project.image,
    gallery: project.gallery,
    sizeLabel: project.size,
    deadlineLabel: project.deadline,
    listingUrl: project.listingUrl,
    listingIsFree: project.listingIsFree,
  };
}

export function productForPost(product: Product) {
  return {
    slug: product.slug,
    title: product.title,
    summary: product.summary,
    images: product.images,
    price: product.price,
    priceCents: product.priceCents,
    // Точный размер из текста лучше слова «Large».
    mapSize: sizeInText(product) ?? product.specs.mapSize,
    mcVersions: product.specs.mcVersions,
  };
}

/** Пост Discord: сохранённый, если есть, иначе черновик, каким его откроет редактор. */
export function discordPreview(
  item: { product: Product } | { project: Project },
  saved: unknown
): { post: ShowcasePost; color: number } {
  const channel = "product" in item ? channelForProduct(item.product) : "portfolio";
  const draft =
    "product" in item
      ? draftFromProduct(productForPost(item.product), SITE_URL)
      : draftFromProject(projectForPost(item.project), SITE_URL);
  return { post: normalizeShowcasePost(saved) ?? draft, color: SHOWCASE_CHANNELS[channel].color };
}
