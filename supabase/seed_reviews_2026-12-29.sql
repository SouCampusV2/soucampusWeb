-- Отзывы 29.12: Laylah и общий от Nick & Lukas (просьба владельца).
--
-- Порядок: сначала деплой кода (аватары в public/reviews и их строки в
-- REVIEW_AVATARS), потом этот файл: preview, затем прод. Без деплоя вместо
-- аватара будет заглушка.
--
-- Новейшие первыми: Nick & Lukas (-3), Laylah (-2), дальше Zhyrr (-1).
-- Цвета чередуются. Флаги со слов владельца и предположительно: Бельгия
-- (или Нидерланды) и США.
--
-- Слова клиентов не менялись. У Laylah отзыв целиком. Nick & Lukas — два
-- сообщения в одной карточке: первые три предложения Nick, остальное Lukas;
-- у Nick убрана одна фраза («I recommend to buy a spawn from soucampus, the
-- kindness is also very nice!»), у обоих «5 / 5» и смайлы.
--
-- Перезапускаемо: при совпадении slug обновляет всё, кроме sort_order.

insert into public.reviews (slug, name, role, flag, review_text, accent, sort_order)
values
  (
    'nick-and-lukas',
    'Nick & Lukas',
    'Server Owners, MOSSYMC',
    '🇧🇪',
    $t$Really happy! Everything went easy and got exactly what I wanted. I will definitely come back to him! The build turned out super nice! He is very sweet and friendly to work with. Whenever I had new ideas, he added them right away without any problem. The end result is honestly insane! Highly recommended!$t$,
    'orange',
    -3
  ),
  (
    'laylah',
    'Laylah',
    'Commission client',
    '🇺🇸',
    $t$SouCampus is my go-to builder for every project. He is flexible, efficient, and attentive, always providing good prices and making sure my wishes are met. Best builder I've worked with, would highly recommend!$t$,
    'lime',
    -2
  )
on conflict (slug) do update set
  name        = excluded.name,
  role        = excluded.role,
  flag        = excluded.flag,
  review_text = excluded.review_text,
  accent      = excluded.accent;

-- Проверка (только чтение): две строки сверху.
--   select slug, name, flag, sort_order from public.reviews order by sort_order limit 4;
