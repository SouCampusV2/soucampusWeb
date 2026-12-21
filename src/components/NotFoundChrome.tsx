"use client";

import dynamic from "next/dynamic";
import { CartProvider } from "@/lib/cart-context";

// Навбар, футер и цветок страницы 404 — отдельными файлами по требованию.
//
// ⚠️ Не импортировать их прямо в app/not-found.tsx. Корневую 404 Next
// держит наготове на КАЖДОЙ странице, и её клиентские компоненты попадают
// в скрипты всего сайта. С 17.11 по 22.12 из-за этого главная грузила
// навбар с иконками дважды: свой и от 404 (docs/PERF.md, 22.12).
//
// next/dynamic работает так только из клиентского файла: в серверном он
// код не разделяет. Сервер по-прежнему рисует всё это в HTML самой 404.
const Navbar = dynamic(() => import("@/components/Navbar").then((m) => m.Navbar));
const ContactFooter = dynamic(() =>
  import("@/components/ContactFooter").then((m) => m.ContactFooter)
);

export const NotFoundFlower = dynamic(() =>
  import("@/components/brand/ChunkFlower").then((m) => m.ChunkFlower)
);

/** Навбар сверху, футер снизу. CartProvider нужен навбару — бейдж корзины. */
export function NotFoundChrome({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <Navbar />
      {children}
      <ContactFooter />
    </CartProvider>
  );
}
