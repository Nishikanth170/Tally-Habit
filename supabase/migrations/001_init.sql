-- 001_init.sql — Tally habit tracker
--
-- Run this in the Supabase SQL editor, or with:
--   supabase db push        (CLI, linked project)
--   psql "$DATABASE_URL" -f supabase/migrations/001_init.sql
--
-- Everything below is idempotent enough to re-run safely except the
-- policies, which are dropped and recreated each time.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- habits
-- ---------------------------------------------------------------------------
create table if not exists public.habits (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null,
  color       text not null default '#6366f1',
  target_days int[] not null default '{1,2,3,4,5,6,7}',   -- ISO weekdays, Mon = 1 … Sun = 7
  archived    boolean not null default false,
  position    int not null default 0,
  created_at  timestamptz not null default now(),

  constraint habits_name_length check (char_length(btrim(name)) between 1 and 60),
  constraint habits_color_hex check (color ~* '^#[0-9a-f]{6}$'),
  constraint habits_target_days_valid check (
    target_days <@ '{1,2,3,4,5,6,7}'::int[]
    and array_length(target_days, 1) >= 1
  )
);

comment on column public.habits.target_days is
  'Days of the week this habit is scheduled on. ISO numbering: Monday = 1 … Sunday = 7.';

-- ---------------------------------------------------------------------------
-- habit_logs — one row per completed day
-- ---------------------------------------------------------------------------
create table if not exists public.habit_logs (
  id         uuid primary key default gen_random_uuid(),
  habit_id   uuid not null references public.habits (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  log_date   date not null,                                -- plain local date, YYYY-MM-DD
  note       text,
  created_at timestamptz not null default now(),

  constraint habit_logs_unique_day unique (habit_id, log_date),
  constraint habit_logs_note_length check (note is null or char_length(note) <= 500)
);

comment on column public.habit_logs.log_date is
  'The calendar date in the user''s local time zone. Never a timestamp.';

-- ---------------------------------------------------------------------------
-- indexes
-- ---------------------------------------------------------------------------
create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, log_date desc);
create index if not exists habits_user_position_idx on public.habits (user_id, position);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;

-- habits -------------------------------------------------------------------
drop policy if exists "habits: read own"   on public.habits;
drop policy if exists "habits: insert own" on public.habits;
drop policy if exists "habits: update own" on public.habits;
drop policy if exists "habits: delete own" on public.habits;

create policy "habits: read own"
  on public.habits for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "habits: insert own"
  on public.habits for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "habits: update own"
  on public.habits for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "habits: delete own"
  on public.habits for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- habit_logs ---------------------------------------------------------------
drop policy if exists "habit_logs: read own"   on public.habit_logs;
drop policy if exists "habit_logs: insert own" on public.habit_logs;
drop policy if exists "habit_logs: update own" on public.habit_logs;
drop policy if exists "habit_logs: delete own" on public.habit_logs;

create policy "habit_logs: read own"
  on public.habit_logs for select
  to authenticated
  using (user_id = (select auth.uid()));

-- A log may only be written for a habit the same user owns.
create policy "habit_logs: insert own"
  on public.habit_logs for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.habits h
      where h.id = habit_logs.habit_id
        and h.user_id = (select auth.uid())
    )
  );

create policy "habit_logs: update own"
  on public.habit_logs for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.habits h
      where h.id = habit_logs.habit_id
        and h.user_id = (select auth.uid())
    )
  );

create policy "habit_logs: delete own"
  on public.habit_logs for delete
  to authenticated
  using (user_id = (select auth.uid()));
