import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { verifyBridgeSignature } from "@/lib/discord-bridge";
import { DISCORD_GUILD_ID } from "@/lib/discord-access";
import { checkMembersBody, lastStatePerMember, type MembersBody } from "@/lib/discord-members";

// Участие в Discord-сервере от бота BoCampus (06.12).
//
// Бот сообщает, кто на сервере; сайт обновляет discord_members и отвечает,
// кто из присланных привязал Discord к аккаунту. По ответу бот выдаёт и
// снимает роль Verified. Правило «бесплатные карты — участникам»
// (canGetFreeMaps) читает ту же таблицу и здесь не меняется.
//
// Отдельно от /api/discord/bridge: мост кладёт черновики в очередь
// модерации, а участие никто не одобряет — это факт, а не заявка.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  // Сырое тело: подпись считается от байтов, а не от пересобранного JSON.
  const raw = await request.text();
  const problem = verifyBridgeSignature(
    process.env.DISCORD_BRIDGE_SECRET ?? "",
    request.headers.get("x-bocampus-timestamp"),
    request.headers.get("x-bocampus-signature"),
    raw
  );
  if (problem) {
    // Наружу — 404, как у моста: существование входа не подтверждаем.
    console.warn(`[discord-members] отказ: ${problem}`);
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // Лимит — после подписи и своим ключом (rate-limit.ts).
  const limited = await enforceRateLimit("discord-members", "bocampus-bot");
  if (limited) return limited;

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "bad json" }, { status: 400 });
  }
  const bad = checkMembersBody(body, DISCORD_GUILD_ID);
  if (bad) return NextResponse.json({ error: bad }, { status: 400 });
  const data = body as MembersBody;

  const db = getSupabaseAdmin();

  if (data.mode === "full") {
    // Одна транзакция в базе: всем из списка true, остальным false,
    // в ответ — привязанные. Массивом, а не набором строк: см. миграцию.
    const { data: linked, error } = await db.rpc("discord_members_sync_full", { p_ids: data.memberIds });
    if (error) {
      console.error("[discord-members] полная сверка не записалась:", error.message);
      return NextResponse.json({ error: "store failed" }, { status: 500 });
    }
    return NextResponse.json({ ok: true, linked: (linked as string[] | null) ?? [] });
  }

  const state = lastStatePerMember(data.members);
  const now = new Date().toISOString();
  const { error: upsertError } = await db.from("discord_members").upsert(
    [...state].map(([discordId, inGuild]) => ({
      discord_id: discordId,
      in_guild: inGuild,
      source: "bot",
      checked_at: now,
    })),
    { onConflict: "discord_id" }
  );
  if (upsertError) {
    console.error("[discord-members] событие не записалось:", upsertError.message);
    return NextResponse.json({ error: "store failed" }, { status: 500 });
  }

  // Роль выдают только тем, кто сейчас на сервере: ушедшего в ответе нет.
  const present = [...state].filter(([, inGuild]) => inGuild).map(([id]) => id);
  if (present.length === 0) return NextResponse.json({ ok: true, linked: [] });
  const { data: linked, error } = await db.rpc("discord_linked_ids", { p_ids: present });
  if (error) {
    console.error("[discord-members] поиск привязанных не удался:", error.message);
    return NextResponse.json({ error: "lookup failed" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, linked: (linked as string[] | null) ?? [] });
}
