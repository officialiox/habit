import type {Metadata,Viewport} from 'next';
import type {ReactNode} from 'react';
import './globals.css';
export const metadata:Metadata={title:{default:'SYSTEM // Habit Tracker',template:'%s · SYSTEM // Habit Tracker'},description:'A personal system for habits, goals, nutrition, and accountability.',icons:{icon:'/icon.svg'},applicationName:'Habit Tracker',manifest:'/manifest.webmanifest'};
export const viewport:Viewport={themeColor:'#060b16',width:'device-width',initialScale:1};
const initAppearance = `try {
  const p = JSON.parse(localStorage.getItem('monarch.appearance') || '{}');
  const m = new Date().getMonth();
  const winter = p.theme === 'Frost Monarch (Winter)' ||
    (p.theme === 'Automatic Seasonal Theme' && (m === 11 || m < 2));
  Object.assign(document.documentElement.dataset, {
    winter, atmosphere:p.atmosphere !== false, frost:winter && p.interactions !== false, reduce:!!p.reduce
  });
} catch {}`;
export default function RootLayout({children}:{children:ReactNode}){return <html lang="en" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:initAppearance}}/></head><body>{children}</body></html>;}
