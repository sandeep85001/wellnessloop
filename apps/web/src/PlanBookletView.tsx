import { useEffect, useState } from 'react'

type DayPlan30 = {
  dayNumber: number
  weekNumber: number
  breakfast: { name: string; portion: string; kcal: number; proteinG: number }
  lunch: { name: string; portion: string; kcal: number; proteinG: number }
  dinner: { name: string; portion: string; kcal: number; proteinG: number }
  snack: { name: string; portion: string; kcal: number; proteinG: number }
  totalKcal: number
  totalProteinG: number
  workoutFocus: string
  workoutDetail: string
  waterTargetGlasses: number
}

export type Plan30Data = {
  generatedAt: string
  waterGoalGlasses: number
  weeks: Array<{ weekNumber: number; title: string; cue: string; days: DayPlan30[] }>
  days: DayPlan30[]
  groceryList: Array<{ category: string; items: string[] }>
}

export default function PlanBookletView({ onError }: { onError: (msg: string) => void }) {
  const [data, setData] = useState<Plan30Data | null>(null)
  const [activeWeek, setActiveWeek] = useState(1)
  const [showPrepPantry, setShowPrepPantry] = useState(false)
  const [checkedGrocery, setCheckedGrocery] = useState<Record<string, boolean>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    void fetch('/api/v1/plan/30-day')
      .then(async (r) => {
        const body = await r.json()
        if (!r.ok) throw new Error(body.message ?? 'Could not load 30-day booklet plan.')
        if (mounted) setData(body as Plan30Data)
      })
      .catch((err) => {
        if (mounted) onError(err instanceof Error ? err.message : 'Could not load 30-day plan.')
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    return () => { mounted = false }
  }, [onError])

  if (loading && !data) {
    return <p className="search-hint">Building your 4-week diet, 5-day training split, and PDF booklet…</p>
  }
  if (!data) return null

  const currentWeek = data.weeks.find((w) => w.weekNumber === activeWeek) ?? data.weeks[0]

  return (
    <section className="booklet-30day" aria-label="30-day complete nutrition and workout blueprint">
      <div className="booklet-banner">
        <div>
          <span className="eyebrow">30-DAY PERSONALIZED NUTRITION &amp; TRAINING BOOKLET</span>
          <h3>4-Week Progressive Diet &amp; 5-Day Split Plan</h3>
          <p>{currentWeek.cue}</p>
        </div>
        <div className="booklet-banner-actions">
          <button
            type="button"
            className="glass-pill-btn"
            onClick={() => setShowPrepPantry((v) => !v)}
            aria-expanded={showPrepPantry}
          >
            {showPrepPantry ? 'Hide Weekly Prep List' : `Prep Before Week ${activeWeek} 🛒`}
          </button>
          <a className="submit-button booklet-download-btn" href="/api/v1/plan/booklet.pdf" download="WellnessLoop_30Day_Booklet.pdf">
            Download 30-Day Booklet PDF ↓
          </a>
        </div>
      </div>

      {/* Prep Pantry Placed BEFORE Daily Meal Execution (when user toggles prep) */}
      {showPrepPantry && (
        <section className="grocery-checklist" aria-label="Prep ingredients before cooking">
          <div className="grocery-head">
            <div>
              <span className="eyebrow">PRE-WEEK SHOPPING &amp; PANTRY PREP (ALLERGY-FILTERED)</span>
              <h4>What to stock before starting Week {activeWeek}</h4>
            </div>
            <small>Also exported inside your downloadable 4-page PDF booklet</small>
          </div>
          <div className="grocery-grid">
            {data.groceryList.map((group) => (
              <article key={group.category}>
                <h5>{group.category}</h5>
                {group.items.map((item) => {
                  const key = `${group.category}-${item}`
                  return (
                    <label key={key} className={checkedGrocery[key] ? 'checked' : ''}>
                      <input
                        type="checkbox"
                        checked={Boolean(checkedGrocery[key])}
                        onChange={() => setCheckedGrocery((prev) => ({ ...prev, [key]: !prev[key] }))}
                      />
                      <span>{item}</span>
                    </label>
                  )
                })}
              </article>
            ))}
          </div>
        </section>
      )}

      <div className="week-pill-strip" role="tablist" aria-label="Select booklet week">
        {data.weeks.map((wk) => (
          <button
            key={wk.weekNumber}
            type="button"
            role="tab"
            aria-selected={activeWeek === wk.weekNumber}
            className={activeWeek === wk.weekNumber ? 'active' : ''}
            onClick={() => setActiveWeek(wk.weekNumber)}
          >
            <b>Week {wk.weekNumber}</b>
            <small>{wk.days.length} days</small>
          </button>
        ))}
      </div>

      <div className="booklet-week-head">
        <h4>{currentWeek.title}</h4>
        <span>Daily hydration target: {data.waterGoalGlasses} glasses ({data.waterGoalGlasses * 250} ml)</span>
      </div>

      <div className="booklet-day-grid">
        {currentWeek.days.map((day) => (
          <article className="booklet-day-card" key={day.dayNumber}>
            <header>
              <strong>Day {day.dayNumber}</strong>
              <span>{day.totalKcal} kcal · {day.totalProteinG} g protein</span>
            </header>
            <ul>
              <li><b>Breakfast:</b> {day.breakfast.name}</li>
              <li><b>Lunch:</b> {day.lunch.name}</li>
              <li><b>Dinner:</b> {day.dinner.name}</li>
              <li><b>Snack:</b> {day.snack.name}</li>
            </ul>
            <div className="booklet-workout-box">
              <small>{day.workoutFocus}</small>
              <p>{day.workoutDetail}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
