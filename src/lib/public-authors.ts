// Подписи под чужим текстом: имя, цвет ника, аватар.
//
// До 22.12 жили в comment-shape.ts вместе с комментариями; комментарии с
// сайта убраны, а подписи нужны отзывам (map-reviews.ts).

import type { SupabaseClient } from "@supabase/supabase-js";
import { isHexColor } from "@/lib/creators";

export type PublicAuthor = {
  username: string;
  nameColor: string | null;
  avatarUrl: string | null;
};

/**
 * Подписи одной пачкой на весь список.
 *
 * Из public_profiles, а не из profiles: там открыт ровно безопасный
 * поднабор колонок, и читать его может кто угодно, включая анонима.
 */
export async function publicAuthors(
  db: SupabaseClient,
  userIds: string[]
): Promise<Map<string, PublicAuthor>> {
  const map = new Map<string, PublicAuthor>();
  if (userIds.length === 0) return map;

  const { data } = await db
    .from("public_profiles")
    .select("id, username, name_color, avatar_url")
    .in("id", userIds);

  for (const p of data ?? []) {
    map.set(p.id as string, {
      username: p.username as string,
      // Цвет едет прямо в атрибут style, поэтому форма проверяется ещё
      // раз здесь. Ограничение в базе стережёт ЗАПИСЬ, это — ВЫВОД:
      // значение из базы всё равно остаётся вводом пользователя. Ровно
      // тот же рубеж, что у rowToCreator (creators.ts).
      nameColor: isHexColor(p.name_color) ? p.name_color : null,
      // Адрес картинки в атрибут src кладётся как есть — но приезжает он
      // из profiles, то есть это ввод пользователя. Пускаем только то,
      // что похоже на обычную ссылку: строку, а не javascript: и не
      // data:. Тот же рубеж, что строкой выше у цвета.
      avatarUrl:
        typeof p.avatar_url === "string" && /^https?:\/\//.test(p.avatar_url)
          ? p.avatar_url
          : null,
    });
  }
  return map;
}
