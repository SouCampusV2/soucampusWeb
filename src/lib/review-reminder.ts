// Напоминание оставить отзыв о карте (28.12). Раз в день его запускает
// Vercel Cron (vercel.json → /api/cron/review-reminders).
//
// Правила:
//   — через неделю после покупки: успеть поставить карту и поиграть;
//   — только покупки за деньги, не возвращённые и ещё без отзыва;
//   — одно письмо на аккаунт за всё время (таблица review_reminders).
//
// Окно «от 7 до 14 дней», а не «ровно 7»: пропущенный запуск догонит
// следующий. Верхняя граница нужна, чтобы первый запуск не написал всем,
// кто покупал месяцы назад.

import { sendMail, type MailMessage } from "@/lib/mail";
import { escapeHtml } from "@/lib/purchase-email";
import { SITE_NAME, SITE_URL, SUPPORT_EMAIL } from "@/lib/site";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const DAY_MS = 24 * 60 * 60 * 1000;
export const REMIND_AFTER_DAYS = 7;
export const REMIND_UNTIL_DAYS = 14;
/** Писем за один запуск: отправка идёт по очереди, у функции есть предел времени. */
const BATCH = 20;

export type ReminderOrder = {
  userId: string;
  email: string;
  items: { productId: string; title: string; live: boolean }[];
};

export type Reminder = { userId: string; email: string; productId: string; title: string };

/**
 * Кому писать и о какой карте. Заказы — от старых к новым; `reviewed` —
 * ключи `человек:карта`.
 */
export function pickReminders(
  orders: ReminderOrder[],
  reminded: Set<string>,
  reviewed: Set<string>,
): Reminder[] {
  const picked = new Map<string, Reminder>();
  for (const { userId, email, items } of orders) {
    if (reminded.has(userId) || picked.has(userId) || !email.includes("@")) continue;
    // Снятую карту не предлагаем: её страницы нет, отзыв никто не увидит.
    const item = items.find((i) => i.live && !reviewed.has(`${userId}:${i.productId}`));
    if (item) picked.set(userId, { userId, email, productId: item.productId, title: item.title });
  }
  return [...picked.values()];
}

export function buildReviewReminder({ title, productId }: Pick<Reminder, "title" | "productId">): Omit<MailMessage, "to"> {
  const url = `${SITE_URL}/purchases?review=${encodeURIComponent(productId)}`;
  // Перенос строки в теме — это ещё один заголовок письма.
  const name = title.replace(/\s+/g, " ").trim();
  const ask = "You got it about a week ago. If you've had time to play it, a few words and a star rating help other players decide, and help me make the next one better.";
  const broken = `Something wrong with the map? Reply to this email or write to ${SUPPORT_EMAIL} and I'll fix it.`;
  const once = `You get this email because you bought a map on ${SITE_NAME}. It's the only reminder we'll send you.`;

  return {
    subject: `How is “${name}”?`,
    text: [`How is “${name}”?`, "", ask, "", `Leave a review: ${url}`, "", broken, "", once].join("\n"),
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<title>How is “${escapeHtml(name)}”?</title>
</head>
<body style="margin:0; padding:0; background-color:#eef0f4;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#eef0f4;">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%; max-width:600px; background-color:#fbfbff; border:1px solid #e4e4e7; border-radius:20px; overflow:hidden; font-family:'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
<tr><td style="padding:24px 32px; border-bottom:1px solid #f0f0f2;">
<a href="${SITE_URL}" style="text-decoration:none; font-size:20px; font-weight:800; letter-spacing:-0.5px; color:#f97316;">SouCampus</a>
</td></tr>
<tr><td style="padding:32px;">
<h1 style="margin:0 0 12px; font-size:24px; line-height:1.25; font-weight:800; color:#09090b;">How is “${escapeHtml(name)}”?</h1>
<p style="margin:0; font-size:15px; line-height:1.6; color:#3f3f46;">${escapeHtml(ask)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0;">
<tr><td align="center" bgcolor="#f97316" style="border-radius:9999px;">
<a href="${escapeHtml(url)}" style="display:inline-block; padding:14px 32px; font-size:15px; font-weight:700; color:#09090b; text-decoration:none; border-radius:9999px;">Leave a review</a>
</td></tr>
</table>
<p style="margin:0; font-size:13px; line-height:1.6; color:#71717a;">${escapeHtml(broken)}</p>
</td></tr>
<tr><td style="padding:24px 32px; background-color:#f4f4f7; border-top:1px solid #e4e4e7; font-size:12px; line-height:1.6; color:#a1a1aa;">${escapeHtml(once)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`,
  };
}

type OrderRow = {
  user_id: string;
  customer_email: string;
  order_items: {
    product_id: string;
    title: string;
    products: { state: string } | { state: string }[] | null;
  }[];
};

/** Один запуск. Чтение не удалось — бросает: лучше не написать, чем написать дважды. */
export async function sendReviewReminders(now: Date): Promise<{ sent: number; failed: number }> {
  const db = getSupabaseAdmin();
  const daysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();

  const { data, error } = await db
    .from("orders")
    .select("user_id, customer_email, order_items(product_id, title, products(state))")
    .eq("status", "paid")
    .gt("total_cents", 0)
    .not("user_id", "is", null)
    .gte("created_at", daysAgo(REMIND_UNTIL_DAYS))
    .lte("created_at", daysAgo(REMIND_AFTER_DAYS))
    .order("created_at", { ascending: true })
    .limit(200);
  if (error) throw new Error(`заказы не прочитаны: ${error.message}`);

  const orders = ((data ?? []) as unknown as OrderRow[]).map((row) => ({
    userId: row.user_id,
    email: row.customer_email,
    items: row.order_items.map((item) => {
      const product = Array.isArray(item.products) ? item.products[0] : item.products;
      return { productId: item.product_id, title: item.title, live: product?.state === "live" };
    }),
  }));
  if (orders.length === 0) return { sent: 0, failed: 0 };

  const userIds = [...new Set(orders.map((o) => o.userId))];
  const [reminded, reviewed] = await Promise.all([
    db.from("review_reminders").select("user_id").in("user_id", userIds),
    db.from("product_ratings").select("user_id, product_id").in("user_id", userIds),
  ]);
  if (reminded.error) throw new Error(`журнал напоминаний не прочитан: ${reminded.error.message}`);
  if (reviewed.error) throw new Error(`отзывы не прочитаны: ${reviewed.error.message}`);

  const reminders = pickReminders(
    orders,
    new Set((reminded.data ?? []).map((r) => r.user_id as string)),
    new Set((reviewed.data ?? []).map((r) => `${r.user_id}:${r.product_id}`)),
  ).slice(0, BATCH);

  let sent = 0;
  let failed = 0;
  for (const reminder of reminders) {
    // Заявка раньше письма: второй запуск упрётся в первичный ключ.
    const claim = await db.from("review_reminders").insert({ user_id: reminder.userId });
    if (claim.error?.code === "23505") continue;
    if (claim.error) throw new Error(`заявка не записана: ${claim.error.message}`);

    if (await sendMail({ to: reminder.email, ...buildReviewReminder(reminder) })) {
      sent++;
      continue;
    }
    failed++;
    // Не ушло — снимаем заявку, завтра попробуем снова.
    const undo = await db.from("review_reminders").delete().eq("user_id", reminder.userId);
    if (undo.error) console.error("[review-reminders] заявка не снята:", undo.error.message);
  }
  return { sent, failed };
}
