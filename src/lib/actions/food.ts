'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';import {createClient} from '@/lib/supabase/server';import {dateOffset,localDate} from '@/lib/dates';
const meals=['breakfast','lunch','dinner','snack'] as const;const categories=['healthy','medium','junk'] as const;const modes=['cut','bulk'] as const;
type Meal=typeof meals[number];type Category=typeof categories[number];type Mode=typeof modes[number];
async function actor(){const supabase=await createClient();const {data:{user},error}=await supabase.auth.getUser();if(error||!user)redirect('/login');return{supabase,user};}
function validDate(value:string){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(`${value}T00:00:00Z`))&&new Date(`${value}T00:00:00Z`).toISOString().slice(0,10)===value;}
function foodFields(input:{log_date?:string;meal_slot:Meal;food_name:string;calories:number;category:Category}){const date=input.log_date||localDate(),name=input.food_name.trim();if(!validDate(date))throw new Error('Choose a valid date.');if(!meals.includes(input.meal_slot))throw new Error('Choose a valid meal.');if(!categories.includes(input.category))throw new Error('Choose a valid food category.');if(!name)throw new Error('Food name is required.');if(!Number.isInteger(input.calories)||input.calories<0)throw new Error('Calories must be a non-negative whole number.');return{log_date:date,meal_slot:input.meal_slot,food_name:name,calories:input.calories,category:input.category};}
export async function addFoodLog(input:{log_date:string;meal_slot:Meal;food_name:string;calories:number;category:Category}){const{supabase,user}=await actor();const fields=foodFields(input);const {error}=await supabase.from('food_logs').insert({user_id:user.id,...fields});if(error)throw new Error(error.message);revalidatePath('/food');revalidatePath('/');}
export async function updateFoodLog(id:string,updates:Partial<{log_date:string;meal_slot:Meal;food_name:string;calories:number;category:Category}>){const{supabase,user}=await actor();const {data:existing,error:readError}=await supabase.from('food_logs').select('log_date,meal_slot,food_name,calories,category').eq('id',id).eq('user_id',user.id).single();if(readError||!existing)throw new Error(readError?.message??'Food entry not found.');const fields=foodFields({...existing,...updates});const {error}=await supabase.from('food_logs').update(fields).eq('id',id).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/food');revalidatePath('/');}
export async function deleteFoodLog(id:string){const{supabase,user}=await actor();const {error}=await supabase.from('food_logs').delete().eq('id',id).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/food');revalidatePath('/');}
export async function updateNutritionSettings(input:{nutrition_mode:Mode;daily_calorie_target:number}){const{supabase,user}=await actor();if(!modes.includes(input.nutrition_mode))throw new Error('Choose cut or bulk mode.');if(!Number.isInteger(input.daily_calorie_target)||input.daily_calorie_target<=0)throw new Error('Daily calorie target must be a positive whole number.');const {error}=await supabase.from('profiles').update({nutrition_mode:input.nutrition_mode,daily_calorie_target:input.daily_calorie_target,updated_at:new Date().toISOString()}).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/food');revalidatePath('/settings');revalidatePath('/');}
export async function updateDisplayName(displayName:string){const{supabase,user}=await actor();const name=displayName.trim();if(name.length>80)throw new Error('Display name must be 80 characters or fewer.');const {error}=await supabase.from('profiles').update({display_name:name||null,updated_at:new Date().toISOString()}).eq('user_id',user.id);if(error)throw new Error(error.message);revalidatePath('/settings');}
export async function getFoodData(logDate=localDate()){
 const{supabase,user}=await actor();
 if(!validDate(logDate))throw new Error('Choose a valid date.');
 const start=dateOffset(6,new Date(`${logDate}T12:00:00`));
 const [{data:logs,error:le},{data:profile,error:pe},{data:history,error:he}]=await Promise.all([
  supabase.from('food_logs').select('id,user_id,log_date,meal_slot,food_name,calories,category,created_at').eq('user_id',user.id).eq('log_date',logDate).order('created_at',{ascending:true}),
  supabase.from('profiles').select('nutrition_mode,daily_calorie_target').eq('user_id',user.id).single(),
  supabase.from('food_logs').select('log_date,meal_slot,calories,category').eq('user_id',user.id).gte('log_date',start).lte('log_date',logDate),
 ]);
 if(le)throw new Error(le.message);if(pe||!profile)throw new Error(pe?.message??'Profile not found.');if(he)throw new Error(he.message);
 return{logs:logs??[],profile,logDate,history:history??[]};
}
export async function getNutritionSettings(){const{supabase,user}=await actor();const {data,error}=await supabase.from('profiles').select('display_name,nutrition_mode,daily_calorie_target').eq('user_id',user.id).single();if(error||!data)throw new Error(error?.message??'Profile not found.');return data;}




