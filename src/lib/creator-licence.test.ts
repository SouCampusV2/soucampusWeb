import { beforeEach, describe, expect, it, vi } from "vitest";

const from = vi.fn();
vi.mock("@/lib/supabase-admin", () => ({ getSupabaseAdmin: () => ({ from }) }));
vi.mock("@/lib/supabase-server", () => ({
  createSupabaseServer: () => ({
    auth: { getUser: () => ({ data: { user: { id: "author" } } }) },
  }),
}));
vi.mock("@/lib/admin", () => ({ getAdminUser: () => ({ id: "admin" }) }));
vi.mock("@/lib/rate-limit", () => ({ enforceRateLimit: () => null }));
vi.mock("@/lib/flags", () => ({ CREATOR_SIGNUPS_OPEN: true }));
vi.mock("@/lib/notifications", () => ({ notify: vi.fn() }));

import { POST as apply } from "@/app/api/creator/application/route";
import { POST as decide } from "@/app/api/admin/applications/route";
import { CREATOR_LICENCE_VERSION } from "./legal";

const post = (body: unknown) =>
  new Request("http://localhost", { method: "POST", body: JSON.stringify(body) });

function query(data: unknown) {
  return {
    select: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    maybeSingle: () => ({ data }),
  };
}

beforeEach(() => {
  from.mockReset();
});

describe("POST /api/creator/application", () => {
  const form = { about: "Castles", adult: true, licence: true };

  it.each([undefined, "old"])("версия %s — перечитать лицензию, без записи", async (licenceVersion) => {
    const res = await apply(post({ ...form, licenceVersion }));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toMatch(/reload.*read/i);
    expect(from).not.toHaveBeenCalled();
  });

  it("с актуальной версией сервер сам ставит дату согласия", async () => {
    const insert = vi.fn().mockResolvedValue({});
    from.mockReturnValueOnce(query(null)).mockReturnValueOnce({ insert });
    const res = await apply(post({ ...form, licenceVersion: CREATOR_LICENCE_VERSION }));
    expect(res.status).toBe(200);
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      licence_version: CREATOR_LICENCE_VERSION,
      licence_accepted_at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    }));
  });
});

describe("POST /api/admin/applications", () => {
  const approve = { applicationId: "a", action: "approve" };
  const row = { id: "a", user_id: "author" };

  it("без согласия одобрение отсечено в update, права не выдаются", async () => {
    const update = query(null);
    const check = query({ licence_accepted_at: null });
    from.mockReturnValueOnce(update).mockReturnValueOnce(check);
    const res = await decide(post(approve));
    expect(update.eq).toHaveBeenCalledWith("status", "pending");
    expect(update.not).toHaveBeenCalledWith("licence_accepted_at", "is", null);
    expect(check.eq).toHaveBeenCalledWith("status", "pending");
    expect(res.status).toBe(409);
    expect((await res.json()).message).toMatch(/reject.*reapply/i);
    expect(from).not.toHaveBeenCalledWith("profiles");
  });

  it("уже принятое решение — отдельная ошибка", async () => {
    from.mockReturnValueOnce(query(null)).mockReturnValueOnce(query(null));
    const res = await decide(post(approve));
    expect(res.status).toBe(409);
    expect((await res.json()).error).toBe("already handled");
  });

  it("отказ не требует согласия", async () => {
    const update = query(row);
    from.mockReturnValueOnce(update);
    const res = await decide(post({ ...approve, action: "reject", reason: "Please reapply." }));
    expect(res.status).toBe(200);
    expect(update.not).not.toHaveBeenCalled();
  });

  it("после успешного одобрения выдаёт права", async () => {
    const profile = query(null);
    from.mockReturnValueOnce(query(row)).mockReturnValueOnce(profile).mockReturnValueOnce(query(null));
    expect((await decide(post(approve))).status).toBe(200);
    expect(profile.update).toHaveBeenCalledWith({ is_creator: true });
  });
});
