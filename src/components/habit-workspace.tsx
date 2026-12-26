'use client';
import { FormModal } from './form-modal';


import { useEffect, useState, type FormEvent } from 'react';
import { Archive, ArchiveRestore, Check, History, Pencil, Plus, Trash2, X } from 'lucide-react';
import { saveHabit, setHabitActive, deleteHabit, setHabitStatus } from '@/lib/actions/habits';
import { dateOffset } from '@/lib/dates';
import { SystemPanel } from '@/components/system-panel';

export type HabitRow = {
  id: string;
  name: string;
  category: 'do' | 'dont';
  xp_reward: number;
  coin_reward: number;
  is_active: boolean;
  target_reps: string | null;
  is_daily_quest: boolean;
  goal_id: string | null;
  default_penalty_id: string | null;
  custom_penalty: string | null;
};

type Options = {
  penaltyTemplates: {id: string; title: string; severity: string}[];
  goals: {id: string; title: string; status: string}[];
};
type WorkspaceProps = Options & {
  habits: HabitRow[];
  logs: {habit_id: string; log_date: string; status: string}[];
  today: string;
};

const iconButton = 'inline-flex h-8 min-w-8 items-center justify-center rounded-md border border-[#3E1F5E] bg-[#110A1A] text-[#D6C1E8] transition-colors hover:border-[#9A6BCC] hover:text-white disabled:opacity-50';
const primary = 'inline-flex items-center justify-center gap-2 rounded-md bg-[#7B4DB5] px-3 py-2 text-sm font-semibold text-white hover:bg-[#674099] disabled:opacity-50';
const field = 'mt-1 block w-full rounded-md border border-[#3E1F5E] bg-[#07050C] p-2.5 text-sm text-[#FAF5FF] focus:border-[#9A6BCC]';

function ErrorBanner({ message }: {message: string}) {
  return <p role="alert" className="mt-2 rounded-md border border-rose-500/50 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{message}</p>;
}

export function AddQuestButton({ goals, penaltyTemplates }: Options) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="monarch-button add-quest" onClick={() => setOpen(true)}>
        <Plus aria-hidden="true" /> Add Quest
      </button>
      {open && <QuestEditor habit={null} goals={goals} penaltyTemplates={penaltyTemplates} close={() => setOpen(false)} />}
    </>
  );
}

function QuestEditor({ habit, goals, penaltyTemplates, close }: Options & {
  habit: HabitRow | null;
  close: () => void;
}) {

  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);


  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSaving(true);
    setError('');
    try {
      await saveHabit({
        id: habit?.id,
        name: String(form.get('name')),
        category: form.get('category') as HabitRow['category'],
        target_reps: String(form.get('target_reps') || '').trim() || null,
        is_daily_quest: form.has('is_daily_quest'),
        goal_id: String(form.get('goal_id') || '') || null,
        default_penalty_id: String(form.get('default_penalty_id') || '') || null,
        custom_penalty: String(form.get('custom_penalty') || '').trim() || null,
        xp_reward: Number(form.get('xp_reward')),
        coin_reward: Number(form.get('coin_reward')),
      });
      close();
    } catch {
      setError('Could not save this quest. Check the fields and try again.');
      setSaving(false);
    }
  }

  return (
    <FormModal labelledBy="quest-heading" busy={saving} onClose={close}>
      <form onSubmit={submit} className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 id="quest-heading" className="text-xl font-bold">{habit ? 'Edit quest' : 'Add quest'}</h2>
          <button type="button" className={iconButton} aria-label="Close" onClick={close} disabled={saving}><X size={16}/></button>
        </div>
        <fieldset disabled={saving} className="grid min-w-0 gap-3 text-xs text-[#D6C1E8]">
          <label>Name<input autoFocus required pattern=".*\S.*" name="name" defaultValue={habit?.name} className={field}/></label>
          <label>Category<select name="category" defaultValue={habit?.category ?? 'do'} className={field}>
            <option value="do">To do</option><option value="dont">Not to do</option>
          </select></label>
          <label>Target / Reps (optional)<input name="target_reps" defaultValue={habit?.target_reps ?? ''} placeholder="e.g. 15 minutes" className={field}/></label>
          <label className="flex items-center gap-2"><input type="checkbox" name="is_daily_quest" defaultChecked={habit?.is_daily_quest} className="size-4 accent-[#7B4DB5]"/>Mandatory Daily Quest</label>
          <label>Linked goal<select name="goal_id" defaultValue={habit?.goal_id ?? ''} className={field}>
            <option value="">No linked goal</option>
            {habit?.goal_id && !goals.some(g => g.id === habit.goal_id) && <option value={habit.goal_id}>Keep linked goal</option>}
            {goals.map(g => <option key={g.id} value={g.id}>{g.title}{g.status === 'paused' ? ' · Paused' : ''}</option>)}
          </select></label>
          <label>Custom Penalty (if missed / broken)
            <input name="custom_penalty" defaultValue={habit?.custom_penalty ?? ''} placeholder="e.g. 25 extra push-ups" className={field}/>
          </label>
          <label>Fallback penalty template (optional)<select name="default_penalty_id" defaultValue={habit?.default_penalty_id ?? ''} className={field}>
            <option value="">Choose fallback by trigger</option>
            {penaltyTemplates.map(p => <option key={p.id} value={p.id}>{p.title} · {p.severity}</option>)}
          </select></label>
          <div className="grid grid-cols-2 gap-3">
            <label>XP reward<input type="number" min="0" name="xp_reward" defaultValue={habit?.xp_reward ?? 25} className={field}/></label>
            <label>Coin reward<input type="number" min="0" name="coin_reward" defaultValue={habit?.coin_reward ?? 10} className={field}/></label>
          </div>
        </fieldset>
        {error && <ErrorBanner message={error}/>}
        <div className="flex justify-end gap-3">
          <button type="button" disabled={saving} onClick={close} className="px-3 text-sm text-[#D6C1E8]">Cancel</button>
          <button disabled={saving} className={primary}>{saving ? 'Saving…' : 'Save quest'}</button>
        </div>
      </form>
    </FormModal>
  );
}

