'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {createClient} from '@/lib/supabase/server';
import {dateOffset,localDate} from '@/lib/dates';
import {evaluateCalories} from '@/lib/progression';

const severities=['light','medium','heavy'] as const;
const reasons=['habit_miss','habit_relapse','calorie_cut_over','calorie_bulk_under','any'] as const;
type Severity=typeof severities[number];type Applies=typeof reasons[number];
async function actor(){const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)redirect('/login');return{supabase,user};}
function clean(value:unknown){return typeof value==='string'?value.trim():'';}
async function matchingTemplate(supabase:any,userId:string,reason:Applies,preferredId?:string|null){if(preferredId){const {data,error}=await supabase.from('penalty_templates').select('id,title,severity,applies_to').eq('id',preferredId).eq('user_id',userId).maybeSingle();if(error)throw new Error(error.message);if(data)return data;}const {data,error}=await supabase.from('penalty_templates').select('id,title,severity,applies_to').eq('user_id',userId).in('applies_to',[reason,'any']).order('created_at',{ascending:true});if(error)throw new Error(error.message);return (data??[]).find((item:any)=>item.applies_to===reason)??(data??[]).find((item:any)=>item.applies_to==='any')??null;}
type PenaltyHabit = {
  id: string;
  name: string;
  default_penalty_id: string | null;
  custom_penalty: string | null;
};

async function createDebt(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string,
  sourceType: string, sourceDate: string, fallbackTitle: string,
  reason: Applies, preferredId?: string | null, customTitle?: string
) {
  const template = customTitle ? null : await matchingTemplate(supabase, userId, reason, preferredId);
  const {error} = await supabase.from('user_penalties').upsert({
    user_id: userId, template_id: template?.id ?? null,
    title: customTitle ?? template?.title ?? fallbackTitle,
    source_type: sourceType, source_date: sourceDate, status: 'pending', completed_at: null,
  }, {onConflict:'user_id,source_type,source_date', ignoreDuplicates:true});
  if (error) throw new Error(error.message);
}

async function assignHabitDebt(
  supabase: Awaited<ReturnType<typeof createClient>>, userId: string, habit: PenaltyHabit,
  date: string, reason: 'habit_miss' | 'habit_relapse'
) {
  const missed = reason === 'habit_miss';
  const custom = clean(habit.custom_penalty);
  const title = custom ? custom + ' (' + (missed ? 'Missed: ' : 'Broken: ') + habit.name + ')' : undefined;
  const fallback = (missed ? 'Missed TO DO: ' : 'Broken NOT TO DO: ') + habit.name;
  await createDebt(supabase, userId, reason + ':' + habit.id, date, fallback, reason, habit.default_penalty_id, title);
}

