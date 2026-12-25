'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown, ArrowUp, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight,
  Fingerprint, PenLine, Pencil, Plus, ShieldCheck, Sparkle, Stamp, Trash2, X,
} from 'lucide-react';
import { deleteAgreement, moveAgreement, saveAgreement, signAgreement } from '@/lib/actions/agreements';
import { GoldSeal, MatRulers, PassportEmblem } from './passport-art';

type Page = { id: string; title: string; body_markdown: string; signed_at: string | null };
type Passport = {
  year: number; name: string; level: number | null; rank: string; streak: number | null;
  xp: number | null; months: number[]; incomplete: boolean;
  completed: number | null; cleared: number | null; claimed: number | null;
};
type Modal = { type: 'create' } | { type: 'edit' | 'delete'; page: Page };
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const formatNumber = (n: number | null) => n === null ? '—' : n.toLocaleString('en-US');
const number = (n: number) => String(n).padStart(2,'0');
const signDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
});

function inline(value: string) {
  return value.split(/(\*\*[^*]+\*\*)/g).map((part,i) =>
    i % 2 ? <strong key={i}>{part.slice(2,-2)}</strong> : part);
}

// Render only text and React elements, even for markdown containing HTML.
function Markdown({ text }: {text: string}) {
  return <div className="cp-markdown max-w-prose" tabIndex={0} aria-label="Covenant text">
    {text.split(/\r?\n/).map((line,i) => {
      if (!line.trim()) return <div key={i} className="cp-space"/>;
      const heading = line.match(/^(#{1,3})\s+(.*)$/);
      if (heading) {
        const Tag = (['h3','h4','h5'] as const)[heading[1].length - 1];
        return <Tag key={i}>{inline(heading[2])}</Tag>;
      }
      const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
      return bullet ? <p className="cp-bullet" key={i}>{inline(bullet[1])}</p> : <p key={i}>{inline(line)}</p>;
    })}
  </div>;
}

function Cover({ passport, open }: {passport: Passport; open: () => void}) {
  return (
    <button className="cp-cover" onClick={open} aria-label="Open Covenant Passport">
      <span className="cp-cover-top"><span>Shadow System</span><span>{passport.year}</span></span>
      <span className="cp-cover-title">Covenant <span>Passport</span></span>
      <PassportEmblem/>
      <span className="cp-holder"><span><Sparkle size={12} fill="currentColor"/></span>
        <b>{passport.name}</b>
        <svg viewBox="0 0 36 22" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <rect x="1" y="1" width="34" height="20" rx="2"/><path d="M1 11H12M24 11H35"/><circle cx="18" cy="11" r="6"/>
        </svg>
      </span>
    </button>
  );
}

function Identity({ p }: {p: Passport}) {
  const initials = p.name.trim().split(/\s+/).slice(0,2).map(word => Array.from(word)[0]).join('').toUpperCase();
  const mrz = p.name.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g,'<').slice(0,14);
  return <>
    <section className="cp-leaf cp-verso">
      <div className="cp-strap"><span>P. 01</span> Shadow System <Fingerprint/></div>
      <h2>Hunter ID</h2>
      <div className="cp-id">
        <span className="cp-avatar">{initials}</span>
        <div><small>Passport holder</small><h3>{p.name}</h3></div>
      </div>
      <dl className="cp-fields">
        <div><dt>Level</dt><dd>{formatNumber(p.level)}</dd></div>
        <div><dt>Rank</dt><dd>{p.rank}</dd></div>
        <div><dt>Streak</dt><dd>{formatNumber(p.streak)} days</dd></div>
        <div><dt>Total XP</dt><dd>{formatNumber(p.xp)}</dd></div>
      </dl>
      <code className="cp-mrz">{('P<SHADOW<<' + mrz + '<<LVL' + (p.level === null ? 'XX' : number(p.level))).padEnd(37,'<')}</code>
    </section>
    <section className="cp-leaf cp-recto">
      <div className="cp-strap">Activity record <span>{p.year}</span></div>
      <h2>12 months, stamped</h2>
      <div className="cp-months">
        {months.map((month,i) => {
          const active = p.months.includes(i+1);
          return <div key={month} className={active ? 'cp-stamped' : ''}>
            {active && <Check aria-hidden="true"/>}{month}
            <span className="sr-only">{active ? ' · recorded activity' : ' · no recorded activity'}</span>
          </div>;
        })}
      </div>
      <p className="cp-note">{p.incomplete ? 'Some activity records could not be loaded.' : 'A habit log or XP event earns a stamp for that month.'}</p>
    </section>
  </>;
}

function Progress({ p }: {p: Passport}) {
  return <>
    <section className="cp-leaf cp-verso">
      <div className="cp-strap">All-time record <ShieldCheck/></div>
      <h2>Your progress, by the numbers</h2>
      <dl className="cp-totals">
        <div><dt>Quests completed</dt><dd>{formatNumber(p.completed)}</dd></div>
        <div><dt>Penalties cleared</dt><dd>{formatNumber(p.cleared)}</dd></div>
        <div><dt>Rewards claimed</dt><dd>{formatNumber(p.claimed)}</dd></div>
      </dl>
      {[p.completed, p.cleared, p.claimed].includes(null) && <p className="cp-note">Some totals are unavailable.</p>}
    </section>
    <section className="cp-leaf cp-recto cp-finale">
      <div className="cp-strap">Shadow System <span>Final</span></div>
      <div className="cp-seal-content">
        <GoldSeal year={p.year}/>
        <h2>Level up<br/>in {p.year + 1}?</h2>
        <div className="cp-ink">Covenant active</div>
      </div>
    </section>
  </>;
}

function Editor({ modal, busy, error, close, submit }: {
  modal: Modal; busy: boolean; error: string; close: () => void; submit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  const removing = modal.type === 'delete';
  const page = modal.type === 'create' ? null : modal.page;
  return (
    <dialog className="cp-dialog" ref={ref} aria-labelledby="cp-dialog-title"
      onCancel={e => busy ? e.preventDefault() : close()}>
      <form onSubmit={submit}>
        <header>
          <h2 id="cp-dialog-title">{removing ? 'Delete page?' : page ? 'Edit page' : 'New page'}</h2>
          <button type="button" aria-label="Close" onClick={close} disabled={busy}><X size={19}/></button>
        </header>
        {removing ? <p>“{page?.title}” and its signature will be permanently removed.</p> : <>
          <label>Title<input autoFocus required name="title" defaultValue={page?.title} placeholder="Covenant title"/></label>
          <label>Agreement<textarea name="body" rows={9} defaultValue={page?.body_markdown}
            placeholder="Write a promise to yourself…"/></label>
          <p className="cp-note">Use ## for headings, - for bullets and **bold** for emphasis.</p>
          {page?.signed_at && <p>Changing this page clears its signature. You’ll need to sign it again.</p>}
        </>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close} disabled={busy}>Cancel</button>
          <button className="cp-button" disabled={busy}>{busy ? 'Working…' : removing ? 'Delete page' : 'Save page'}</button>
        </footer>
      </form>
    </dialog>
  );
}

export function BookletWorkspace({ pages, passport }: {pages: Page[]; passport: Passport}) {
  const [selected, setSelected] = useState('cover');
  const [previous, setPrevious] = useState<number | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [signedBefore, setSignedBefore] = useState<Set<string>>(new Set());
  const mat = useRef<HTMLDivElement>(null);
  const sections = [
    {id:'cover', label:'Cover'},
    {id:'identity', label:'Hunter ID'},
    ...pages.map(page => ({id:page.id, label:page.title})),
    {id:'progress', label:'Progress'},
  ];
  const last = sections.length - 1;
  const index = selected === 'new' ? last - 1 : Math.max(0, sections.findIndex(s => s.id === selected));
  const current = sections[index];

  // The server deliberately clears signed_at on a content edit. Remember only
  // opaque page IDs observed signed, never agreement text or personal details.
  useEffect(() => {
    const known = new Set<string>();
    for (const page of pages) {
      const key = 'covenant:signed:' + page.id;
      try {
        if (page.signed_at) localStorage.setItem(key, '1');
        if (localStorage.getItem(key)) known.add(page.id);
      } catch { /* Storage is optional in private browsing. */ }
    }
    setSignedBefore(old => new Set(pages.filter(p => p.signed_at || old.has(p.id) || known.has(p.id)).map(p => p.id)));
  }, [pages]);

  useEffect(() => {
    if (previous === null) return;
    const timeout = window.setTimeout(() => setPrevious(null), 650);
    return () => window.clearTimeout(timeout);
  }, [previous]);

  function go(next: number) {
    if (busy || modal || next < 0 || next > last || next === index) return;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPrevious(index);
    setSelected(sections[next].id);
    setError('');
    if (window.innerWidth < 768 && mat.current && mat.current.getBoundingClientRect().top < 0) {
      mat.current.scrollIntoView({block:'start'});
    }
  }

  useEffect(() => {
    function keydown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        go(index + (e.key === 'ArrowLeft' ? -1 : 1));
      }
    }
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  });

  function show(next: Modal | null) {
    setError('');
    setModal(next);
  }

  async function run(action: () => Promise<void>, failure: string) {
    if (busy) return;
    setBusy(true);
    setError('');
    setPrevious(null);
    try { await action(); }
    catch { setError(failure + ' Please try again.'); }
    finally { setBusy(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    if (modal.type === 'delete') {
      void run(async () => {
        await deleteAgreement(modal.page.id);
        try { localStorage.removeItem('covenant:signed:' + modal.page.id); } catch {}
        setSelected(sections[index - 1].id);
        show(null);
      }, 'Could not delete this page.');
      return;
    }
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get('title') ?? '').trim();
    if (!title) return setError('Enter a page title.');
    const body_markdown = String(fields.get('body') ?? '').trim();
    const page = modal.type === 'edit' ? modal.page : null;
    void run(async () => {
      await saveAgreement({id:page?.id, title, body_markdown});
      if (!page) setSelected('new');
      show(null);
    }, 'Could not save this page.');
  }

  function move(page: Page, direction: 'up' | 'down') {
    setSelected(page.id);
    void run(() => moveAgreement(page.id, direction), 'Could not move this page.');
  }

  function face(n: number) {
    if (n === 0) return <Cover passport={passport} open={() => go(1)}/>;
    if (n === 1) return <Identity p={passport}/>;
    const page = pages[n - 2];
    if (!page) return <Progress p={passport}/>;
    const resign = !page.signed_at && signedBefore.has(page.id);
    return <>
      <section className="cp-leaf cp-verso cp-writing">
        <div className="cp-strap"><span>P. {number(n)}</span> Covenant</div>
        <h2>{page.title}</h2>
        <Markdown text={page.body_markdown || 'Edit this page to add your agreement.'}/>
        <div className="cp-tools">
          <button disabled={busy} onClick={() => show({type:'edit',page})}><Pencil/>Edit</button>
          <button disabled={busy || n === 2} title="Move up" aria-label="Move up" onClick={() => move(page,'up')}><ArrowUp/></button>
          <button disabled={busy || n === last-1} title="Move down" aria-label="Move down" onClick={() => move(page,'down')}><ArrowDown/></button>
          <button disabled={busy} title="Delete page" aria-label="Delete page" onClick={() => show({type:'delete',page})}><Trash2/></button>
        </div>
      </section>
      <section className="cp-leaf cp-recto">
        <div className="cp-strap">Covenant seal &amp; status <Stamp/></div>
        <div className="cp-seal-content">
          {page.signed_at ? <>
            <GoldSeal/>
            <div className="cp-ink">Signed · {signDate(page.signed_at)}</div>
            <strong className="cp-signature">{passport.name}</strong>
          </> : <>
            <span className="cp-unsealed"><PenLine/></span>
            <span className={resign ? 'cp-resign' : 'cp-note'}>{resign ? 'Re-sign Required' : 'Unsigned'}</span>
            <button className="cp-button cp-sign" disabled={busy}
              onClick={() => run(() => signAgreement(page.id), 'Could not sign this agreement.')}>
              <PenLine size={18}/>Sign Agreement
            </button>
          </>}
        </div>
      </section>
    </>;
  }

  const turn = previous === null ? '' : previous === 0 ? 'opening' : index === 0 ? 'closing' : index > previous ? 'forward' : 'backward';
  return (
    <div className="cp-passport">
      <header className="cp-toolbar">
        <div>
          <p>Self-agreement booklet</p>
          <h1>Shadow Covenant</h1>
        </div>
        <div className="cp-actions">
          <label className="cp-jump">
            <BookOpen/><span>{number(index)} / {number(last)}</span><ChevronDown/>
            <select aria-label="Jump to page" value={current.id} disabled={busy}
              onChange={e => go(e.target.selectedIndex)}>
              {sections.map((section, i) => <option value={section.id} key={section.id}>
                {number(i)} · {section.label}{i >= 2 && i < last ? (pages[i-2].signed_at ? ' · Signed' : ' · Unsigned') : ''}
              </option>)}
            </select>
          </label>
          <button className="cp-button" disabled={busy} onClick={() => show({type:'create'})}><Plus size={17}/>New Page</button>
        </div>
      </header>

      <div ref={mat} className="cp-mat">
        <MatRulers/>
        <div className="cp-stage" data-turn={turn}>
          {previous !== null && <div className="cp-spread cp-previous" aria-hidden="true"
            ref={el => el?.setAttribute('inert','')}>{face(previous)}</div>}
          <div className="cp-spread cp-current" key={current.id}>{face(index)}</div>
        </div>
        <nav aria-label="Passport pages" className="cp-nav">
          <button aria-label="Previous page" disabled={busy || index === 0} onClick={() => go(index - 1)}><ChevronLeft/></button>
          <span aria-live="polite" aria-atomic="true"><b>{current.label}</b> <i/> {number(index)} / {number(last)}</span>
          <button aria-label="Next page" disabled={busy || index === last} onClick={() => go(index + 1)}><ChevronRight/></button>
        </nav>
      </div>
      {error && !modal && <p role="alert" className="cp-error">{error}</p>}
      {modal && <Editor modal={modal} busy={busy} error={error} close={() => show(null)} submit={submit}/>}
    </div>
  );
}
