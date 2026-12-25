alter table public.habits add column if not exists is_daily_quest boolean not null default false;
alter table public.habits add column if not exists target_reps text;