export async function createRelapsePenalty(habitId: string, sourceDate = localDate()) {
  const {supabase, user} = await actor();
  const {data: habit, error} = await supabase.from('habits')
    .select('id,name,default_penalty_id,custom_penalty')
    .eq('user_id', user.id).eq('id', habitId).eq('category','dont').single();
  if (error || !habit) throw new Error(error?.message ?? 'Habit not found.');
  await assignHabitDebt(supabase, user.id, habit, sourceDate, 'habit_relapse');
  revalidatePath('/penalties');
  revalidatePath('/');
}
export async function savePenaltyTemplate(input:{id?:string;title:string;description?:string;severity:Severity;applies_to:Applies}){const{supabase,user}=await actor();const title=clean(input.title);if(!title)throw new Error('Penalty title is required.');if(!severities.includes(input.severity)||!reasons.includes(input.applies_to))throw new Error('Select a valid severity and trigger.');const row={user_id:user.id,title,description:clean(input.description),severity:input.severity,applies_to:input.applies_to};if(input.id){const {error}=await supabase.from('penalty_templates').update(row).eq('id',input.id).eq('user_id',user.id);if(error)throw new Error(error.message);}else{const {error}=await supabase.from('penalty_templates').insert(row);if(error)throw new Error(error.message);}revalidatePath('/penalties');revalidatePath('/habits');}
export async function deletePenaltyTemplate(id:string){const{supabase,user}=await actor();const {error}=await supabase.from('penalty_templates').delete().eq('id',id).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/penalties');revalidatePath('/habits');}
export async function completePenalty(id:string){const{supabase,user}=await actor();const {data,error}=await supabase.from('user_penalties').update({status:'completed',completed_at:new Date().toISOString()}).eq('id',id).eq('user_id',user.id).eq('status','pending').select('id').maybeSingle();if(error)throw new Error(error.message);if(!data)throw new Error('Penalty not found or already completed.');revalidatePath('/penalties');revalidatePath('/');}
export async function evaluatePreviousDay(){const{supabase,user}=await actor();const yesterday=dateOffset(1);const {data:profile,error:pe}=await supabase.from('profiles').select('user_id,nutrition_mode,daily_calorie_target,last_evaluated_date,current_streak').eq('user_id',user.id).single();if(pe||!profile)throw new Error(pe?.message??'Profile not found.');if(profile.last_evaluated_date&&profile.last_evaluated_date>=yesterday)return{evaluated:false,penalties:0,date:yesterday};
 const [{data:habits,error:he},{data:logs,error:le},{data:foods,error:fe}]=await Promise.all([
  supabase.from('habits').select('id,name,default_penalty_id,custom_penalty').eq('user_id',user.id).eq('is_active',true).eq('category','do'),
  supabase.from('habit_logs').select('habit_id,status').eq('user_id',user.id).eq('log_date',yesterday),
  supabase.from('food_logs').select('calories').eq('user_id',user.id).eq('log_date',yesterday)]);
 if(he)throw new Error(he.message);if(le)throw new Error(le.message);if(fe)throw new Error(fe.message);
 let triggered=0;const done=new Set((logs??[]).filter((row:any)=>row.status==='done').map((row:any)=>row.habit_id));
 for(const habit of habits??[])if(!done.has(habit.id)){await assignHabitDebt(supabase,user.id,habit,yesterday,'habit_miss');triggered++;}
 const calories=(foods??[]).reduce((sum:number,row:any)=>sum+row.calories,0);const calorieResult=evaluateCalories(profile.nutrition_mode,calories,profile.daily_calorie_target);
 if(calorieResult.penaltyReason){await createDebt(supabase,user.id,`calorie:${calorieResult.penaltyReason}`,yesterday,calorieResult.penaltyReason==='calorie_cut_over'?'Calorie target exceeded':'Calorie target not reached',calorieResult.penaltyReason);triggered++;}
 const patch={last_evaluated_date:yesterday,...(triggered?{current_streak:0}:{}),updated_at:new Date().toISOString()};let changed:any;
 if(profile.last_evaluated_date===null){const result=await supabase.from('profiles').update(patch).eq('user_id',user.id).is('last_evaluated_date',null).select('user_id').maybeSingle();if(result.error)throw new Error(result.error.message);changed=result.data;}
 else{const result=await supabase.from('profiles').update(patch).eq('user_id',user.id).eq('last_evaluated_date',profile.last_evaluated_date).select('user_id').maybeSingle();if(result.error)throw new Error(result.error.message);changed=result.data;}
 if(!changed)return{evaluated:false,penalties:0,date:yesterday};
 if(triggered){const {error}=await supabase.from('xp_events').insert({user_id:user.id,event_date:yesterday,delta_xp:0,delta_coins:0,reason:`Daily penalty evaluation: ${triggered} debt${triggered===1?'':'s'} assigned`});if(error)throw new Error(error.message);}
 revalidatePath('/');revalidatePath('/penalties');return{evaluated:true,penalties:triggered,date:yesterday};}
export async function updateHabitPenalty(habitId: string, customPenalty: string) {
  const {supabase, user} = await actor();
  if (!clean(habitId) || typeof customPenalty !== 'string') {
    return {error: 'Invalid habit or penalty.'};
  }
  const {data, error} = await supabase.from('habits')
    .update({custom_penalty: customPenalty.trim() || null})
    .eq('user_id', user.id).eq('id', habitId).eq('is_active', true)
    .select('id').maybeSingle();
  if (error) return {error: 'Could not save this penalty. Please try again.'};
  if (!data) return {error: 'Active habit not found. Refresh and try again.'};
  revalidatePath('/penalties');
  revalidatePath('/habits');
  return {error: null};
}

export async function getPenaltyData(){
 const{supabase,user}=await actor();
 try{
  const [{data:penalties,error:pe},{data:templates,error:te},{data:profile,error:pro},{data:habits,error:he}]=await Promise.all([
   supabase.from('user_penalties').select('id,user_id,template_id,title,source_type,source_date,status,completed_at,created_at').eq('user_id',user.id).order('source_date',{ascending:false}),
   supabase.from('penalty_templates').select('id,user_id,title,description,severity,applies_to,created_at').eq('user_id',user.id).order('created_at',{ascending:false}),
   supabase.from('profiles').select('last_evaluated_date').eq('user_id',user.id).single(),
   supabase.from('habits').select('id,name,category,custom_penalty').eq('user_id',user.id).eq('is_active',true).order('name'),
  ]);
  const queryError=pe??te??pro??he;
  if(queryError)return{habits:[],penalties:[],templates:[],lastEvaluatedDate:null,error:queryError.message};
  if(!profile)return{habits:[],penalties:[],templates:[],lastEvaluatedDate:null,error:'Profile not found.'};
  return{habits:habits??[],penalties:penalties??[],templates:templates??[],lastEvaluatedDate:profile.last_evaluated_date,error:null};
 }catch(error){return{habits:[],penalties:[],templates:[],lastEvaluatedDate:null,error:error instanceof Error?error.message:'Could not load penalty data.'};}
}
export async function getPenaltyTemplateOptions(){const{supabase,user}=await actor();const {data,error}=await supabase.from('penalty_templates').select('id,title,severity,applies_to').eq('user_id',user.id).order('title');if(error)throw new Error(error.message);return data??[];}



