'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, ShieldCheck } from 'lucide-react';
import { completePenalty } from '@/lib/actions/penalties';

type Item = {id: string; title: string; source_type: string; source_date: string};

export function DashboardPenalties({ items }: {items: Item[]}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function complete(id: string) {
    setBusy(true);
    setError(false);
    try {
      await completePenalty(id);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!items.length) return <div className="debt-clear"><ShieldCheck size={18} aria-hidden/>All clear — no active penalties</div>;
  return (
    <div className="space-y-2">
      {items.slice(0,3).map(p => (
        <div key={p.id} className="flex items-center gap-3 rounded-lg border border-rose-500/40 bg-rose-950/20 p-3">
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-bold">{p.title}</p>
            <p className="mt-1 text-xs uppercase text-rose-200">{p.source_type.split(':')[0].replaceAll('_',' ')} · {p.source_date}</p>
          </div>
          <button disabled={busy} onClick={() => complete(p.id)} className="rounded-md bg-rose-700 px-3 py-2 text-xs font-bold uppercase">
            <Check size={14} className="mr-1 inline"/>Done
          </button>
        </div>
      ))}
      {error && <p role="alert">Could not mark this penalty done. Please try again.</p>}
      <Link href="/penalties" className="block text-xs font-bold text-rose-200">VIEW ALL DEBT →</Link>
    </div>
  );
}
