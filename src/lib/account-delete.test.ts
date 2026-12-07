import { describe, expect, it } from "vitest";
import { FRESH_SIGN_IN_MS, isDeleteWord, isFreshSignIn } from "./account-delete";

describe("isDeleteWord", () => {
  it("accepts the exact word, spaces around forgiven", () => {
    expect(isDeleteWord("DELETE")).toBe(true);
    expect(isDeleteWord("  DELETE ")).toBe(true);
  });
  it("rejects anything else", () => {
    expect(isDeleteWord("delete")).toBe(false);
    expect(isDeleteWord("DELET")).toBe(false);
    expect(isDeleteWord("")).toBe(false);
    expect(isDeleteWord(undefined)).toBe(false);
    expect(isDeleteWord(["DELETE"])).toBe(false);
  });
});

describe("isFreshSignIn", () => {
  const now = Date.parse("2026-12-07T12:00:00Z");
  it("is fresh within ten minutes", () => {
    expect(isFreshSignIn("2026-12-07T11:55:00Z", now)).toBe(true);
    expect(isFreshSignIn(new Date(now - FRESH_SIGN_IN_MS).toISOString(), now)).toBe(true);
  });
  it("is stale after ten minutes", () => {
    expect(isFreshSignIn(new Date(now - FRESH_SIGN_IN_MS - 1000).toISOString(), now)).toBe(false);
    expect(isFreshSignIn("2026-11-30T12:00:00Z", now)).toBe(false);
  });
  it("is not fresh without a date, with a broken one or from the far future", () => {
    expect(isFreshSignIn(null, now)).toBe(false);
    expect(isFreshSignIn(undefined, now)).toBe(false);
    expect(isFreshSignIn("not a date", now)).toBe(false);
    expect(isFreshSignIn("2026-12-08T12:00:00Z", now)).toBe(false);
  });
});
