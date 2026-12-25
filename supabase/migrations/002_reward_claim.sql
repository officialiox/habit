-- Atomic reward claims: serialize coin spending with a row lock and commit claim,
-- balance update, and event together. The caller must be the owning auth user.
create function public.claim_reward(p_reward_id uuid, p_event_date date)
returns table (new_level int, remaining_coins int)
language plpgsql security invoker set search_path = '' as $$
declare uid uuid := auth.uid(); r public.rewards%rowtype; p public.profiles%rowtype;
begin
 if uid is null then raise exception 'authentication required'; end if;
 select * into r from public.rewards where id=p_reward_id and user_id=uid for update;
 if not found then raise exception 'reward not found'; end if;
 if r.is_claimed then raise exception 'reward already claimed'; end if;
 select * into p from public.profiles where user_id=uid for update;
 if not found then raise exception 'profile not found'; end if;
 if r.unlock_level is not null and p.level<r.unlock_level then raise exception 'level requirement not met'; end if;
 if r.coin_cost is not null and p.coins<r.coin_cost then raise exception 'not enough coins'; end if;
 update public.rewards set is_claimed=true,claimed_at=now() where id=r.id and user_id=uid;
 update public.profiles set coins=p.coins-coalesce(r.coin_cost,0),updated_at=now() where user_id=uid;
 if coalesce(r.coin_cost,0)>0 then
  insert into public.xp_events(user_id,event_date,delta_xp,delta_coins,reason)
  values(uid,coalesce(p_event_date,current_date),0,-r.coin_cost,'Reward claimed: '||r.title);
 end if;
 return query select p.level,p.coins-coalesce(r.coin_cost,0);
end; $$;
grant execute on function public.claim_reward(uuid,date) to authenticated;

