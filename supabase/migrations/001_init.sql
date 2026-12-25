create type public.nutrition_mode as enum ('cut','bulk');
create type public.goal_status as enum ('active','achieved','paused');
create type public.penalty_severity as enum ('light','medium','heavy');
create type public.penalty_applies_to as enum ('habit_miss','habit_relapse','calorie_cut_over','calorie_bulk_under','any');
create type public.habit_category as enum ('do','dont');
create type public.habit_log_status as enum ('done','missed','relapsed');
create type public.meal_slot as enum ('breakfast','lunch','dinner','snack');
create type public.food_category as enum ('healthy','medium','junk');
create type public.user_penalty_status as enum ('pending','completed');
create table public.profiles (user_id uuid primary key references auth.users(id) on delete cascade, display_name text, nutrition_mode public.nutrition_mode not null default 'cut', daily_calorie_target int not null default 2000 check(daily_calorie_target>0), total_xp int not null default 0 check(total_xp>=0), level int not null default 1 check(level>=1), coins int not null default 0 check(coins>=0), current_streak int not null default 0 check(current_streak>=0), longest_streak int not null default 0 check(longest_streak>=0), last_evaluated_date date, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table public.goals (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, description text, target_date date, status public.goal_status not null default 'active', created_at timestamptz not null default now());
create table public.agreements (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, body_markdown text not null default '', page_order int not null default 0, signed_at timestamptz, updated_at timestamptz not null default now(), created_at timestamptz not null default now());
create table public.penalty_templates (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, description text not null default '', severity public.penalty_severity not null default 'light', applies_to public.penalty_applies_to not null default 'any', created_at timestamptz not null default now());
create table public.habits (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, goal_id uuid references public.goals(id) on delete set null, name text not null, category public.habit_category not null, xp_reward int not null default 25 check(xp_reward>=0), coin_reward int not null default 10 check(coin_reward>=0), default_penalty_id uuid references public.penalty_templates(id) on delete set null, is_active boolean not null default true, created_at timestamptz not null default now());
create table public.habit_logs (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, habit_id uuid not null references public.habits(id) on delete cascade, log_date date not null, status public.habit_log_status not null, note text, created_at timestamptz not null default now(), unique(habit_id,log_date));
create table public.food_logs (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, log_date date not null default current_date, meal_slot public.meal_slot not null, food_name text not null, calories int not null check(calories>=0), category public.food_category not null, created_at timestamptz not null default now());
create table public.user_penalties (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, template_id uuid references public.penalty_templates(id) on delete set null, title text not null, source_type text not null, source_date date not null, status public.user_penalty_status not null default 'pending', completed_at timestamptz, created_at timestamptz not null default now(), check((status='completed')=(completed_at is not null)));
create table public.rewards (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, description text not null default '', unlock_level int check(unlock_level is null or unlock_level>=1), coin_cost int check(coin_cost is null or coin_cost>=0), is_claimed boolean not null default false, claimed_at timestamptz, created_at timestamptz not null default now(), check(is_claimed=(claimed_at is not null)));
create table public.xp_events (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, event_date date not null default current_date, delta_xp int not null, delta_coins int not null default 0, reason text not null, created_at timestamptz not null default now());
create index goals_user_status_idx on public.goals(user_id,status);
create index agreements_user_order_idx on public.agreements(user_id,page_order);
create index penalty_templates_user_idx on public.penalty_templates(user_id);
create index habits_user_active_idx on public.habits(user_id,is_active);
create index habits_goal_idx on public.habits(goal_id);
create index habit_logs_user_date_idx on public.habit_logs(user_id,log_date desc);
create index food_logs_user_date_idx on public.food_logs(user_id,log_date desc);
create index user_penalties_user_status_idx on public.user_penalties(user_id,status);
create index rewards_user_idx on public.rewards(user_id);
create index xp_events_user_date_idx on public.xp_events(user_id,event_date desc);
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.profiles(user_id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'display_name',split_part(new.email,'@',1))); return new; end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['profiles','goals','agreements','penalty_templates','habits','habit_logs','food_logs','user_penalties','rewards','xp_events'] LOOP EXECUTE format('alter table public.%I enable row level security',t); EXECUTE format('create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',t||'_owner_all',t); END LOOP; END $$;
-- Prevent cross-user references even when a caller knows another row's UUID.
create function public.validate_habit_references() returns trigger language plpgsql set search_path='' as $$
begin
 if new.goal_id is not null and not exists(select 1 from public.goals where id=new.goal_id and user_id=new.user_id) then raise exception 'goal must belong to the habit owner'; end if;
 if new.default_penalty_id is not null and not exists(select 1 from public.penalty_templates where id=new.default_penalty_id and user_id=new.user_id) then raise exception 'penalty must belong to the habit owner'; end if;
 return new;
end; $$;
create trigger habits_validate_refs before insert or update on public.habits for each row execute function public.validate_habit_references();
create function public.validate_habit_log_reference() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.habits where id=new.habit_id and user_id=new.user_id) then raise exception 'habit must belong to the log owner'; end if;
 return new;
end; $$;
create trigger habit_logs_validate_ref before insert or update on public.habit_logs for each row execute function public.validate_habit_log_reference();
create function public.validate_penalty_reference() returns trigger language plpgsql set search_path='' as $$
begin
 if new.template_id is not null and not exists(select 1 from public.penalty_templates where id=new.template_id and user_id=new.user_id) then raise exception 'penalty template must belong to the user'; end if;
 return new;
end; $$;
create trigger user_penalties_validate_ref before insert or update on public.user_penalties for each row execute function public.validate_penalty_reference();
