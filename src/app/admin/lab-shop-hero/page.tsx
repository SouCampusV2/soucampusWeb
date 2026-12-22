import type { Metadata } from "next";
import { getAllProductsWithStats } from "@/lib/products";
import { ShopHeroLab } from "./Lab";

// Лаборатория 22.12: первый экран магазина в 3D: лавка, стена из блоков, стол картографа.
// Только для админа (гейт в admin/layout). Снести после выбора.

export const metadata: Metadata = { title: "Lab: shop hero", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const products = await getAllProductsWithStats();
  if (products.length === 0) return <p className="p-10">Нет ни одной карты на витрине — показать нечего.</p>;
  return <ShopHeroLab products={products} />;
}
