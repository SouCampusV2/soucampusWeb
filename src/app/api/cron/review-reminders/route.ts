import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendReviewReminders } from "@/lib/review-reminder";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Запускает Vercel Cron раз в день (vercel.json), только на проде. Секрет он
// шлёт сам, если в проекте есть переменная CRON_SECRET. GET — потому что
// Cron умеет только его. Лимита частоты нет: без секрета сюда не войти, а
// повторный запуск ничего не отправит (первичный ключ review_reminders).
function allowed(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  // Хэш — ради одинаковой длины: timingSafeEqual на разной бросает.
  const hash = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(hash(request.headers.get("authorization") ?? ""), hash(`Bearer ${secret}`));
}

export async function GET(request: Request) {
  // 404, как у остальных служебных входов: существование не подтверждаем.
  if (!allowed(request)) return NextResponse.json({ error: "not found" }, { status: 404 });
  try {
    const result = await sendReviewReminders(new Date());
    console.info(`[review-reminders] отправлено ${result.sent}, не ушло ${result.failed}`);
    return NextResponse.json(result);
  } catch (err) {
    console.error("[review-reminders]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
