-- ============================================================
-- Новые картинки у одобренной карты — снова в очередь, и не чаще
-- раза в неделю. 2026-12-03, аудит безопасности, находка S-18.
--
-- ЧТО БЫЛО. После одобрения автор менял обложку и галерею живой карты
-- без проверки: через минуту на витрине под нашим брендом могла стоять
-- реклама, обман или чужая работа. В очередь возвращала только замена
-- файла.
--
-- РЕШЕНИЕ ВЛАДЕЛЬЦА 17.11. Название, описание и цену автор меняет сам.
-- Файл и картинки — только через повторную проверку и не чаще раза в
-- неделю на карту.
--
-- ЧТО МЕНЯЕТСЯ.
-- 1. Новый вид заявки `images_changed` — модератор видит, что смотреть.
-- 2. Колонка `media_changed_at`: когда автор последний раз отправил
--    одобренную карту в очередь заменой файла или картинок. По ней шлюз
--    /api/creator/map отказывает во второй такой правке в течение 7 дней.
-- 3. Триггер (второй рубеж, под служебным ключом молчит — см.
--    20261110120000): новая обложка у live/hidden тоже уводит в очередь.
--    Галерея живёт в product_images и этим триггером не видна; её
--    стережёт шлюз, а прямой записи из браузера в product_images нет
--    с 13.09 (map_write_gateway).
--
-- СРОК. Раздел 2 нужен НОВОМУ коду (он читает колонку) — значит,
-- миграция ДО деплоя: preview → проверка → прод → мёрж в master.
-- Старому коду ничего из неё не мешает. После прогона —
-- `notify pgrst, 'reload schema';` (есть в конце файла).
-- ============================================================

-- 1. Вид заявки.
alter table public.products drop constraint if exists products_submission_kind_check;
alter table public.products add constraint products_submission_kind_check
  check (submission_kind in
    ('first', 'after_rejection', 'after_takedown', 'file_changed', 'images_changed'));

-- 2. Когда одобренную карту последний раз отправили в очередь новым
-- файлом или картинками. null — ни разу.
alter table public.products
  add column if not exists media_changed_at timestamptz;

-- 3. Триггер: тело дословно из 20261110120000, кроме ветки картинок и
-- отметки времени.
create or replace function public.guard_product_author_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_end_user    boolean := auth.role() = 'authenticated' and auth.uid() is not null;
  file_changed   boolean := new.file_path is distinct from old.file_path;
  cover_changed  boolean := new.image_url is distinct from old.image_url;
begin
  if not is_end_user then
    return new;
  end if;

  new.state             := old.state;
  new.creator_active    := old.creator_active;
  new.creator_id        := old.creator_id;
  new.submission_kind   := old.submission_kind;
  new.was_approved      := old.was_approved;
  new.deleted_by        := old.deleted_by;
  new.suspension_reason := old.suspension_reason;
  new.rejection_reason  := old.rejection_reason;
  new.rejection_flags   := old.rejection_flags;
  new.media_changed_at  := old.media_changed_at;

  if old.state = 'deleted' then
    return new;
  end if;

  if old.state = 'suspended' then
    new.state           := 'pending';
    new.submission_kind := 'after_takedown';
    new.rejection_reason := null;
    new.rejection_flags  := '{}';
  elsif old.state = 'rejected' then
    new.state           := 'pending';
    new.submission_kind := 'after_rejection';
    new.rejection_reason := null;
    new.rejection_flags  := '{}';
  elsif old.state in ('live', 'hidden') and (file_changed or cover_changed) then
    new.state           := 'pending';
    new.submission_kind := case when file_changed then 'file_changed' else 'images_changed' end;
    new.rejection_reason := null;
    new.rejection_flags  := '{}';
    new.media_changed_at := now();
  end if;

  return new;
end;
$$;

notify pgrst, 'reload schema';

insert into ops.applied_migrations (version)
values ('20261203120000_images_change_review')
on conflict (version) do nothing;
