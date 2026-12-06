import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// «Start from…» в форме новой карты (07.12, владелец: «каждый раз заново
// вставлять картинки очень неудобно»). Отдаёт ОПИСАНИЕ одной своей карты —
// форма кладёт его в редактор, дальше оно правится как обычно.
//
// Только описание: файл, цена, название и картинки галереи не
// копируются (решение владельца 07.12). Картинки внутри описания едут
// теми же адресами — повторно их не грузят. Новая карта всё равно
// уходит на проверку как новая: это чтение, не запись.
//
// Чья карта — решает сервер, а не список в браузере: id из адреса
// сверяется с creator_id сессии. Чужая (или несуществующая) — 404, как
// в /api/creator/product: по ответу не узнать, что такая карта есть.
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const supabase = await createSupabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "auth required" }, { status: 401 });
  }

  const id = new URL(request.url).searchParams.get("id");
  // Не uuid — сразу 400, иначе Postgres ответит ошибкой приведения типа,
  // и мы отдали бы 500 на мусорный адрес.
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "bad request" }, { status: 400 });
  }

  const { data, error } = await getSupabaseAdmin()
    .from("products")
    .select("creator_id, description, state")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    console.error("Шаблон карты: чтение не удалось:", error.message);
    return NextResponse.json({ error: "read failed" }, { status: 500 });
  }
  if (!data || data.creator_id !== user.id || data.state === "deleted") {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  return NextResponse.json({ description: (data.description as string | null) ?? "" });
}
