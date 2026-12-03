import type { UserIdentity } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// ============================================================
// Бесплатные карты — только участникам Discord-сервера (04.12).
//
// Правило владельца: бесплатную карту получает и скачивает только тот,
// у кого аккаунт сайта связан с Discord И кто состоит на сервере. Для
// всех одинаково — и для получивших карту раньше. Платные карты правило
// не трогает. Разбор — docs/IDEAS.md → «Бесплатные карты — только
// участникам Discord».
//
// Две половины ответа живут в разных местах:
//   связан ли Discord   — auth.identities (Supabase Auth, linkIdentity);
//   на сервере ли он    — public.discord_members (миграция 20261204120000).
//
// ⚠️ Решает СЕРВЕР: /api/checkout (получение) и /api/download
// (скачивание). Окно и кнопка в настройках только объясняют.
// ============================================================

/** Наш сервер. Не секрет — ID виден любому участнику с режимом разработчика. */
export const DISCORD_GUILD_ID = process.env.DISCORD_GUILD_ID || "1196455838987063347";

/**
 * Что просим у Discord при привязке. identify и email Supabase берёт
 * сам; guilds.members.read — чтобы один раз спросить «состоит ли он на
 * НАШЕМ сервере», не видя остальных его серверов.
 */
export const DISCORD_SCOPES = "identify email guilds.members.read";

export type DiscordAccess = {
  linked: boolean;
  discordId: string | null;
  username: string | null;
  avatarUrl: string | null;
  /** null — ещё ни разу не проверяли. */
  inGuild: boolean | null;
  checkedAt: string | null;
};

const NOT_LINKED: DiscordAccess = {
  linked: false,
  discordId: null,
  username: null,
  avatarUrl: null,
  inGuild: null,
  checkedAt: null,
};

/** Discord-личность среди личностей аккаунта; null — не привязан. */
export function discordIdentityOf(identities: UserIdentity[] | null | undefined) {
  const identity = identities?.find((i) => i.provider === "discord");
  if (!identity) return null;
  const data = (identity.identity_data ?? {}) as Record<string, unknown>;
  const id = String(data.provider_id ?? data.sub ?? identity.id ?? "");
  if (!/^[0-9]{5,25}$/.test(id)) return null;
  const name =
    (typeof data.custom_claims === "object" &&
      data.custom_claims !== null &&
      typeof (data.custom_claims as Record<string, unknown>).global_name === "string" &&
      ((data.custom_claims as Record<string, unknown>).global_name as string)) ||
    (typeof data.full_name === "string" && data.full_name) ||
    (typeof data.name === "string" && data.name) ||
    null;
  const avatar = typeof data.avatar_url === "string" ? data.avatar_url : null;
  return { identity, discordId: id, username: name, avatarUrl: avatar };
}

/**
 * Связан ли аккаунт с Discord и на сервере ли этот Discord.
 *
 * Личности читаем служебным ключом из Auth, а не из JWT: в токене их
 * нет, а отвязка в настройках меняет их сразу.
 */
export async function getDiscordAccess(userId: string): Promise<DiscordAccess> {
  const db = getSupabaseAdmin();
  const { data, error } = await db.auth.admin.getUserById(userId);
  if (error) throw new Error(`Не удалось прочитать личности аккаунта: ${error.message}`);
  const found = discordIdentityOf(data.user?.identities);
  if (!found) return NOT_LINKED;

  const { data: row, error: rowError } = await db
    .from("discord_members")
    .select("in_guild, checked_at")
    .eq("discord_id", found.discordId)
    .maybeSingle();
  if (rowError) throw new Error(`Не удалось прочитать участие в Discord: ${rowError.message}`);

  return {
    linked: true,
    discordId: found.discordId,
    username: found.username,
    avatarUrl: found.avatarUrl,
    inGuild: row ? row.in_guild === true : null,
    checkedAt: row?.checked_at ?? null,
  };
}

/** Можно ли этому аккаунту получать и скачивать бесплатные карты. */
export function canGetFreeMaps(access: DiscordAccess): boolean {
  return access.linked && access.inGuild === true;
}

/**
 * Спросить Discord ключом самого человека: кто он и есть ли на сервере.
 *
 * Ключ живёт минуты и приходит только в обмене кода на сессию
 * (/auth/callback) — поэтому вызывается оттуда и нигде больше.
 * null — Discord не ответил внятно; тогда ничего не записываем, чтобы
 * сбой не превратился в «вас нет на сервере».
 */
export async function askDiscordMembership(
  accessToken: string,
  fetchFn: typeof fetch = fetch
): Promise<{ discordId: string; inGuild: boolean } | null> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  try {
    const me = await fetchFn("https://discord.com/api/v10/users/@me", { headers, cache: "no-store" });
    if (!me.ok) return null;
    const { id } = (await me.json()) as { id?: string };
    if (!id || !/^[0-9]{5,25}$/.test(id)) return null;

    const member = await fetchFn(
      `https://discord.com/api/v10/users/@me/guilds/${DISCORD_GUILD_ID}/member`,
      { headers, cache: "no-store" }
    );
    // 404 — честное «не состоит». Всё прочее (401 без нужного scope, 429,
    // 5xx) — «не знаем», а не «нет».
    if (member.status === 404) return { discordId: id, inGuild: false };
    if (!member.ok) return null;
    return { discordId: id, inGuild: true };
  } catch {
    return null;
  }
}

/** Записать ответ. Служебный ключ — таблица закрыта для браузера. */
export async function recordMembership(
  discordId: string,
  inGuild: boolean,
  source: "oauth" | "bot"
): Promise<void> {
  const { error } = await getSupabaseAdmin()
    .from("discord_members")
    .upsert(
      { discord_id: discordId, in_guild: inGuild, source, checked_at: new Date().toISOString() },
      { onConflict: "discord_id" }
    );
  if (error) throw new Error(`Не удалось записать участие в Discord: ${error.message}`);
}
