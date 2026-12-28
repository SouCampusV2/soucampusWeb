import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAllProductsWithStats } from "@/lib/products";
import { ShopHeroLab } from "./Lab";

// Лаборатория 22.12: первый экран магазина в 3D: лавка, стена из блоков, стол картографа.
// Только для админа (гейт в admin/layout). На проде страницы нет (владелец 29.12):
// сцены отклонены, но лиса и движок ещё понадобятся — смотреть на preview и локально.

export const metadata: Metadata = { title: "Lab: shop hero", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  if (process.env.VERCEL_ENV === "production") notFound();
  const products = await getAllProductsWithStats();
  if (products.length === 0) return <p className="p-10">Нет ни одной карты на витрине — показать нечего.</p>;
  return <ShopHeroLab products={products} />;
}
