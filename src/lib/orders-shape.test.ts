import { describe, expect, it } from "vitest";
import { purchaseView } from "@/lib/orders-shape";

const row = { slug: "wharf", image_url: "/wharf.webp", state: "live", creator_active: true };

describe("purchaseView", () => {
  it("карта на витрине: и ссылка, и обложка", () => {
    expect(purchaseView(row)).toEqual({ slug: "wharf", image: "/wharf.webp" });
  });
  it("скрытая или автор без статуса: обложка есть, ссылки нет", () => {
    expect(purchaseView({ ...row, state: "hidden" })).toEqual({ slug: null, image: "/wharf.webp" });
    expect(purchaseView({ ...row, creator_active: false })).toEqual({ slug: null, image: "/wharf.webp" });
  });
  it("непроверенная, снятая, удалённая: обложку не показываем", () => {
    for (const state of ["pending", "rejected", "suspended", "deleted"]) {
      expect(purchaseView({ ...row, state })).toEqual({ slug: null, image: null });
    }
  });
  it("карты нет в базе", () => {
    expect(purchaseView(null)).toEqual({ slug: null, image: null });
  });
});
