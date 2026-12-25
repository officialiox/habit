'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Clock3, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { setHabitStatus } from '@/lib/actions/habits';
import './daily-quest.css';

type Quest = {
  id: string;
  name: string;
  category: 'do' | 'dont';
  xp_reward: number;
  coin_reward: number;
  is_daily_quest: boolean;
  target_reps: string | null;
};

type DailyQuestProps = {
  habits: Quest[];
  logs: { habit_id: string; log_date: string; status: string }[];
  today: string;
};

type Change = { id: string; status: 'done' | 'relapsed' | null };

function MidnightCountdown() {
  const router = useRouter();
  const [time, setTime] = useState('--:--:--');

  useEffect(() => {
    let midnight = new Date().setHours(24, 0, 0, 0);
    function tick() {
      const now = new Date();
      if (now.getTime() >= midnight) {
        midnight = new Date(now.getTime()).setHours(24, 0, 0, 0);
        router.refresh();
      }
      const seconds = Math.floor((midnight - now.getTime()) / 1000);
      setTime([Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map(n => String(n).padStart(2, '0')).join(':'));
    }
    tick();
    const clock = window.setInterval(tick, 1000);
    return () => window.clearInterval(clock);
  }, [router]);

  return (
    <span className="quest-clock" role="timer">
      <Clock3 aria-hidden="true" /> <span>{time}</span> REMAINING
    </span>
  );
}

export function DailyQuest({ habits, logs, today }: DailyQuestProps) {
  const [pending, setPending] = useState<Change | null>(null);
  const [error, setError] = useState(false);
  const [level, setLevel] = useState<number | null>(null);
  const [burst, setBurst] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const mandatory = habits.filter(h => h.is_daily_quest);
  const longList = mandatory.length > 1 || ['do','dont'].some(category =>
    habits.filter(h => !h.is_daily_quest && h.category === category).length > 2);
  const statuses = new Map(logs.filter(l => l.log_date === today).map(l => [l.habit_id, l.status]));
  if (pending) statuses.set(pending.id, pending.status ?? '');
  const completed = habits.filter(h => statuses.get(h.id) === 'done').length;

  useEffect(() => {
    if (!level) return;
    const timeout = window.setTimeout(() => setLevel(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [level]);

  async function change(id: string, status: Change['status']) {
    setBurst(status === 'done' ? id : null);
    setPending({ id, status });
    setError(false);
    try {
      const result = await setHabitStatus(id, status);
      if (result?.leveledUp) setLevel(result.level);
    } catch {
      setError(true);
    } finally {
      setPending(null);
    }
  }

  function questRow(habit: Quest) {
    const done = statuses.get(habit.id) === 'done';
    const relapsed = statuses.get(habit.id) === 'relapsed';
    const avoid = habit.category === 'dont';
    const label = (done ? 'Undo ' : avoid ? 'Mark safe: ' : 'Complete ') + habit.name;
    return (
      <div className="quest-line" key={habit.id}>
        <button
          type="button" className="quest-check" disabled={!!pending}
          aria-label={label} data-burst={burst === habit.id} aria-pressed={done} data-avoid={avoid} data-relapsed={relapsed}
          title={habit.target_reps ? habit.name + ' · ' + habit.target_reps : label}
          onClick={() => change(habit.id, done ? null : 'done')}
        >
          <span className="quest-box" aria-hidden="true">{done ? <Check /> : relapsed ? <X /> : null}</span>
          <span>{habit.name}</span>
        </button>
        {avoid && (
          <button
            type="button" className="quest-relapse" disabled={!!pending} aria-pressed={relapsed}
            aria-label={(relapsed ? 'Undo relapse: ' : 'Mark relapse: ') + habit.name}
            onClick={() => change(habit.id, relapsed ? null : 'relapsed')}
          >
            {relapsed ? 'Relapsed' : 'Relapse'}
          </button>
        )}
        {(!avoid || habit.is_daily_quest) && <span className="quest-xp">+{habit.xp_reward} XP</span>}
        {habit.is_daily_quest && (
          <span className="quest-coins">
            <span className="monarch-coin" aria-hidden="true" />
            +{habit.coin_reward}<span className="sr-only"> coins</span>
          </span>
        )}
      </div>
    );
  }

  return (
    <section className="monarch-panel daily-quests" aria-labelledby="daily-quest-title">
      <span className="monarch-corners" aria-hidden="true" />
      <header className="quest-heading">
        <Link href="/habits" title="Manage habits">
          <p className="monarch-kicker">[DAILY QUEST]</p>
          <h2 id="daily-quest-title" className="monarch-title">TODAY</h2>
        </Link>
        <span className="monarch-badge" aria-live="polite">{completed} / {habits.length} COMPLETE</span>
      </header>
      {error && <p className="quest-feedback" role="alert">Could not update this quest. Please try again.</p>}
      {level && <p className="quest-feedback" role="status">Level up · Level {level}</p>}
      <div className="quest-mandatory">
        <div className="quest-strip">
          <h3>MANDATORY</h3>
          <MidnightCountdown />
        </div>
        {mandatory.length ? (expanded ? mandatory : mandatory.slice(0,1)).map(questRow) : (
          <Link className="quest-empty" href="/habits"><Plus size={16} aria-hidden/>Add mandatory quest</Link>
        )}
      </div>
      <div className="quest-groups">
        {(['do', 'dont'] as const).map(category => {
          const group = habits.filter(h => !h.is_daily_quest && h.category === category);
          return (
            <section className="quest-group" key={category}>
              <h3>{category === 'do' ? 'TO DO' : 'NOT TO DO'}</h3>
              {group.length ? (expanded ? group : group.slice(0,2)).map(questRow) : <Link className="quest-empty" href="/habits"><Plus size={16} aria-hidden/>Add quest</Link>}
            </section>
          );
        })}
      </div>
      {longList && <button className="view-quests" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Show fewer" : "View all quests"}
      </button>}
    </section>
  );
}
