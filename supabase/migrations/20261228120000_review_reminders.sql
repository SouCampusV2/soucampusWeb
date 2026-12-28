-- ============================================================
-- Кому уже отправлено напоминание об отзыве. 2026-12-28.
--
-- ЗАЧЕМ. Раз в день /api/cron/review-reminders пишет тем, кто купил карту
-- неделю назад и не оставил отзыв. Правило: ОДНО письмо на аккаунт за всё
-- время. Держит его первичный ключ, а не проверка в коде: два запуска
-- разом не отправят письмо дважды.
--
-- Строка появляется ДО отправки (заявка) и снимается, если письмо не ушло.
-- Удалили аккаунт — строка уходит вместе с ним.
--
-- Читает и пишет только сервер служебным ключом (INVARIANTS п. 7).
-- Миграция добавляющая: порядок «миграция → код».
-- ============================================================

create table if not exists public.review_reminders (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  sent_at  timestamptz not null default now()
);

alter table public.review_reminders enable row level security;
revoke all on public.review_reminders from public, anon, authenticated;
grant select, insert, delete on public.review_reminders to service_role;

notify pgrst, 'reload schema';

insert into ops.applied_migrations (version)
values ('20261228120000_review_reminders')
on conflict (version) do nothing;
