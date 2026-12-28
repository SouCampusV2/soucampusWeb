import type { Metadata } from "next";
import Link from "next/link";
import { ClientReviews } from "@/components/ClientReviews";
import { CountriesMarquee } from "@/components/CountriesMarquee";
import { HowItWorks } from "@/components/HowItWorks";
import { RecentProjects } from "@/components/RecentProjects";
import { WhoIsSouCampus } from "@/components/WhoIsSouCampus";
import { getAllProductsWithStats, sortByCollection } from "@/lib/products";
import { getAllProjects } from "@/lib/projects";
import { getAllReviews } from "@/lib/reviews";
import { HELP, HomeLab, Pills, SHOP } from "./Lab";

// Лаборатория 29.12: секции «магазин» и «помощь» для главной, по четыре
// варианта. ?shop=2&help=3 — выбранная пара на настоящей главной. Только для
// админа (гейт в admin/layout). Снести после выбора.

export const metadata: Metadata = { title: "Lab: home sections", robots: { index: false } };
export const dynamic = "force-dynamic";

const pick = (value: string | string[] | undefined, max: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= max ? n : 0;
};

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [query, products, projects, reviews] = await Promise.all([searchParams, getAllProductsWithStats(), getAllProjects(), getAllReviews()]);
  if (products.length === 0) return <p className="p-10">Нет ни одной карты на витрине, показать нечего.</p>;
  const maps = sortByCollection(products, "recent");
  const shop = pick(query.shop, SHOP.length);
  const help = pick(query.help, HELP.length);
  if (!shop || !help) return <HomeLab maps={maps} projects={projects} />;

  const Shop = SHOP[shop - 1].View;
  const Help = HELP[help - 1].View;
  return (
    <>
      <div className="mx-auto max-w-6xl px-6 py-6">
        <Pills shop={shop} help={help} />
        <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
          Главная без первого экрана: новые секции после «How an order works».{" "}
          <Link href="/admin/lab-home" className="font-semibold underline underline-offset-4">Все варианты</Link>
        </p>
      </div>
      <RecentProjects projects={projects} />
      <WhoIsSouCampus />
      <CountriesMarquee />
      <ClientReviews reviews={reviews} />
      <HowItWorks showContact />
      <Shop maps={maps} projects={projects} />
      <Help />
    </>
  );
}
