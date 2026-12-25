'use client';

import { createContext, useContext, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity, Apple, BookOpen, CircleCheck, Flag, Gift, LayoutGrid, LogOut,
  Menu, MessageCircle, Settings, ShieldCheck, X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { rankTitle, xpToNextLevel, xpWithinLevel } from '@/lib/progression';
import { RoboPet } from './robo-pet';
import { Appearance, WinterSnowfall } from './appearance';
import './monarch.css';
import './frost.css';

const links = [
  ['/', 'Dashboard', LayoutGrid],
  ['/habits', 'Habits', CircleCheck],
  ['/food', 'Food', Apple],
  ['/penalties', 'Penalties', ShieldCheck],
  ['/rewards', 'Rewards', Gift],
  ['/goals', 'Goals', Flag],
  ['/booklet', 'Booklet', BookOpen],
] as const;

type Status = { level: number; total_xp: number; coins: number; current_streak: number } | null;
const Streak = createContext(0);

// The authenticated layout already reads the streak for the signed-in player.
export function PlayerStreak() {
  const streak = useContext(Streak);
  return <strong className={streak >= 10 ? 'long-streak' : undefined}>{streak} DAY STREAK</strong>;
}

export function Shell({ children, status, pendingCount = 0 }: {
  children: React.ReactNode;
  status: Status;
  pendingCount?: number;
}) {
  const path = usePathname();
  const router = useRouter();
  const drawer = useRef<HTMLDialogElement>(null);
  const companion = useRef<HTMLButtonElement>(null);
  const open = () => drawer.current?.showModal();
  const close = () => drawer.current?.close();
  const level = status?.level ?? 1;
  const within = xpWithinLevel(status?.total_xp ?? 0);
  const next = xpToNextLevel(status?.total_xp ?? 0);
  const coins = status?.coins ?? 0;
  const streak = status?.current_streak ?? 0;

  async function signOut() {
    await createClient().auth.signOut();
    close();
    router.push('/login');
    router.refresh();
  }

  const nav = links.map(([href, label, Icon]) => (
    <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} onClick={close}>
      <Icon aria-hidden="true" />{label}
      {href === '/penalties' && pendingCount > 0 && <span className="nav-alert">{pendingCount}</span>}
    </Link>
  ));

  return (
    <div className="monarch-shell">
      <WinterSnowfall />
      <aside className="monarch-rail">
        <button className="monarch-mark" onClick={open} title="Menu · Settings · Sign out" aria-label="Open account menu" aria-haspopup="dialog">
          <svg viewBox="0 0 32 36" aria-hidden="true">
            <path fill="#b05be2" d="M3 7 16 0l13 7v7l-7-3-6-3-6 3 5 3-7 4-5-3Z"/>
            <path fill="#8b37cb" d="m10 11 13 7-7 4L3 15Z"/>
            <path fill="#c578ed" d="m29 21-13 8-6-3-7-1v4l13 7 13-7Z"/>
            <path fill="#a44bd7" d="M29 21v8l-7-4-6-3-5 3-8-4 13-7Z"/>
          </svg>
        </button>
        <div className="rail-rule" />
      </aside>

      <header className="monarch-top">
        <div className="monarch-top-row">
          <button className="mobile-menu" onClick={open} aria-label="Open navigation" aria-haspopup="dialog"><Menu/></button>
          <Link href="/" className="monarch-brand"><Activity aria-hidden="true"/>Shadow System</Link>
          <nav className="monarch-nav" aria-label="Main navigation">{nav}</nav>
          <Link className="nav-wallet" href="/rewards" aria-label={coins + ' coins. Open Shadow Shop'}>
            <span className="monarch-coin" aria-hidden="true"/>{coins}
          </Link>
        </div>
      </header>

      <dialog ref={drawer} className="monarch-drawer" aria-label="Navigation and account">
        <div className="flex items-center justify-between">
          <strong>Shadow System</strong>
          <button onClick={close} aria-label="Close navigation"><X /></button>
        </div>
        <details className="appearance-menu"><summary>Appearance</summary><Appearance/></details>
        <nav>{nav}<Link href="/settings" onClick={close}><Settings/>Settings</Link></nav>
        <div className="rounded-lg border border-[#713b91] bg-[#110a1a] p-4 text-sm">
          Level {level} · {rankTitle(level)}
          <progress className="my-2 block h-2 w-full accent-[#9A6BCC]" value={within} max={within + next} aria-label="Experience"/>
          {coins} coins · {streak} day streak
        </div>
        <button className="mt-5 flex items-center gap-3" onClick={() => {
          close();
          if (companion.current?.getAttribute('aria-expanded') !== 'true') companion.current?.click();
          requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.robo-window button[title="Close"], .companion-dock > button:last-child')?.focus());
        }}><MessageCircle size={18}/>Assistant</button>
        <button className="mt-5 flex items-center gap-3" onClick={signOut}><LogOut size={18}/>Sign out</button>
      </dialog>
      <main className={path === '/' ? 'monarch-main' : 'min-w-0 p-4 sm:p-6 md:p-8'}>
        <Streak.Provider value={streak}>{children}</Streak.Provider>
      </main>
      <RoboPet triggerRef={companion} />
    </div>
  );
}
