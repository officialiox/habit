'use server';
import {redirect} from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { dateOffset, localDate } from '@/lib/dates';
import { habitAward, levelForXp, streakFromDates } from '@/lib/progression';
import { createRelapsePenalty } from '@/lib/actions/penalties';

async function actor() { const supabase=await createClient(); const {data:{user},error}=await supabase.auth.getUser(); if(error||!user)redirect('/login'); return {supabase,user}; }
function text(v:unknown){return typeof v==='string'?v.trim():''}
function integer(v:unknown, fallback:number){const n=Number(v);return Number.isInteger(n)&&n>=0?n:fallback}
export async function saveHabit(input:{id?:string;name:string;category:'do'|'dont';xp_reward?:number;coin_reward?:number;goal_id?:string|null;default_penalty_id?:string|null;is_daily_quest?:boolean;target_reps?:string|null;custom_penalty?:string|null}) {
 const {supabase,user}=await actor(); const name=text(input.name); if(!name) throw new Error('Habit name is required.');
 if(input.category!=='do'&&input.category!=='dont') throw new Error('Invalid habit category.');
 const row={user_id:user.id,name,category:input.category,xp_reward:integer(input.xp_reward,25),coin_reward:integer(input.coin_reward,10),is_daily_quest:input.is_daily_quest??false,target_reps:text(input.target_reps)||null,...(input.custom_penalty!==undefined?{custom_penalty:text(input.custom_penalty)||null}:{}),...(input.goal_id!==undefined?{goal_id:input.goal_id||null}:{}),...(input.default_penalty_id!==undefined?{default_penalty_id:input.default_penalty_id||null}:{})};
 if(input.id){const {error}=await supabase.from('habits').update(row).eq('id',input.id).eq('user_id',user.id);if(error)throw new Error(error.message);}else{const {error}=await supabase.from('habits').insert(row);if(error)throw new Error(error.message);} revalidatePath('/habits');revalidatePath('/');
}
export async function loadDailyQuestPreset(){const {supabase,user}=await actor();const presets=[['Push-ups','50 Push-ups'],['Sit-ups','50 Sit-ups'],['Squats','50 Squats'],['Reading','30 mins']];const {data:existing,error:readError}=await supabase.from('habits').select('name').eq('user_id',user.id);if(readError)throw new Error(readError.message);const names=new Set((existing??[]).map((row:any)=>row.name.toLowerCase()));const rows=presets.filter(([name])=>!names.has(name.toLowerCase())).map(([name,target_reps])=>({user_id:user.id,name,category:'do',is_daily_quest:true,target_reps,xp_reward:25,coin_reward:10}));if(rows.length){const {error}=await supabase.from('habits').insert(rows);if(error)throw new Error(error.message);}revalidatePath('/habits');revalidatePath('/');return rows.length;}export async function setHabitActive(id:string,active:boolean){const {supabase,user}=await actor();const {error}=await supabase.from('habits').update({is_active:active}).eq('id',id).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/habits');revalidatePath('/');}
export async function deleteHabit(id: string) {
  const { supabase, user } = await actor();
  // habit_logs.habit_id cascades in the same transaction (001_init.sql).
  const { data, error } = await supabase
    .from('habits')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)
    .select('id')
    .maybeSingle();

  if (error) return { error: 'Could not delete this quest. Please try again.' };
  if (!data) return { error: 'Quest unavailable. Refresh the page to update your list.' };
  revalidatePath('/habits');
  revalidatePath('/');
  return { error: null };
}
export async function setHabitStatus(id:string,next:'done'|'relapsed'|null){
 const {supabase,user}=await actor();const today=localDate();
 const [{data:habit,error:he},{data:log,error:le},{data:profile,error:pe}]=await Promise.all([
  supabase.from('habits').select('id,name,category,xp_reward,coin_reward,is_active,default_penalty_id').eq('id',id).eq('user_id',user.id).single(),
  supabase.from('habit_logs').select('id,status,log_date').eq('habit_id',id).eq('user_id',user.id).eq('log_date',today).maybeSingle(),
  supabase.from('profiles').select('total_xp,level,coins,current_streak,longest_streak,last_evaluated_date').eq('user_id',user.id).single()]);
 if(he||!habit)throw new Error(he?.message||'Habit not found.');if(le)throw new Error(le.message);if(pe||!profile)throw new Error(pe?.message||'Profile not found.');
 if(!habit.is_active)throw new Error('Archived habits cannot be logged.');if(habit.category==='do'&&next==='relapsed')throw new Error('Do habits can only be completed or undone.');
 const old=log?.status==='done'?'done':log?.status==='relapsed'?'relapsed':null;if(old===next){if(next==='relapsed')await createRelapsePenalty(id,today);return;}
 if(next===null){const {error}=await supabase.from('habit_logs').delete().eq('id',log!.id).eq('user_id',user.id);if(error)throw new Error(error.message);}
 else {const {error}=await supabase.from('habit_logs').upsert({user_id:user.id,habit_id:id,log_date:today,status:next},{onConflict:'habit_id,log_date'});if(error)throw new Error(error.message);}
 if(next==='relapsed')await createRelapsePenalty(id,today);
 const previous=habitAward(old,habit.xp_reward,habit.coin_reward),current=habitAward(next,habit.xp_reward,habit.coin_reward);const dx=current.xp-previous.xp,dc=current.coins-previous.coins;const total=Math.max(0,profile.total_xp+dx),coins=Math.max(0,profile.coins+dc),level=levelForXp(total);
 const [{data:doneLogs,error:se},{data:penaltyDates,error:pe2}]=await Promise.all([supabase.from('habit_logs').select('log_date').eq('user_id',user.id).eq('status','done').gte('log_date',dateOffset(366)),supabase.from('user_penalties').select('source_date').eq('user_id',user.id).gte('source_date',dateOffset(366))]);if(se)throw new Error(se.message);if(pe2)throw new Error(pe2.message);const streakResult=streakFromDates((doneLogs??[]).map((x:{log_date:string})=>x.log_date),today,(penaltyDates??[]).map((x:{source_date:string})=>x.source_date));const streak=streakResult.current;
 const {error:up}=await supabase.from('profiles').update({total_xp:total,level,coins,current_streak:streak,longest_streak:Math.max(profile.longest_streak,streak),updated_at:new Date().toISOString()}).eq('user_id',user.id);if(up)throw new Error(up.message);
 const {error:ev}=await supabase.from('xp_events').insert({user_id:user.id,event_date:today,delta_xp:dx,delta_coins:dc,reason:`${habit.name}: ${next??'undone'}`});if(ev)throw new Error(ev.message);
 revalidatePath('/habits');revalidatePath('/');revalidatePath('/rewards');return {leveledUp:level>profile.level,level};
}
export async function getHabitData(){const {supabase,user}=await actor();const today=localDate();const start=dateOffset(29);const [{data:habits,error:he},{data:logs,error:le},{data:penaltyTemplates,error:pe},{data:goals,error:ge}]=await Promise.all([supabase.from('habits').select('id,user_id,name,category,xp_reward,coin_reward,is_active,goal_id,default_penalty_id,is_daily_quest,target_reps,custom_penalty').eq('user_id',user.id).order('created_at'),supabase.from('habit_logs').select('habit_id,log_date,status').eq('user_id',user.id).gte('log_date',start).lte('log_date',today),supabase.from('penalty_templates').select('id,title,severity,applies_to').eq('user_id',user.id).order('title'),supabase.from('goals').select('id,title,status').eq('user_id',user.id).in('status',['active','paused']).order('title')]);if(he)throw new Error(he.message);if(le)throw new Error(le.message);if(pe)throw new Error(pe.message);if(ge)throw new Error(ge.message);return {habits:habits??[],logs:logs??[],penaltyTemplates:penaltyTemplates??[],goals:goals??[],today};}












