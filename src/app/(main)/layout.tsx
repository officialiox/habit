import {redirect} from 'next/navigation';
import {Shell} from '@/components/shell';import {createClient} from '@/lib/supabase/server';
export default async function MainLayout({children}:{children:React.ReactNode}){const supabase=await createClient();const {data:{user}}=await supabase.auth.getUser();if(!user)redirect('/login');const {data}=await supabase.from('profiles').select('level,total_xp,coins,current_streak').eq('user_id',user.id).single();const {count}=await supabase.from('user_penalties').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('status','pending');return <Shell status={data} pendingCount={count??0}>{children}</Shell>}

