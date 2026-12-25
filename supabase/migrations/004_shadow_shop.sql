-- Atomic Shadow Shop purchases. A profile row lock serializes concurrent spends.
create function public.purchase_shadow_shop(p_item text, p_penalty_id uuid default null, p_event_date date default current_date)
returns table (remaining_coins int, new_level int, total_xp int)
language plpgsql security invoker set search_path = '' as $$
declare
 uid uuid := auth.uid();
 cost int;
 p public.profiles%rowtype;
 debt public.user_penalties%rowtype;
 new_xp int;
 calc_level int := 1;
 threshold int := 100;
 remaining int;
 event_reason text;
begin
 if uid is null then raise exception 'authentication required'; end if;
 if p_item is null or p_item not in ('pardon','elixir','rest_pass') then raise exception 'unknown shop item'; end if;
 cost := case p_item when 'pardon' then 150 when 'elixir' then 100 else 200 end;
 select * into p from public.profiles where user_id=uid for update;
 if not found then raise exception 'profile not found'; end if;
 if p.coins < cost then raise exception 'not enough coins'; end if;
 if p_item='pardon' then
   if p_penalty_id is null then raise exception 'select a pending penalty to pardon'; end if;
   select * into debt from public.user_penalties where id=p_penalty_id and user_id=uid and status='pending' for update;
   if not found then raise exception 'pending penalty not found'; end if;
   update public.user_penalties set status='completed',completed_at=now() where id=debt.id and user_id=uid and status='pending';
   event_reason := 'Shadow Shop: Penalty Pardon Shield';
 elsif p_item='elixir' then
   new_xp := p.total_xp + 100;
   remaining := new_xp;
   loop
     exit when remaining < threshold;
     remaining := remaining-threshold;
     calc_level := calc_level+1;
     threshold := calc_level*100;
   end loop;
   update public.profiles set coins=coins-cost,total_xp=new_xp,level=calc_level,updated_at=now() where user_id=uid;
   event_reason := 'Shadow Shop: XP Elixir (+100 XP)';
 else
   event_reason := 'Shadow Shop: Streak Rest Pass recorded';
 end if;
 if p_item<>'elixir' then update public.profiles set coins=coins-cost,updated_at=now() where user_id=uid; end if;
 insert into public.xp_events(user_id,event_date,delta_xp,delta_coins,reason)
 values(uid,coalesce(p_event_date,current_date),case when p_item='elixir' then 100 else 0 end,-cost,event_reason);
 return query select p.coins-cost,case when p_item='elixir' then calc_level else p.level end,case when p_item='elixir' then new_xp else p.total_xp end;
end; $$;
revoke all on function public.purchase_shadow_shop(text,uuid,date) from public, anon;
grant execute on function public.purchase_shadow_shop(text,uuid,date) to authenticated;
