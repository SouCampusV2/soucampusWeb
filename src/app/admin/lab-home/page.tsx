import type { Metadata } from "next";
import Link from "next/link";
import { ClientReviews } from "@/components/ClientReviews";
import { CountriesMarquee } from "@/components/CountriesMarquee";
import { HomeGuides } from "@/components/HomeGuides";
import { HowItWorks } from "@/components/HowItWorks";
import { RecentProjects } from "@/components/RecentProjects";
import { WhoIsSouCampus } from "@/components/WhoIsSouCampus";
import { getAllProductsWithStats, sortByCollection } from "@/lib/products";
import { getAllProjects } from "@/lib/projects";
import { getAllReviews } from "@/lib/reviews";
import { HomeLab, Pills } from "./Lab";
import { FIRST, SHOP, toShopMap } from "./shop";

// Лаборатория 29.12: секция магазина для главной. ?shop=18 — вариант на
// настоящей главной. Секция помощи выбрана (П1) и уже стоит на главной:
// components/HomeGuides.tsx. Только для админа. Снести после выбора.

export const metadata: Metadata = { title: "Lab: shop on the home page", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ shop?: string | string[] }> }) {
  const [query, products, projects, reviews] = await Promise.all([searchParams, getAllProductsWithStats(), getAllProjects(), getAllReviews()]);
  if (products.length === 0) return <p className="p-10">Нет ни одной карты на витрине, показать нечего.</p>;
  const maps = sortByCollection(products, "recent").map(toShopMap);
  const index = Number(query.shop) - FIRST;
  const variant = SHOP[index];
  if (!variant) return <HomeLab maps={maps} />;

  return (
    <>
      <div className="mx-auto max-w-6xl px-6 py-6">
        <Pills active={index + FIRST} />
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Главная без первого экрана: магазин стоит после «How an order works».{" "}
          <Link href="/admin/lab-home" className="font-semibold underline underline-offset-4">Все варианты</Link>
        </p>
      </div>
      <RecentProjects projects={projects} />
      <WhoIsSouCampus />
      <CountriesMarquee />
      <ClientReviews reviews={reviews} />
      <HowItWorks showContact />
      <variant.View maps={maps} />
      <HomeGuides />
    </>
  );
}
