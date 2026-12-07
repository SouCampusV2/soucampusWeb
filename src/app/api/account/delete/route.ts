import { NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { isDeleteWord, isFreshSignIn } from "@/lib/account-delete";
import { AVATARS_BUCKET, IMAGE_PENDING_BUCKET } from "@/lib/upload-limits";

// Удаление аккаунта самим человеком (07.12, GDPR — право на удаление;
// раньше только письмом, /privacy). Решения владельца 07.12: подтверждение —
// слово DELETE; карты креатора снимаются с витрины, покупки у покупателей
// остаются.
//
// Почему сервер: удалить пользователя из Supabase Auth может только
// служебный ключ, а он живёт только здесь. Браузер лишь просит.
//
// Что происходит и почему именно так:
// 1. Карты автора → state 'deleted', deleted_by 'creator' — тот же мягкий
//    переход, что у кнопки Delete в /resources (api/creator/product). Чужой
//    контент без автора не продаётся, а покупатели качают по-прежнему:
//    downloads.ts смотрит на заказ, а не на состояние карты.
// 2. Картинки профиля и непроверенные загрузки (папка <id>/ в avatars и
//    image-pending) — стираются. Файлы и скриншоты карт — нет: на них
//    ссылаются заказы покупателей.
// 3. auth.admin.deleteUser — дальше работает база: profiles, оценки,
//    реакции, комментарии, уведомления, заявка креатора удаляются каскадом;
//    orders.user_id и download_events.user_id становятся пустыми — заказ
//    остаётся для бухгалтерии (почта в нём — тоже, так и написано в Privacy).
//
// ⚠️ Служебный ключ обходит RLS и триггеры (INVARIANTS п. 2). Поэтому все
// проверки — здесь и до первой записи: вход, слово, не админ, свежий вход.
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServer();
  // getUser, а не getClaims: нужен last_sign_in_at из самого Auth, и
  // ответ сервера Auth, а не подпись токена, — удаление стоит похода.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "auth required" }, { status: 401 });
  }

  const limited = await enforceRateLimit("account-delete", user.id);
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as { confirm?: unknown };
  if (!isDeleteWord(body.confirm)) {
    return NextResponse.json({ error: "Type DELETE to confirm." }, { status: 400 });
  }

  const db = getSupabaseAdmin();

  // Админ себя не удаляет: на его профиль ссылаются discord_posts и
  // discord_inbox без каскада, и сайт без владельца — не то, что делают
  // одной кнопкой. Нужно — руками в панели Supabase.
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .maybeSingle();
  if (profileError) {
    console.error("[account-delete] профиль не прочитан:", profileError.message);
    return NextResponse.json({ error: "Something went wrong. Try again in a minute." }, { status: 500 });
  }
  if (profile?.is_admin) {
    return NextResponse.json(
      { error: "The site owner's account can't be deleted from here." },
      { status: 403 }
    );
  }

  if (!isFreshSignIn(user.last_sign_in_at)) {
    return NextResponse.json(
      {
        error: "For your safety, sign in again, then delete the account within 10 minutes.",
        reauth: true,
      },
      { status: 403 }
    );
  }

  // 1. Карты — с витрины. Уже удалённые не трогаем: у них свой deleted_by
  //    (могла снять площадка), и переписать «нарушение» на «сам» нельзя.
  const { error: mapsError } = await db
    .from("products")
    .update({ state: "deleted", deleted_by: "creator" })
    .eq("creator_id", user.id)
    .neq("state", "deleted");
  if (mapsError) {
    // Ничего ещё не удалено — человек может повторить.
    console.error("[account-delete] карты не сняты:", mapsError.message);
    return NextResponse.json({ error: "Something went wrong. Try again in a minute." }, { status: 500 });
  }

  // 2. Картинки профиля. Сбой здесь не останавливает удаление: файл без
  //    аккаунта найдёт уборка, а оставить аккаунт из-за картинки — хуже.
  for (const bucket of [AVATARS_BUCKET, IMAGE_PENDING_BUCKET]) {
    const { data: files, error } = await db.storage.from(bucket).list(user.id, { limit: 1000 });
    if (error) {
      console.warn(`[account-delete] ${bucket}: список не получен:`, error.message);
      continue;
    }
    const paths = (files ?? []).map((f) => `${user.id}/${f.name}`);
    if (paths.length) {
      const { error: removeError } = await db.storage.from(bucket).remove(paths);
      if (removeError) console.warn(`[account-delete] ${bucket}: не удалено:`, removeError.message);
    }
  }

  // 3. Сам аккаунт — дальше каскады базы.
  const { error: deleteError } = await db.auth.admin.deleteUser(user.id);
  if (deleteError) {
    console.error("[account-delete] аккаунт не удалён:", deleteError.message);
    return NextResponse.json(
      { error: "We couldn't delete the account. Try again, or write to us and we'll do it by hand." },
      { status: 500 }
    );
  }

  // Без почты и ника: в логе Vercel им не место, id достаточно для справки.
  console.info("[account-delete] аккаунт удалён:", user.id);
  return NextResponse.json({ ok: true });
}
