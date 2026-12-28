import { describe, expect, it } from "vitest";
import { buildReviewReminder, pickReminders, type ReminderOrder } from "@/lib/review-reminder";

const item = (productId: string, live = true) => ({ productId, title: `Map ${productId}`, live });
const order = (userId: string, ...items: ReminderOrder["items"]): ReminderOrder => ({
  userId,
  email: `${userId}@example.com`,
  items,
});
const none = new Set<string>();

describe("pickReminders", () => {
  it("writes to a person once, about the oldest order", () => {
    const picked = pickReminders([order("u1", item("a")), order("u1", item("b")), order("u2", item("b"))], none, none);
    expect(picked.map((r) => `${r.userId}:${r.productId}`)).toEqual(["u1:a", "u2:b"]);
  });

  it("skips people who already got a reminder", () => {
    expect(pickReminders([order("u1", item("a"))], new Set(["u1"]), none)).toEqual([]);
  });

  it("skips reviewed and removed maps, takes the next one", () => {
    const orders = [order("u1", item("a"), item("b", false), item("c"))];
    expect(pickReminders(orders, none, new Set(["u1:a"]))[0].productId).toBe("c");
    expect(pickReminders(orders, none, new Set(["u1:a", "u1:c"]))).toEqual([]);
  });

  it("another person's review doesn't count", () => {
    expect(pickReminders([order("u1", item("a"))], none, new Set(["u2:a"]))).toHaveLength(1);
  });

  it("needs a real address", () => {
    expect(pickReminders([{ ...order("u1", item("a")), email: "unknown" }], none, none)).toEqual([]);
  });
});

describe("buildReviewReminder", () => {
  it("opens the review window for that map and says it is the only reminder", () => {
    const mail = buildReviewReminder({ title: "Hollow Wharf", productId: "p-1" });
    for (const part of [mail.text, mail.html]) {
      expect(part).toContain("https://soucampus.online/purchases?review=p-1");
      expect(part).toContain("only reminder");
    }
  });

  it("escapes the title and keeps the subject on one line", () => {
    const mail = buildReviewReminder({ title: "<b>A</b>\r\nBcc: x@y.z", productId: "p" });
    expect(mail.html).not.toContain("<b>A");
    expect(mail.subject).not.toMatch(/[\r\n]/);
  });
});
