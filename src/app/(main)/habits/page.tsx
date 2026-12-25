import { getHabitData } from '@/lib/actions/habits';
import { HabitWorkspace } from '@/components/habit-workspace';

export default async function HabitsPage() {
  const data = await getHabitData();
  return (
    <div className="mx-auto max-w-6xl pb-20">
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold tracking-tight">Your habits</h1>
        <time className="text-xs tabular-nums text-[#B89ADC]">{data.today}</time>
      </header>
      <HabitWorkspace {...data} />
    </div>
  );
}
