import { NextResponse } from "next/server";
import { getAdminUser } from "@/lib/admin";
import { enforceRateLimit } from "@/lib/rate-limit";
import { PLATFORM_KEYS, type PlatformKey } from "@/lib/crosspost";
import { aiAllowed, writeListing } from "@/lib/crosspost-ai";
import { getCrosspostItems, sourceFromProduct, sourceFromProject } from "@/lib/crosspost-source";

// «Write with AI»: текст карты для одной площадки. Ничего не сохраняет и не
// публикует — ответ ложится в поля формы, дальше его читает владелец.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_NOTES = 2000;

export async function POST(request: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: "not found" }, { status: 404 });

  const limited = await enforceRateLimit("admin-action", admin.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const platform = PLATFORM_KEYS.find((key) => key === body?.platform) as PlatformKey | undefined;
  if (!body || !platform || typeof body.slug !== "string") {
    return NextResponse.json({ error: "bad body" }, { status: 400 });
  }
  if (!aiAllowed(platform)) {
    return NextResponse.json({ error: "This platform bans AI." }, { status: 400 });
  }
  const apiKey = process.env.MISTRAL_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "MISTRAL_API_KEY is not set." }, { status: 500 });

  const { products, projects } = await getCrosspostItems(admin);
  const product = body.kind === "map" ? products.find((p) => p.slug === body.slug) : undefined;
  const project = body.kind === "work" ? projects.find((p) => p.slug === body.slug) : undefined;
  const source = product ? sourceFromProduct(product) : project ? sourceFromProject(project) : null;
  if (!source) return NextResponse.json({ error: "Build not found." }, { status: 404 });

  const notes = typeof body.notes === "string" ? body.notes.trim().slice(0, MAX_NOTES) : "";
  const result = await writeListing(apiKey, platform, source, notes);
  return NextResponse.json(result, { status: "error" in result ? 502 : 200 });
}
