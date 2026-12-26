'use client';
import { FormModal } from './form-modal';

import {useState,useTransition} from 'react';import {completePenalty,deletePenaltyTemplate,evaluatePreviousDay,savePenaltyTemplate,updateHabitPenalty} from '@/lib/actions/penalties';import {AlertTriangle,Check,ChevronDown,Plus,Trash2} from 'lucide-react';
type Template={id:string;title:string;description:string;severity:'light'|'medium'|'heavy';applies_to:Parameters<typeof savePenaltyTemplate>[0]['applies_to']};type Penalty={id:string;template_id:string|null;title:string;source_type:string;source_date:string;status:'pending'|'completed';completed_at:string|null};
const reasons = [
  ['habit_miss', 'TO DO habit missed'],
  ['habit_relapse', 'NOT TO DO habit broken'],
  ['calorie_cut_over', 'CUT mode: Calorie limit exceeded'],
  ['calorie_bulk_under', 'BULK mode: Calorie target not reached'],
  ['any', 'Any failure (fallback)'],
];

type Habit = { id: string; name: string; category: 'do' | 'dont'; custom_penalty: string | null };

function HabitPenaltyRow({habit}: {habit: Habit}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');
  const value = draft ?? habit.custom_penalty ?? '';

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const result = await updateHabitPenalty(habit.id, value);
      if (result.error) return setError(result.error);
      setDraft(null);
      setSaved(true);
    } catch {
      setError('Could not save this penalty. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="grid items-center gap-2 py-3 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <label htmlFor={'penalty-' + habit.id} className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <span className="rounded-full border border-[#7B4DB5]/40 bg-[#7B4DB5]/15 px-2 py-1 text-[10px] text-[#D6C1E8]">
          {habit.category === 'do' ? 'TO DO' : 'NOT TO DO'}
        </span>
        <span className="[overflow-wrap:anywhere]">{habit.name}</span>
        <span role="status">{saved && <span className="rounded-full bg-emerald-500/10 px-2 py-1 text-xs text-emerald-300">Saved</span>}</span>
      </label>
      <div className="flex min-w-0 items-center gap-2">
        <input id={'penalty-' + habit.id} value={value} disabled={saving} placeholder="e.g. 25 extra push-ups"
          onChange={event => { setDraft(event.target.value); setSaved(false); setError(''); }}
          className="min-w-0 flex-1 rounded-lg border border-[#3E1F5E] bg-[#0B0612] px-3 py-2.5 text-sm focus:border-[#9A6BCC]"/>
        <button disabled={saving} aria-label={'Save penalty for ' + habit.name}
          className="rounded-lg bg-[#FAF5FF] px-4 py-2.5 text-sm font-bold text-[#07050C] hover:bg-[#F1E9FA] disabled:opacity-60">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      {error && <p role="alert" className="text-xs text-rose-300 md:col-start-2">{error}</p>}
    </form>
  );
}

function HabitPenalties({habits}: {habits: Habit[]}) {
  return (
    <section className="mt-6 rounded-xl border border-[#7B4DB5]/30 bg-[#110A1D] p-4 sm:p-5">
      <h2 className="text-sm font-bold tracking-wide">PER-HABIT PENALTIES</h2>
      <p className="mt-1 text-xs text-[#D6C1E8]">Set a penalty for future misses or relapses. Clear the field and save to use the fallback rules.</p>
      <div className="mt-2 divide-y divide-[#7B4DB5]/20">
        {habits.map(habit => <HabitPenaltyRow key={habit.id} habit={habit}/>)}
        {!habits.length && <p className="pt-3 text-sm text-[#B89ADC]">Add or restore a habit in Habits to set its penalty.</p>}
      </div>
    </section>
  );
}

