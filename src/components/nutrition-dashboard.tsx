import Link from 'next/link';
import { Plus } from 'lucide-react';
import { getFoodData } from '@/lib/actions/food';
import { evaluateCalories } from '@/lib/progression';
import './nutrition-dashboard.css';

const meals = ['breakfast', 'lunch', 'dinner'] as const;
const categories = [
  { key: 'healthy', label: 'Healthy', color: '#52E89A' },
  { key: 'medium', label: 'Medium', color: '#F6CE67' },
  { key: 'junk', label: 'Junk', color: '#F43F5E' },
] as const;
const number = new Intl.NumberFormat('en-US');

export async function NutritionDashboard() {
  const { logs, profile } = await getFoodData();
  const { nutrition_mode: mode, daily_calorie_target: target } = profile;
  const total = logs.reduce((sum, row) => sum + row.calories, 0);
  const { difference, metTarget } = evaluateCalories(mode, total, target);
  const cut = mode === 'cut';
  const label = cut ? (metTarget ? 'kcal left' : 'kcal over') : 'kcal needed';
  const snack = logs.filter(row => row.meal_slot === 'snack').reduce((sum, row) => sum + row.calories, 0);
  const snackShare = total ? Math.round(snack / total * 100) : 0;
  const segments = categories.map(category => ({
    ...category,
    kcal: logs.filter(row => row.category === category.key).reduce((sum, row) => sum + row.calories, 0),
  }));

  return (
    <section className="monarch-panel nutrition-panel" aria-labelledby="nutrition-title">

      <header className="nutrition-header">
        <div>
          <p className="monarch-kicker">[NUTRITION]</p>
          <h2 className="monarch-title" id="nutrition-title">
            <Link href="/food" title="Open food log">Nutrition &amp; Snack Corner</Link>
          </h2>
        </div>
        <span className="monarch-badge">{mode.toUpperCase()} MODE</span>
      </header>

      <div className="nutrition-summary">
        <div className="nutrition-target">
          <div className="nutrition-donut">
            <svg viewBox="0 0 130 130" aria-hidden="true" fill="none" strokeWidth="14">
              <circle cx="65" cy="65" r="58" stroke="#322940" />
              {total > 0 && segments.map(({ key, kcal, color }, index) => {
                if (!kcal) return null;
                const previous = segments.slice(0, index).reduce((sum, segment) => sum + segment.kcal, 0);
                return (
                  <circle key={key} cx="65" cy="65" r="58" pathLength="100"
                    transform="rotate(-90 65 65)" stroke={color}
                    strokeDasharray={kcal / total * 100 + ' 100'}
                    strokeDashoffset={-previous / total * 100} />
                );
              })}
            </svg>
            <strong className={total >= 1000 ? 'nutrition-long-total' : undefined}>{number.format(total)}</strong>
            <span>KCAL</span>
          </div>
          <p className="sr-only">{cut ? 'Daily ceiling' : 'Daily floor'}</p>
          <div className="nutrition-remaining">
            {metTarget && !cut ? <strong className="text-emerald-400">Target hit</strong> : (
              <><strong>{number.format(Math.abs(difference))}</strong> {label}</>
            )}
          </div>
          {total > 0 && (
            <progress aria-label="Calories logged against daily target" value={Math.min(total, target)} max={target} />
          )}
        </div>
        <div className="nutrition-details">
          <ul className="nutrition-key">
            {segments.map(({ key, label, color, kcal }) => (
              <li key={key}><i aria-hidden="true" style={{ backgroundColor: color }} />{label} {number.format(kcal)}</li>
            ))}
          </ul>

          <div className="nutrition-meals">
            {meals.map(meal => {
              const kcal = logs.filter(row => row.meal_slot === meal).reduce((sum, row) => sum + row.calories, 0);
              return (
                <Link key={meal} href="/food">
                  <span>{meal}</span>
                  <strong>{number.format(kcal)} kcal</strong>
                </Link>
              );
            })}
          </div>
          <div className="nutrition-snacks">
            <h3>Snack Corner</h3>
            <span>{number.format(snack)} kcal · {snackShare}%</span>
            <Link className="monarch-button" href="/food#snack-corner">
              <Plus aria-hidden="true" strokeWidth={3} /> Log Snack
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
