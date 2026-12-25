'use client';

import Link from 'next/link';
import { useRef, useState, type PointerEvent } from 'react';
import './landing-page.css';

const highlights = [
  'Mandatory Daily Quests & Hardcore XP',
  'Cut / Bulk Nutrition & Snack Corner',
  'Shadow Covenant Passport & Penalty Quests',
];

export function LandingPage() {
  const [slide, setSlide] = useState(0);
  const stage = useRef<HTMLDivElement>(null);

  function tilt(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || !stage.current ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    stage.current.style.setProperty('--pitch', -24 * y + 'deg');
    stage.current.style.setProperty('--yaw', 24 * x + 'deg');
  }

  function resetTilt() {
    stage.current?.style.removeProperty('--pitch');
    stage.current?.style.removeProperty('--yaw');
  }
  function cycle() {
    setSlide(index => (index + 1) % highlights.length);
    document.getElementById('features')?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div className="welcome min-h-screen">
      <header>
        <div className="welcome-brand">
          <svg viewBox="0 0 32 36" fill="currentColor" aria-hidden="true">
            <path d="M3 7 16 0l13 7v7L16 7l-7 4 16 9-6 4L3 15Z"/>
            <path d="M29 29 16 36 3 29v-7l13 7 7-4-16-9 6-4 16 9Z"/>
          </svg>
          Shadow System
        </div>
        <nav aria-label="Welcome">
          <button onClick={cycle} aria-controls="features">Features</button>
          <Link href="/login">Sign in</Link>
          <Link href="/signup">Register</Link>
        </nav>
      </header>
      <main onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt}>
        <div className="welcome-copy">
          <p>DISCIPLINE OS</p>
          <h1>ENTER THE<br/>SYSTEM</h1>
          <p>Build daily quests, track cut &amp; bulk calories, sign your personal covenant, and face real penalties when you slip. Level up in the real world.</p>
          <div className="welcome-actions">
            <Link href="/signup">Start Leveling Up</Link>
            <Link href="/login">Sign In</Link>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div ref={stage} className="crown-stage">
            <div className="crown-aura" />
            <div className="crown-dial" />
            <div className="crown-gem" />
            <div className="crown-motes"><i/><i/><i/><i/><i/></div>
          </div>
        </div>
      </main>
      <footer id="features">
        <p aria-live="polite">{highlights[slide]}</p>
        <div className="welcome-track" aria-hidden="true">
          <div style={{ width: (slide + 1) * 100 / highlights.length + '%' }}/>
        </div>
        <div className="welcome-dots">
          {highlights.map((caption, index) => (
            <button key={caption} aria-label={caption} aria-pressed={slide === index}
              onClick={() => setSlide(index)} />
          ))}
        </div>
      </footer>
    </div>
  );
}