export function PenaltyWorkspace({habits,penalties,templates,lastEvaluatedDate}:{habits:Habit[];penalties:Penalty[];templates:Template[];lastEvaluatedDate:string|null}){const[tab,setTab]=useState<'pending'|'history'>('pending');const[open,setOpen]=useState(false);const[editing,setEditing]=useState<Template|null>(null);const[error,setError]=useState('');const[notice,setNotice]=useState('');const[busy,start]=useTransition();const pending=penalties.filter(p=>p.status==='pending');const completed=penalties.filter(p=>p.status==='completed');const severity=(id:string|null)=>templates.find(t=>t.id===id)?.severity??'medium';function save(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setError('');const f=new FormData(e.currentTarget);start(async()=>{try{await savePenaltyTemplate({id:editing?.id,title:String(f.get('title')),description:String(f.get('description')),severity:String(f.get('severity')) as Template['severity'],applies_to:String(f.get('applies_to')) as Template['applies_to']});setOpen(false);setEditing(null)}catch(e){setError((e as Error).message)}})}function runCheck(){setError('');setNotice('');start(async()=>{try{const r=await evaluatePreviousDay();setNotice(r.evaluated?`Checked ${r.date} · ${r.penalties} penalty${r.penalties===1?'':'ies'} assigned.`:`Already checked through ${r.date}.`)}catch(e){setError((e as Error).message)}})}return <div>{error&&<p role="alert" className="mb-4 rounded-lg bg-red-950/60 p-3 text-sm text-red-300">{error}</p>}<div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div className="text-xs text-slate-500">Last daily check: <span className="text-slate-300">{lastEvaluatedDate??'Not checked yet'}</span></div><button disabled={busy} onClick={runCheck} className="rounded-lg border border-line bg-ink px-4 py-2 text-xs font-black tracking-wider text-acid hover:border-acid">{busy?'CHECKING…':'RUN DAILY CHECK'}</button></div>{notice&&<p className="mb-4 rounded-lg border border-line bg-ink p-3 text-sm text-acid">{notice}</p>}<div className="mb-4 flex gap-2 border-b border-line"><button onClick={()=>setTab('pending')} className={`px-3 py-2 text-xs font-black ${tab==='pending'?'border-b-2 border-red-400 text-red-300':'text-slate-500'}`}>ACTIVE DEBT · {pending.length}</button><button onClick={()=>setTab('history')} className={`px-3 py-2 text-xs font-black ${tab==='history'?'border-b-2 border-acid text-slate-200':'text-slate-500'}`}>COMPLETED · {completed.length}</button></div>{tab==='pending'?<div className="space-y-2">{pending.map(p=><article key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-red-950 bg-[#160f16] p-4"><AlertTriangle size={17} className="shrink-0 text-red-400"/><div className="min-w-0 flex-1"><div className="font-bold">{p.title}</div><div className="mt-1 text-xs text-slate-500">{p.source_type.replaceAll('_',' ')} · {p.source_date}</div></div><span className={`rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-widest ${severity(p.template_id)==='heavy'?'bg-red-500/20 text-red-300':severity(p.template_id)==='medium'?'bg-orange-500/15 text-orange-300':'bg-slate-700 text-slate-300'}`}>{severity(p.template_id)}</span><button disabled={busy} onClick={()=>start(async()=>{try{await completePenalty(p.id)}catch(e){setError((e as Error).message)}})} className="rounded-lg bg-red-500 px-3 py-2 text-[10px] font-black tracking-widest text-white shadow-[0_0_18px_rgba(239,68,68,.28)] hover:bg-red-400"><Check size={14} className="mr-1 inline"/>MARK DONE</button></article>)}{pending.length===0&&<div className="rounded-lg border border-cyan-900/60 bg-cyan-950/20 p-6 text-center text-sm font-black tracking-wide text-cyan-300">ALL CLEAR — NO ACTIVE PENALTIES</div>}</div>:<div className="space-y-2">{completed.map(p=><article key={p.id} className="flex items-center gap-3 rounded-lg border border-line bg-ink/60 p-4"><Check size={16} className="text-acid"/><div className="flex-1"><div className="text-sm font-bold text-slate-300">{p.title}</div><div className="mt-1 text-xs text-slate-500">{p.source_date} · completed {p.completed_at?new Date(p.completed_at).toLocaleString():'—'}</div></div><span className="text-[9px] font-black tracking-widest text-acid">CLEARED</span></article>)}{completed.length===0&&<p className="p-5 text-sm text-slate-500">Completed penalties will appear here.</p>}</div>}<HabitPenalties habits={habits}/><section className="mt-8 border-t border-line pt-6"><div className="mb-4 flex items-center justify-between"><div><div className="text-[10px] font-black tracking-[.2em] text-slate-500">MY PENALTY POOL</div><h2 className="mt-1 text-lg font-black">Templates</h2></div><button onClick={()=>{setEditing(null);setOpen(true)}} className="flex items-center gap-2 rounded-lg border border-line bg-ink px-3 py-2 text-xs font-bold"><Plus size={15}/>Add template</button></div><div className="grid gap-2 sm:grid-cols-2">{templates.map(t=><div key={t.id} className="flex items-center gap-3 rounded-lg border border-line bg-ink/60 p-3"><div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{t.title}</div><div className="mt-1 text-[10px] uppercase text-slate-500">{t.severity} · {reasons.find(([key])=>key===t.applies_to)?.[1]}</div></div><button title="Edit" onClick={()=>{setEditing(t);setOpen(true)}} className="px-2 text-slate-400">···</button></div>)}{templates.length===0&&<p className="text-xs text-slate-500">Create a template and optionally assign it to a habit.</p>}</div></section>{open&&<FormModal busy={busy} labelledBy="penalty-workspace-title" onClose={()=>setOpen(false)}><form onSubmit={save} className="space-y-4"><h2 id="penalty-workspace-title" className="text-xl font-black">{editing?'Edit penalty template':'Add penalty template'}</h2><label className="block text-xs text-slate-400">TITLE<input required name="title" defaultValue={editing?.title} placeholder="e.g. 20-minute extra run" className="mt-1 w-full rounded-lg border border-line bg-ink p-3 text-white"/></label><label className="block text-xs text-slate-400">DESCRIPTION<textarea name="description" defaultValue={editing?.description} rows={2} className="mt-1 w-full rounded-lg border border-line bg-ink p-3 text-white"/></label><div className="grid gap-3"><label className="text-xs text-slate-400">SEVERITY<select name="severity" defaultValue={editing?.severity??'light'} className="mt-1 w-full rounded-lg border border-line bg-ink p-3 text-white"><option value="light">Light</option><option value="medium">Medium</option><option value="heavy">Heavy</option></select></label><label className="text-xs text-slate-400">APPLIES TO<select name="applies_to" defaultValue={editing?.applies_to??'any'} className="mt-1 w-full rounded-lg border border-line bg-ink p-3 text-white">{reasons.map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label></div>{error&&<p className="text-sm text-red-300">{error}</p>}<div className="flex justify-between"><div>{editing&&<button type="button" onClick={()=>start(async()=>{try{await deletePenaltyTemplate(editing.id);setOpen(false)}catch(e){setError((e as Error).message)}})} className="rounded-lg border border-red-900 p-3 text-red-300"><Trash2 size={16}/></button>}</div><div className="flex gap-2"><button type="button" onClick={()=>setOpen(false)} className="px-4 text-slate-400">Cancel</button><button disabled={busy} className="rounded-lg bg-acid px-4 py-2 font-bold text-ink">Save</button></div></div></form></FormModal>}</div>}
