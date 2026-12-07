-- 002_reminders.sql — per-habit reminders
--
-- Run after 001_init.sql.

alter table public.habits
  add column if not exists reminder_enabled boolean not null default false;

alter table public.habits
  add column if not exists reminder_time text;

-- 'HH:MM' in the user's local time zone; null when no reminder is set.
alter table public.habits
  drop constraint if exists habits_reminder_time_format;

alter table public.habits
  add constraint habits_reminder_time_format check (
    reminder_time is null or reminder_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  );
