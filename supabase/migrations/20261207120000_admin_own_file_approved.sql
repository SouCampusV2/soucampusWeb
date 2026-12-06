-- ============================================================
-- Админ меняет файл СВОЕЙ одобренной карты — файл сразу одобренный.
-- 2026-12-07, просьба владельца: «чтобы карта не отправлялась по новой
-- в очередь, это странно».
--
-- ЧТО БЫЛО. Замена файла у одобренной карты (live/hidden) уводит её в
-- очередь (S-18), и покупатели получают approved_file_path — его пишет
-- только этот триггер, только при pending → live. Для креатора так и
-- остаётся. Для владельца сайта это ожидание одобрения от самого себя.
--
-- ЧТО МЕНЯЕТСЯ. Обработчик /api/creator/map для админа (полный вход
-- в админку, с кодом из приложения — getAdminUser) больше не переводит
-- его карту в pending. Но тогда переход pending → live не наступает, и
-- покупатели продолжали бы качать старый файл. Поэтому второе условие:
-- файл одобренной карты сменился, карта осталась одобренной, её автор —
-- админ, и пишет служебный ключ (то есть наш обработчик, где вход в
-- админку уже проверен) → новый файл и есть одобренный.
--
-- Почему условие на роль: из браузера (роль authenticated) админ с
-- украденным паролем, без кода из приложения, мог бы иначе подменить
-- файл, который получат покупатели. Под authenticated правка и так
-- уводит карту в pending (b_products_author_edit), и одобренный файл
-- не трогается. SQL-редактор (роль postgres) — тоже не трогает.
--
-- Инвариант 13а остаётся: approved_file_path пишет только база.
--
-- ⚠️ ПОРЯДОК: миграция → код. Код без миграции не ломает ничего, но
-- новый файл админа не дойдёт до покупателей, пока миграция не прогнана.
-- ============================================================

create or replace function public.stamp_approved_file()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.state = 'live' and (tg_op = 'INSERT' or old.state = 'pending') then
    new.approved_file_path := new.file_path;
  elsif tg_op = 'UPDATE'
    and auth.role() = 'service_role'
    and old.state in ('live', 'hidden')
    and new.state in ('live', 'hidden')
    and new.file_path is distinct from old.file_path
    and new.file_path is not null
    and exists (
      select 1 from public.profiles p
       where p.id = new.creator_id and p.is_admin
    )
  then
    new.approved_file_path := new.file_path;
  end if;
  return new;
end;
$$;

-- Триггер z_products_stamp_approved_file уже смотрит на эту функцию —
-- пересоздавать его не нужно.

-- ------------------------------------------------------------
-- Проверка после прогона (только чтение):
--
--   select prosrc like '%service_role%' as has_admin_branch
--     from pg_proc where proname = 'stamp_approved_file';
--   -- ожидается true
-- ------------------------------------------------------------

insert into ops.applied_migrations (version)
values ('20261207120000_admin_own_file_approved')
on conflict (version) do nothing;
