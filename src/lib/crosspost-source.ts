import type { User } from "@supabase/supabase-js";
import { getAllProducts, type Product } from "@/lib/products";
import { type Project } from "@/lib/projects";
import { getAllProjectsForAdmin } from "@/lib/projects-admin";
import { sanitizeDescription } from "@/lib/sanitize";
import { plainToHtml, type ListingSource } from "@/lib/crosspost";

// Откуда /admin/crosspost берёт карту или работу. Одно место на страницу и
// на /api/admin/crosspost: ИИ получает факты из базы, а не из браузера.

/**
 * ⚠️ Карты — только СВОИ. На витрине лежат и карты других креаторов:
 * выкладывать их от имени студии нельзя.
 */
export async function getCrosspostItems(
  admin: Pick<User, "id">
): Promise<{ products: Product[]; projects: Project[] }> {
  const [products, projects] = await Promise.all([getAllProducts(), getAllProjectsForAdmin()]);
  return {
    products: products.filter((p) => p.creatorId === admin.id),
    projects: projects.filter((p) => p.isPublished),
  };
}

/** Пары без пустых значений — пустая строка характеристик хуже её отсутствия. */
function facts(pairs: [string, string | null | undefined][]): ListingSource["facts"] {
  return pairs.flatMap(([label, value]) => (value ? [{ label, value }] : []));
}

export function sourceFromProduct(p: Product): ListingSource {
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
    facts: facts([
      ["Type", p.specs.mapTypes.join(", ")],
      ["Good for", p.specs.gameModes.join(", ")],
      ["Theme", p.specs.themes.join(", ")],
      ["Size", p.specs.mapSize],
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
