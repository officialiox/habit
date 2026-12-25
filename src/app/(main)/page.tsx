import { WinterSnowfall } from '@/components/appearance';
import Link from 'next/link';
import { ArrowRight, Calendar, Gift, Sparkle } from 'lucide-react';
import { getHabitData } from '@/lib/actions/habits';
import { getRewardData } from '@/lib/actions/rewards';
import { getPenaltyData } from '@/lib/actions/penalties';
import { rankTitle, xpToNextLevel, xpWithinLevel } from '@/lib/progression';
import { DailyQuest } from '@/components/daily-quest';
import { DashboardPenalties } from '@/components/dashboard-penalties';
import { DashboardPenaltyCheck } from '@/components/dashboard-penalty-check';
import { AddQuestButton } from '@/components/habit-workspace';
import { NutritionDashboard } from '@/components/nutrition-dashboard';
import { PlayerStreak } from '@/components/shell';
import './dashboard.css';

type Rewards = Awaited<ReturnType<typeof getRewardData>>;

function PlayerCard({ profile }: Pick<Rewards, 'profile'>) {
  const xp = xpWithinLevel(profile.total_xp);
  const target = xp + xpToNextLevel(profile.total_xp);
  const pct = xp / target * 100;
  return (
    <section className="monarch-panel player-card" aria-label="Player status">
      <span className="monarch-corners" aria-hidden="true" />
      <div className="ice-range" aria-hidden="true"><WinterSnowfall hero/><i/></div>
      <div className="player-progress">
        <span className="monarch-badge player-rank"><Sparkle aria-hidden="true"/>{rankTitle(profile.level)}</span>
        <h2>Level {profile.level}</h2>
        <div className="player-experience">
          <div className="player-labels">
            <span>Experience</span>
            <span>{xp} / {target} XP</span>
            <span>{Math.floor(pct)}% to next level</span>
          </div>
          <div className="player-bar" role="progressbar" aria-label="Experience" aria-valuenow={xp} aria-valuemax={target}>
            <div style={{width: pct + '%'}} />
            {[20, 40, 60, 80].map(n => <i key={n} style={{left: n + '%'}}/>)}
          </div>
        </div>
      </div>
      <div className="player-stats">
        <Link href="/rewards">
          <span className="monarch-coin" aria-hidden="true" />
          <div>Coins<strong>{profile.coins}</strong></div>
        </Link>
        <div>
          <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
            <path d="M17 2c-1 5 5 8 2 14 3-1 4-4 4-6 4 4 8 9 5 15-2 4-6 6-12 6S4 28 3 22c-.6-4 1-8 4-11 0 3 2 5 4 5C9 10 12 5 17 2Z"/>
            <path d="M13 30c-1-3 1-5 3-7 0 3 4 4 3 7"/>
          </svg>
          <div>Streak<PlayerStreak /></div>
        </div>
      </div>
    </section>
  );
}

function NextUnlock({ rewards, profile }: Pick<Rewards, 'rewards' | 'profile'>) {
  const nearest = rewards.filter(reward => !reward.is_claimed)
    .sort((a, b) => Math.max(a.unlock_level ?? 0, a.coin_cost ?? 0) - Math.max(b.unlock_level ?? 0, b.coin_cost ?? 0))[0];
  // With an empty custom vault the shop still offers the 100-coin XP Elixir.
  const reward = nearest ?? { title: 'XP Elixir', description: '', coin_cost: 100, unlock_level: null };
  const requirements = [];
  if (reward.unlock_level !== null) requirements.push({label:'Level', value:profile.level, target:reward.unlock_level});
  if (reward.coin_cost !== null) requirements.push({label:'Coins', value:profile.coins, target:reward.coin_cost});

  return (
    <section className="monarch-panel unlock-card" aria-labelledby="unlock-title">
      <span className="monarch-corners" aria-hidden="true" />
      <header>
        <div>
          <p className="monarch-kicker">[Reward]</p>
          <h2 className="monarch-title" id="unlock-title">Next unlock</h2>
        </div>
        <Link href="/rewards">Shadow Shop <ArrowRight aria-hidden="true"/></Link>
      </header>
      <Link href="/rewards" className="reward-detail">
        <h3 className="flex items-center gap-2"><Gift aria-hidden size={19} className="shrink-0 text-amber-400"/>{reward.title}</h3>
        {reward.description && <p>{reward.description}</p>}
        {!requirements.length && <span>Ready to claim</span>}
        {requirements.map(({label, value, target}) => (
          <div key={label} className="unlock-progress">
            <div>
              <span className={requirements.length === 1 && label === 'Coins' ? 'sr-only' : ''}>{label}</span>
              <span className={label === 'Coins' ? 'flex items-center gap-1.5 text-amber-400' : undefined}>
                {label === 'Coins' && <span className="monarch-coin" aria-hidden="true"/>}
                {value} / {target}
              </span>
            </div>
            <progress aria-label={label} value={target ? Math.min(value, target) : 1} max={target || 1}/>
          </div>
        ))}
      </Link>
    </section>
  );
}

export default async function Dashboard() {
  const [{habits, logs, today, penaltyTemplates, goals}, {rewards, profile}, {penalties, error}] = await Promise.all([
    getHabitData(), getRewardData(), getPenaltyData(),
  ]);
  const active = habits.filter(h => h.is_active);
  const pending = penalties.filter(p => p.status === 'pending');
  const date = new Date(today + 'T12:00:00').toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' });

  return (
    <div className="monarch-dashboard">
      <DashboardPenaltyCheck key={today}/>
      <header className="overview-header">
        <div>
          <p className="monarch-kicker">Shadow Monarch <span>/</span> Player Status</p>
          <h1>Your System</h1>
        </div>
        <div className="overview-actions">
          <time dateTime={today}><Calendar aria-hidden="true" />{date}</time>
          <AddQuestButton goals={goals} penaltyTemplates={penaltyTemplates}/>
        </div>
      </header>
      <PlayerCard profile={profile}/>
      <div className="dashboard-pair">
        <DailyQuest habits={active} logs={logs} today={today}/>
        <NutritionDashboard/>
      </div>
      <div className="dashboard-pair dashboard-secondary">
        <section className={'monarch-panel alert-card' + (pending.length ? ' has-debt' : '')}>
          <span className="monarch-corners" aria-hidden="true" />
          <header>
            <p className="monarch-kicker">[Alert]</p>
            <h2 className="monarch-title"><Link href="/penalties">Penalty quest</Link></h2>
          </header>
          {error ? <p role="alert">Penalty status unavailable: {error}</p> : <DashboardPenalties items={pending}/>}
        </section>
        <NextUnlock profile={profile} rewards={rewards}/>
      </div>
    </div>
  );
}
