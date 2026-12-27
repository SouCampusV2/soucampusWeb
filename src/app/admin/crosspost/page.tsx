import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminUser } from "@/lib/admin";
import { discordPreview, fullSourceFromProduct, getCrosspostItems, sourceFromProject } from "@/lib/crosspost-source";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { INLINE_LINK, NEW_TAB } from "@/components/Button";
import { CrosspostKit } from "@/components/CrosspostKit";
import { ZoomImage } from "@/components/ZoomImage";

// Одна постройка — все площадки (2026-12-27, просьба владельца).
//
// Без параметров — выбор карты или работы; ?product=<slug> и ?from=<slug>
// (имена те же, что у /admin/discord) — рабочее место: сайт, Discord и
// тексты для остальных площадок. Тексты собирает lib/crosspost.ts.
//
// ⚠️ Карты — только СВОИ, и в списке, и при открытии по адресу
// (getCrosspostItems).
export const dynamic = "force-dynamic";

export default async function AdminCrosspostPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; from?: string }>;
}) {
  const { product: productSlug, from } = await searchParams;
  const admin = await getAdminUser();
  if (!admin) notFound();

  const { products, projects, allProducts } = await getCrosspostItems(admin);

  if (productSlug || from) {
    const product = products.find((p) => p.slug === productSlug);
    const project = productSlug ? undefined : projects.find((p) => p.slug === from);
    const source = product ? await fullSourceFromProduct(product, allProducts) : project ? sourceFromProject(project) : null;
    if (!source) notFound();

    const { data: posts, error } = await getSupabaseAdmin()
      .from("discord_posts")
      .select("id, status, post")
      .eq(product ? "product_slug" : "project_slug", source.slug)
      .order("updated_at", { ascending: false });
    if (error) console.warn(`discord_posts недоступна: ${error.message}`);
    // Опубликованный важнее свежего черновика: вопрос здесь — «ушло или нет».
    const post = posts?.find((p) => p.status === "published") ?? posts?.[0];
    const newPost = product ? `product=${encodeURIComponent(source.slug)}` : `from=${encodeURIComponent(source.slug)}`;

    const editHref = `/admin/${product ? "products" : "portfolio"}/${encodeURIComponent(source.slug)}/edit`;

    return (
      <Shell>
        <Link
          href="/admin/crosspost"
          className="mt-6 inline-block text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-50"
        >
          ← All builds
        </Link>
        <h2 className="mt-6 text-xl font-bold text-zinc-950 dark:text-zinc-50">{source.title}</h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          The text comes from{" "}
          <Link href={product ? `/marketplace/${source.slug}` : `/portfolio/${source.slug}`} {...NEW_TAB} className={INLINE_LINK}>
            the page on our site
          </Link>
          .
        </p>
        <CrosspostKit
          key={`${source.kind}-${source.slug}`}
          source={source}
          aiReady={Boolean(process.env.MISTRAL_API_KEY)}
          editHref={editHref}
          discord={{
            ...discordPreview(product ? { product } : { project: project! }, post?.post),
            href: `/admin/discord?tab=showcase&${post ? `post=${post.id}` : newPost}`,
            status: post?.status === "published" ? "Posted" : post ? "Draft" : "Not posted",
          }}
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <Picker title="Maps" empty="No live maps of yours yet." items={products.map((p) => ({
        slug: p.slug,
        title: p.title,
        image: p.image,
        href: `/admin/crosspost?product=${encodeURIComponent(p.slug)}`,
        note: p.priceCents === 0 ? "Free" : p.price,
      }))} />
      <Picker title="Portfolio works" empty="No published works yet." items={projects.map((p) => ({
        slug: p.slug,
        title: p.title,
        image: p.image,
        href: `/admin/crosspost?from=${encodeURIComponent(p.slug)}`,
      }))} />
    </Shell>
  );
}

function Picker({
  title,
  empty,
  items,
}: {
  title: string;
  empty: string;
  items: { slug: string; title: string; image: string; href: string; note?: string }[];
}) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-bold text-zinc-950 dark:text-zinc-50">{title}</h2>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">{empty}</p>
      ) : (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li
              key={item.slug}
              className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-zinc-950/[0.04] dark:hover:bg-zinc-50/[0.05]"
            >
              <ZoomImage images={[item.image]} title={item.title} className="h-10 w-14 rounded-lg" />
              <Link href={item.href} className="flex min-w-0 flex-1 items-center gap-3 self-stretch">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-zinc-950 dark:text-zinc-50">
                  {item.title}
                </span>
                {item.note && (
                  <span className="shrink-0 text-xs text-zinc-500 dark:text-zinc-400">{item.note}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-extrabold tracking-tight text-zinc-950 dark:text-zinc-50">Post everywhere</h1>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
        See how one build looks on every platform. Discord is posted from here. The other forms are filled
        by the Chrome extension, and you publish them yourself.
      </p>
      {children}
    </div>
  );
}
