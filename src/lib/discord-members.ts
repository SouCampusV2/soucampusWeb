// Участие в Discord-сервере от бота BoCampus (06.12).
//
// Бот шлёт POST /api/discord/members — подпись та же, что у моста
// (verifyBridgeSignature в discord-bridge.ts). Контракт держит бот:
// ../botds/docs/DISCORD-LINK.md, «Задача 1». Менять поля только вместе с
// ним.
//
//   event — 1..100 записей { discordId, inGuild }: вход/выход участника;
//   full  — ПОЛНЫЙ список ID участников сервера: кого в нём нет, тот ушёл.
//
// Здесь только проверка тела, без базы — чтобы её можно было тестировать.
// Запись — SQL-функции миграции 20261206120000.

/** Discord ID (snowflake) в контракте с ботом: строка из 17–20 цифр. */
const DISCORD_ID = /^[0-9]{17,20}$/;

export const EVENT_MAX_MEMBERS = 100;
/** Контракт говорит «до ~50 000»; потолок вдвое выше — запас на рост, не приглашение. */
export const FULL_MAX_MEMBERS = 100_000;

export type MembersEvent = {
  guildId: string;
  mode: "event";
  members: { discordId: string; inGuild: boolean }[];
};

export type MembersFull = {
  guildId: string;
  mode: "full";
  memberIds: string[];
};

export type MembersBody = MembersEvent | MembersFull;

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Ключи объекта — ровно из списка. Неизвестное поле — ошибка, а не тишина. */
const onlyKeys = (o: Record<string, unknown>, allowed: string[]) =>
  Object.keys(o).every((k) => allowed.includes(k));

/**
 * null — тело годится; строка — что не так (уходит боту в 400).
 * Проверяем всё, хоть отправитель и подписан: секрет может утечь, а
 * ошибка в боте не должна снять доступ у людей.
 */
export function checkMembersBody(body: unknown, expectedGuildId: string): string | null {
  if (!isPlainObject(body)) return "body must be an object";
  if (body.guildId !== expectedGuildId) return "unknown guildId";

  if (body.mode === "event") {
    if (!onlyKeys(body, ["guildId", "mode", "members"])) return "unknown field";
    const { members } = body;
    if (!Array.isArray(members) || members.length < 1 || members.length > EVENT_MAX_MEMBERS) {
      return `members must have 1..${EVENT_MAX_MEMBERS} entries`;
    }
    for (const m of members) {
      if (!isPlainObject(m) || !onlyKeys(m, ["discordId", "inGuild"])) return "bad member";
      if (typeof m.discordId !== "string" || !DISCORD_ID.test(m.discordId)) return "bad discordId";
      if (typeof m.inGuild !== "boolean") return "bad inGuild";
    }
    return null;
  }

  if (body.mode === "full") {
    if (!onlyKeys(body, ["guildId", "mode", "memberIds"])) return "unknown field";
    const { memberIds } = body;
    // Пустой полный список = «на сервере никого» = доступ снят у всех.
    // На настоящем сервере в списке как минимум сам бот.
    if (!Array.isArray(memberIds) || memberIds.length < 1 || memberIds.length > FULL_MAX_MEMBERS) {
      return `memberIds must have 1..${FULL_MAX_MEMBERS} entries`;
    }
    if (!memberIds.every((id) => typeof id === "string" && DISCORD_ID.test(id))) return "bad memberIds";
    return null;
  }

  return "bad mode";
}

/**
 * Событие с повторами одного ID (вошёл и сразу вышел) — побеждает
 * последнее: так их и видел бот. Upsert с двумя одинаковыми ключами в
 * одном запросе Postgres отвергает, поэтому схлопываем до записи.
 */
export function lastStatePerMember(members: MembersEvent["members"]): Map<string, boolean> {
  const state = new Map<string, boolean>();
  for (const m of members) state.set(m.discordId, m.inGuild);
  return state;
}
