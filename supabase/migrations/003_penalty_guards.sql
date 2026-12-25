-- Phase 2 briefly used this field for streak bookkeeping. Phase 3 owns it for
-- penalty evaluation, so clear legacy bookkeeping values before the first check.
update public.profiles set last_evaluated_date = null;

-- One debt per user, source key, and source day. Habit source keys include habit IDs.
create unique index user_penalties_source_once_idx
  on public.user_penalties(user_id, source_type, source_date);