function QuestRow({ habit, days, statuses, edit, onLevel }: {
  habit: HabitRow;
  days: string[];
  statuses: Map<string, string>;
  edit: () => void;
  onLevel: (level: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = statuses.get(days[days.length - 1]);
  const done = current === 'done';
  const relapsed = current === 'relapsed';
  const archiveLabel = habit.is_active ? 'Archive' : 'Restore';
  const ArchiveIcon = habit.is_active ? Archive : ArchiveRestore;
  const historyId = 'history-' + habit.id;

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }

  const [burst, setBurst] = useState(false);

  function log(status: 'done' | 'relapsed') {
    void run(async () => {
      setBurst(status === 'done' && current !== status);
      const result = await setHabitStatus(habit.id, current === status ? null : status);
      if (result?.leveledUp) onLevel(result.level);
    }, 'Could not update this quest. Please try again.');
  }

  function remove() {
    void run(async () => {
      const result = await deleteHabit(habit.id);
      if (result.error) setError(result.error);
    }, 'Could not confirm deletion. Refresh to check the quest before retrying.');
  }

  return (
    <article aria-label={habit.name} aria-busy={busy}
      className="rounded-lg border border-[#3E1F5E] bg-[#0B0612] p-2.5 transition-colors hover:border-[#7B4DB5] focus-within:border-[#9A6BCC]">
      <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
        <div className="flex min-w-0 flex-1 basis-full items-center gap-3 sm:basis-0">
          {!habit.is_active ? <Archive size={17} className="shrink-0 text-[#B89ADC]"/> : habit.category === 'do' ? (
            <button data-burst={burst} aria-pressed={done} aria-label={(done ? 'Undo ' : 'Complete ') + habit.name} disabled={busy || confirming}
              onClick={() => log('done')}
              className={'grid size-8 shrink-0 place-items-center rounded-md border ' + (done ? 'border-emerald-500 bg-emerald-500 text-[#07050C]' : 'border-[#7B4DB5] text-[#B89ADC] hover:border-[#D6C1E8]')}>
              <Check size={17} strokeWidth={2.5}/>
            </button>
          ) : (
            <div className="grid shrink-0 gap-1 text-[10px] font-bold">
              <button data-burst={burst} aria-pressed={done} disabled={busy || confirming} onClick={() => log('done')}
                className={'rounded border px-2 py-1 ' + (done ? 'border-emerald-500 bg-emerald-500 text-[#07050C]' : 'border-[#3E1F5E] text-[#D6C1E8] hover:border-emerald-500')}>SAFE</button>
              <button aria-pressed={relapsed} disabled={busy || confirming} onClick={() => log('relapsed')}
                className={'rounded border px-2 py-1 ' + (relapsed ? 'border-rose-500 bg-rose-500/20 text-rose-200' : 'border-[#3E1F5E] text-[#D6C1E8] hover:border-rose-500')}>RELAPSE</button>
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className={'break-words text-sm font-semibold [overflow-wrap:anywhere] ' + (done ? 'text-emerald-400' : 'text-[#FAF5FF]')}>{habit.name}</h3>
              {habit.target_reps && <span title={habit.target_reps} className="max-w-full truncate rounded bg-[#3E1F5E]/60 px-1.5 py-0.5 text-[11px] text-[#D6C1E8]">{habit.target_reps}</span>}
            </div>
            {habit.custom_penalty && (
              <p className="mt-1 w-fit rounded border border-rose-500/20 bg-rose-500/10 px-2 py-0.5 text-xs text-rose-300 [overflow-wrap:anywhere]">
                Penalty: {habit.custom_penalty}
              </p>
            )}
            <p className="mt-1 text-xs tabular-nums text-[#B89ADC]">+{habit.xp_reward} XP · +{habit.coin_reward} coins</p>
          </div>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <button title="Edit" aria-label={'Edit ' + habit.name} disabled={busy || confirming} onClick={edit} className={iconButton}><Pencil size={15}/></button>
          <button title={archiveLabel} aria-label={archiveLabel + ' ' + habit.name} disabled={busy || confirming} className={iconButton}
            onClick={() => run(async () => { await setHabitActive(habit.id, !habit.is_active); }, 'Could not move this quest. Please try again.')}>
            <ArchiveIcon size={16}/>
          </button>
          <button title="Delete" aria-label={'Delete ' + habit.name} disabled={busy} aria-expanded={confirming}
            onClick={() => { setError(''); setConfirming(!confirming); }}
            className={iconButton + ' hover:bg-rose-500/10 hover:!border-rose-500/60 hover:!text-rose-400'}><Trash2 size={16}/></button>
          <button className={iconButton + ' gap-1 px-2 text-xs aria-expanded:bg-[#3E1F5E]'} aria-expanded={expanded}
            aria-controls={historyId} onClick={() => setExpanded(!expanded)}><History size={14}/>History</button>
        </div>
      </div>
      {confirming && (
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-[#3E1F5E] pt-2 text-xs">
          <span className="mr-auto"><strong>Delete?</strong> This also removes the logs.</span>
          <button disabled={busy} onClick={remove} className="rounded-md bg-rose-500/15 px-3 py-2 font-bold text-rose-200 hover:bg-rose-500/30">{busy ? 'Deleting…' : 'Confirm'}</button>
          <button disabled={busy} onClick={() => { setConfirming(false); setError(''); }} className={iconButton + ' px-2'}>Cancel</button>
        </div>
      )}
      {error && <ErrorBanner message={error}/>}
      {expanded && (
        <section id={historyId} className="mt-3 border-t border-[#3E1F5E] pt-2">
          <div className="mb-2 flex justify-between text-xs text-[#D6C1E8]">
            <span>Last 30 days</span>
            <span>{Math.round(days.filter(day => statuses.get(day) === 'done').length / days.length * 100)}% complete</span>
          </div>
          <div className="grid grid-cols-10 gap-1">
            {days.map(day => {
              const status = statuses.get(day);
              const color = status === 'done' ? 'bg-emerald-500' : status === 'relapsed' ? 'bg-rose-500' : 'bg-[#3E1F5E]/60';
              return <span key={day} title={day + ' · ' + (status ?? 'No log')} className={'h-3 rounded-sm ' + color}>
                <span className="sr-only">{day} {status ?? 'No log'}</span>
              </span>;
            })}
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-[#B89ADC]"><span>{days[0]}</span><span>Today</span></div>
        </section>
      )}
    </article>
  );
}

export function HabitWorkspace({habits, logs, today, goals, penaltyTemplates}: WorkspaceProps) {
  const [active, setActive] = useState(true);
  const [editor, setEditor] = useState<HabitRow | 'new' | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  useEffect(() => {
    if (!level) return;
    const timeout = window.setTimeout(() => setLevel(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [level]);

  const anchor = new Date(today + 'T12:00:00');
  const days = Array.from({length: 30}, (_, index) => dateOffset(29 - index, anchor));
  const byHabit = new Map<string, Map<string, string>>();
  for (const log of logs) {
    const statuses = byHabit.get(log.habit_id) ?? new Map<string, string>();
    statuses.set(log.log_date, log.status);
    byHabit.set(log.habit_id, statuses);
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex rounded-lg border border-[#3E1F5E] bg-[#110A1A] p-1">
          {[true, false].map(value => (
            <button key={String(value)} aria-pressed={active === value} onClick={() => setActive(value)}
              className="rounded-md px-3 py-2 text-xs font-semibold text-[#D6C1E8] aria-pressed:bg-[#7B4DB5] aria-pressed:text-white">
              {value ? 'Active' : 'Archived'}
            </button>
          ))}
        </div>
        <button className={primary} onClick={() => setEditor('new')}><Plus size={16}/>Add quest</button>
      </div>
      {level && <p role="status" className="habit-level mb-3 text-sm font-semibold text-emerald-400">Level up · Level {level}</p>}
      <div className="grid items-start gap-4 xl:grid-cols-2">
        {(['do', 'dont'] as const).map(category => {
          const rows = habits.filter(h => h.is_active === active && h.category === category);
          return (
            <SystemPanel key={category} title={category === 'do' ? 'TO DO' : 'NOT TO DO'}
              action={<span className="rounded-md bg-[#07050C] px-2 py-1 text-xs tabular-nums text-[#D6C1E8]">{rows.length}</span>}>
              <div className="space-y-2">
                {rows.map(habit => <QuestRow key={habit.id} habit={habit} days={days}
                  statuses={byHabit.get(habit.id) ?? new Map<string, string>()}
                  edit={() => setEditor(habit)} onLevel={setLevel}/>)}
                {!rows.length && <p className="text-sm text-[#B89ADC]">No {active ? 'active' : 'archived'} quests here.</p>}
              </div>
            </SystemPanel>
          );
        })}
      </div>
      {editor && <QuestEditor habit={editor === 'new' ? null : editor} goals={goals} penaltyTemplates={penaltyTemplates}
        close={() => setEditor(null)}/>}
    </>
  );
}




