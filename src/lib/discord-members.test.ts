import { describe, expect, it } from "vitest";
import { signBridgeBody, verifyBridgeSignature } from "@/lib/discord-bridge";
import { checkMembersBody, FULL_MAX_MEMBERS, lastStatePerMember } from "@/lib/discord-members";

const GUILD = "1196455838987063347";
const A = "123456789012345678";
const B = "876543210987654321";

// Подпись — та же схема, что у моста. Вектор от тела в формате
// /api/discord/members посчитан 06.12 функцией signBody самого бота
// (src/modules/site/SiteBridge.js) и совпал с нашей. Передан сессии бота,
// чтобы держать его и в tests/siteBridge.test.js — разойдутся, красный тест.
const VECTOR = {
  secret: "test-secret",
  timestamp: "1767225600",
  body: `{"guildId":"${GUILD}","mode":"full","memberIds":["${A}"]}`,
};

describe("подпись входа участников", () => {
  it("та же схема, что у моста: верная проходит, чужое тело — нет", () => {
    const sig = signBridgeBody(VECTOR.secret, VECTOR.timestamp, VECTOR.body);
    expect(sig).toBe("a6309eadc36383b9082360915f1b7fa2d81cd5f184b908a3f4da444610f9b4be");
    expect(verifyBridgeSignature(VECTOR.secret, VECTOR.timestamp, sig, VECTOR.body, 1767225600)).toBeNull();
    expect(verifyBridgeSignature(VECTOR.secret, VECTOR.timestamp, sig, VECTOR.body.replace(A, B), 1767225600)).toBe(
      "bad signature"
    );
    expect(verifyBridgeSignature("", VECTOR.timestamp, sig, VECTOR.body, 1767225600)).toBe("secret not configured");
  });
});

describe("тело: event", () => {
  const ok = { guildId: GUILD, mode: "event", members: [{ discordId: A, inGuild: false }] };

  it("принимает вход и выход", () => {
    expect(checkMembersBody(ok, GUILD)).toBeNull();
    expect(checkMembersBody({ ...ok, members: [{ discordId: A, inGuild: true }, { discordId: B, inGuild: false }] }, GUILD)).toBeNull();
  });

  it("1..100 записей", () => {
    expect(checkMembersBody({ ...ok, members: [] }, GUILD)).toMatch(/1\.\.100/);
    const many = Array.from({ length: 101 }, () => ({ discordId: A, inGuild: true }));
    expect(checkMembersBody({ ...ok, members: many }, GUILD)).toMatch(/1\.\.100/);
  });

  it("плохие ID и поля", () => {
    expect(checkMembersBody({ ...ok, members: [{ discordId: "123", inGuild: true }] }, GUILD)).toBe("bad discordId");
    expect(checkMembersBody({ ...ok, members: [{ discordId: 123456789012345678, inGuild: true }] }, GUILD)).toBe("bad discordId");
    expect(checkMembersBody({ ...ok, members: [{ discordId: `${A}' or 1=1`, inGuild: true }] }, GUILD)).toBe("bad discordId");
    expect(checkMembersBody({ ...ok, members: [{ discordId: A, inGuild: "yes" }] }, GUILD)).toBe("bad inGuild");
    expect(checkMembersBody({ ...ok, members: [{ discordId: A, inGuild: true, role: "admin" }] }, GUILD)).toBe("bad member");
    expect(checkMembersBody({ ...ok, extra: 1 }, GUILD)).toBe("unknown field");
  });

  it("повтор ID в одном событии — побеждает последнее", () => {
    const state = lastStatePerMember([
      { discordId: A, inGuild: true },
      { discordId: A, inGuild: false },
    ]);
    expect([...state]).toEqual([[A, false]]);
  });
});

describe("тело: full", () => {
  const ok = { guildId: GUILD, mode: "full", memberIds: [A, B] };

  it("принимает полный список", () => {
    expect(checkMembersBody(ok, GUILD)).toBeNull();
  });

  it("пустой список не принимает: он снял бы доступ у всех", () => {
    expect(checkMembersBody({ ...ok, memberIds: [] }, GUILD)).toMatch(/memberIds must have/);
  });

  it("потолок размера", () => {
    const tooMany = Array.from({ length: FULL_MAX_MEMBERS + 1 }, () => A);
    expect(checkMembersBody({ ...ok, memberIds: tooMany }, GUILD)).toMatch(/memberIds must have/);
  });

  it("плохие ID и поля", () => {
    expect(checkMembersBody({ ...ok, memberIds: [A, "12345"] }, GUILD)).toBe("bad memberIds");
    expect(checkMembersBody({ ...ok, memberIds: [A, null] }, GUILD)).toBe("bad memberIds");
    expect(checkMembersBody({ ...ok, members: [] }, GUILD)).toBe("unknown field");
  });
});

describe("тело: общее", () => {
  it("чужой сервер, неизвестный режим, не объект", () => {
    expect(checkMembersBody({ guildId: "999999999999999999", mode: "full", memberIds: [A] }, GUILD)).toBe("unknown guildId");
    expect(checkMembersBody({ guildId: GUILD, mode: "wipe", memberIds: [A] }, GUILD)).toBe("bad mode");
    expect(checkMembersBody([A], GUILD)).toBe("body must be an object");
    expect(checkMembersBody(null, GUILD)).toBe("body must be an object");
  });
});
