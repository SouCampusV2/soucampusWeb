-- ============================================================
-- Кто из привязавших Discord состоит на нашем сервере. 2026-12-04.
--
-- ЗАЧЕМ. Решение владельца 23.11, подтверждено 04.12: бесплатные карты —
-- только тем, у кого аккаунт сайта связан с Discord И кто на сервере.
-- Для всех одинаково, в том числе для тех, кто получил карту раньше.
--
-- ГДЕ ЧТО ЛЕЖИТ.
--   Связка «аккаунт ↔ Discord» — в auth.identities (Supabase Auth,
--   linkIdentity). Один Discord — один аккаунт: это правило самого Auth.
--   Здесь — только факт участия, по Discord ID.
--
-- КТО ПИШЕТ. Только сервер сайта служебным ключом:
--   • /auth/callback после привязки или «Check again» — спросив Discord
--     ключом самого человека (scope guilds.members.read);
--   • позже — мост бота (/api/discord/bridge): вход и выход с сервера.
-- Браузер не читает и не пишет (RLS без политик + revoke).
-- ============================================================

create table if not exists public.discord_members (
  discord_id  text primary key check (discord_id ~ '^[0-9]{5,25}$'),
  in_guild    boolean not null,
  -- Откуда последний ответ: 'oauth' — спросили Discord при привязке,
  -- 'bot' — событие бота. Нужно, чтобы разбирать споры «я же на сервере».
  source      text not null check (source in ('oauth', 'bot')),
  checked_at  timestamptz not null default now()
);

alter table public.discord_members enable row level security;
revoke all on public.discord_members from public, anon, authenticated;

notify pgrst, 'reload schema';

insert into ops.applied_migrations (version)
values ('20261204120000_discord_members')
on conflict (version) do nothing;
