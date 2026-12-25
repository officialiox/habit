import { redirect } from 'next/navigation';
import { BookletWorkspace } from '@/components/booklet-workspace';
import { getAgreementData } from '@/lib/actions/agreements';
import { rankTitle } from '@/lib/progression';
import { createClient } from '@/lib/supabase/server';
import './passport.css';

type Client = Awaited<ReturnType<typeof createClient>>;

// Read date columns only. Page through busy years so the API row limit
// cannot hide later months. A missing result is distinct from no activity.
async function activityMonths(client: Client, userId: string, year: number,
  table: 'habit_logs' | 'xp_events') {
  const date = table === 'habit_logs' ? 'log_date' : 'event_date';
  const fields = table === 'habit_logs' ? 'day:log_date' : 'day:event_date';
  const months = new Set<number>();
  let offset = 0;
  while (months.size < 12) {
    const { data, error, count } = await client.from(table)
      .select(fields, { count: 'exact' }).eq('user_id', userId)
      .gte(date, year + '-01-01').lt(date, (year + 1) + '-01-01')
      .order(date).order('id').range(offset, offset + 999);
    if (error) return null;
    if (!data.length) break;
    for (const { day } of data) {
      months.add(Number(day.slice(5, 7)));
    }
    offset += data.length;
    if (count !== null && offset >= count) break;
  }
  return Array.from(months);
}

export default async function BookletPage() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect('/login');
  const year = new Date().getFullYear();
  const totals = { count: 'exact', head: true } as const;
  const [pages, profile, logs, events, completed, cleared, claimed] = await Promise.all([
    getAgreementData(),
    client.from('profiles').select('display_name,level,total_xp,current_streak').eq('user_id', user.id).single(),
    activityMonths(client, user.id, year, 'habit_logs'),
    activityMonths(client, user.id, year, 'xp_events'),
    client.from('habit_logs').select('id', totals).eq('user_id', user.id).eq('status', 'done'),
    client.from('user_penalties').select('id', totals).eq('user_id', user.id).eq('status', 'completed'),
    client.from('rewards').select('id', totals).eq('user_id', user.id).eq('is_claimed', true),
  ]);
  const player = profile.data;
  const displayName = player?.display_name?.trim() || user.user_metadata?.display_name;
  return <BookletWorkspace pages={pages} passport={{
    year,
    name: typeof displayName === 'string' && displayName.trim() ? displayName.trim() : 'Hunter',
    level: player?.level ?? null,
    rank: player ? rankTitle(player.level) : '—',
    streak: player?.current_streak ?? null,
    xp: player?.total_xp ?? null,
    months: Array.from(new Set([...(logs ?? []), ...(events ?? [])])),
    incomplete: !logs || !events,
    completed: completed.count, cleared: cleared.count, claimed: claimed.count,
  }} />;
}
