-- ============================================================
-- Синхронизация участия в Discord от бота. 2026-12-06.
--
-- ЗАЧЕМ. Бот BoCampus шлёт POST /api/discord/members: полный список
-- участников сервера раз в 15 минут и событие на каждый вход/выход.
-- Сайт обновляет discord_members и отвечает, кто из присланных привязал
-- Discord к аккаунту — по ответу бот выдаёт и снимает роль Verified.
-- Контракт — у бота: ../botds/docs/DISCORD-LINK.md, «Задача 1».
--
-- ПОЧЕМУ ФУНКЦИИ, А НЕ ЗАПРОСЫ ИЗ КОДА.
--   1. Связка «аккаунт ↔ Discord» лежит в auth.identities, а схему auth
--      PostgREST не показывает. security definer читает её правами
--      владельца функции.
--   2. Полная сверка — одна транзакция: «всем из списка true, остальным
--      false» не может остаться сделанным наполовину.
--   3. Ответ — ОДИН массив text[], а не setof: PostgREST режет наборы
--      строк по max-rows (по умолчанию 1000). 1001-й привязанный пропал
--      бы молча, и бот снял бы ему роль.
--
-- КТО ВЫЗЫВАЕТ. Только сервер сайта служебным ключом. execute отобран
-- у public, anon, authenticated (INVARIANTS п. 5), выдан service_role.
-- ============================================================

-- Кто из присланных ID привязал Discord к аккаунту сайта.
create or replace function public.discord_linked_ids(p_ids text[])
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(distinct i.provider_id), '{}')
  from unnest(p_ids) as x(id)
  join auth.identities i on i.provider_id = x.id
  where i.provider = 'discord';
$$;

-- Полная сверка: p_ids — ВСЕ участники сервера.
create or replace function public.discord_members_sync_full(p_ids text[])
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- Пустой список значил бы «на сервере никого» и снял бы доступ у всех.
  -- Код отказывает раньше; здесь — второй замок на случай другого вызова.
  if p_ids is null or cardinality(p_ids) = 0 then
    raise exception 'discord_members_sync_full: empty member list';
  end if;

  insert into public.discord_members (discord_id, in_guild, source, checked_at)
  select distinct id, true, 'bot', now()
  from unnest(p_ids) as id
  on conflict (discord_id) do update
    set in_guild = true, source = 'bot', checked_at = now();

  -- Кого в списке нет — ушёл, в том числе пока бот лежал.
  -- not exists + unnest, а не «not (id = any(p_ids))»: второе сравнивает
  -- каждую строку со всем массивом (50 000 × 50 000), первое база
  -- делает хэш-соединением за один проход.
  update public.discord_members m
     set in_guild = false, source = 'bot', checked_at = now()
   where not exists (select 1 from unnest(p_ids) as x(id) where x.id = m.discord_id);

  return public.discord_linked_ids(p_ids);
end;
$$;

revoke all on function public.discord_linked_ids(text[]) from public, anon, authenticated;
revoke all on function public.discord_members_sync_full(text[]) from public, anon, authenticated;
grant execute on function public.discord_linked_ids(text[]) to service_role;
grant execute on function public.discord_members_sync_full(text[]) to service_role;

notify pgrst, 'reload schema';

insert into ops.applied_migrations (version)
values ('20261206120000_discord_members_sync')
on conflict (version) do nothing;
