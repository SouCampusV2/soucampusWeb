import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => ({}) }));

import { askDiscordMembership, canGetFreeMaps, discordIdentityOf } from "./discord-access";
import type { UserIdentity } from "@supabase/supabase-js";

const reply = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("askDiscordMembership", () => {
  it("на сервере — 200 от /member", async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(200, { id: "123456789" })).mockResolvedValueOnce(reply(200));
    expect(await askDiscordMembership("t", f)).toEqual({ discordId: "123456789", inGuild: true });
  });

  it("не на сервере — только честный 404", async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(200, { id: "123456789" })).mockResolvedValueOnce(reply(404));
    expect(await askDiscordMembership("t", f)).toEqual({ discordId: "123456789", inGuild: false });
  });

  it("сбой Discord — «не знаем», а не «нет»", async () => {
    const f = vi.fn().mockResolvedValueOnce(reply(200, { id: "123456789" })).mockResolvedValueOnce(reply(429));
    expect(await askDiscordMembership("t", f)).toBeNull();
    const g = vi.fn().mockResolvedValueOnce(reply(401));
    expect(await askDiscordMembership("t", g)).toBeNull();
  });
});

describe("discordIdentityOf", () => {
  const identity = (provider: string, data: Record<string, unknown>) =>
    ({ provider, identity_data: data, id: "x" }) as unknown as UserIdentity;

  it("находит Discord среди личностей и берёт его ID", () => {
    const found = discordIdentityOf([
      identity("email", { sub: "u" }),
      identity("discord", { provider_id: "987654321", full_name: "sou", avatar_url: "https://cdn.discordapp.com/a.png" }),
    ]);
    expect(found?.discordId).toBe("987654321");
    expect(found?.username).toBe("sou");
  });

  it("без Discord — null", () => {
    expect(discordIdentityOf([identity("google", { sub: "1" })])).toBeNull();
  });
});

describe("canGetFreeMaps", () => {
  const base = { discordId: "1", username: null, avatarUrl: null, checkedAt: null };
  it("нужны И привязка, И участие", () => {
    expect(canGetFreeMaps({ ...base, linked: true, inGuild: true })).toBe(true);
    expect(canGetFreeMaps({ ...base, linked: true, inGuild: false })).toBe(false);
    expect(canGetFreeMaps({ ...base, linked: true, inGuild: null })).toBe(false);
    expect(canGetFreeMaps({ ...base, linked: false, inGuild: true })).toBe(false);
  });
});
