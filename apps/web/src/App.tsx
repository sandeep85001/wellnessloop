import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import './App.css'
import './glass.css'
import { useGlassTilt } from './useGlassTilt'
import WaterHydrationPanel from './WaterHydrationPanel'
import PlanBookletView from './PlanBookletView'
import HealthProfileEditor from './HealthProfileEditor'
import { validateDraftFields, type ComprehensiveDraft } from './profileValidation'
const HomeCoachStudio = lazy(() => import('./HomeCoachStudio'))

type Screen = 'landing' | 'signup' | 'signin' | 'onboarding' | 'dashboard'
type IntakeDraft = ComprehensiveDraft
type User = { id: number; name: string; email: string }
type FitnessSummary = { averageSpeedKmh: number; paceMinutesPerKm: number } | null
type IntakeResponse = { profile: { id: number; name: string; goal: string }; fitnessSummary: FitnessSummary; planStatus: string }
type Dashboard = {
  user: User
  profile: {
    id: number; display_name: string | null; goal: string; diet_style: string; allergies?: string | null; preferred_foods?: string | null
    age_years?: number | null; height_cm?: number | null; weight_kg?: number | null; target_weight_kg?: number | null
    protein_target_g?: number | null; formula_sex?: string | null; activity_level?: string; training_place: string; training_days: number
    fitness_level?: string | null; sleep_hours?: string | null; stress_level?: number | null; waist_cm?: number | null
    meals_per_day?: number | null; cuisine_preference?: string | null; session_duration_minutes?: number | null; health_notes?: string | null
    walk_distance_km?: number | null; walk_duration_minutes?: number | null; average_speed_kmh?: number | null; pace_minutes_per_km?: number | null
    push_up_count?: number | null; sit_to_stand_count?: number | null
  }
}
type MealPlan = { estimate: null | { restingKcal: number; maintenanceKcal: number; targetKcal: number; method: string; activityFactor: number }; weightGoal: { currentKg: number | null; targetKg: number | null; remainingKg: number | null }; protein: { targetG: number | null; estimatedMenuG: number; remainingG: number | null; recommendedAddOn: null | { name: string; serving: string; servings: number; proteinG: number; kcal: number }; note: string }; meals: Array<{ id: string; slot: string; name: string; portion: string; ingredients: string; servingMultiplier: number; estimatedKcal: number; estimatedProteinG: number; estimatedCarbsG: number; estimatedFatG: number }>; movementDays: Array<{ day: string; focus: string; activities: string[] }>; movementNote: string; totalEstimatedKcal: number; sourceNote: string; safetyNote: string }
type ProgressData = { weights: Array<{ date: string; weightKg: number }>; checkins: Array<{ date: string; waterGlasses: number; movementDone: boolean; planFollowed: boolean }> }
type WorkoutLogItem = { id: number | string; loggedOn: string; dayKey: string; exerciseName: string; setsCompleted: number; repsTarget: string }
type FoodSearchItem = { fdcId: number; name: string; dataType: string; energyKcal: number; proteinG: number; carbohydrateG: number; fatG: number }
type FoodLogData = { date: string; entries: Array<{ fdcId: number; name: string; dataType: string; amountG: number; energyTotal: number; proteinTotal: number; carbohydrateTotal: number; fatTotal: number }>; totals: { energyKcal: number; proteinG: number; carbohydrateG: number; fatG: number } }
type RecipeCard = { id: string; name: string; imageUrl: string; category: string; area: string }
type RecipeDetail = RecipeCard & { instructions: string; ingredients: Array<{ name: string; measure: string }>; sourceUrl: string; attributionUrl: string }
type DashboardTab = 'overview' | 'meal-plan' | 'food-log' | 'move-habits' | 'progress' | 'profile' | 'coach'
type CoachMessage = {
  id: number | string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  actions?: Array<{ label: string; tab: DashboardTab }>
  mode?: 'gemini-rag' | 'rag-fallback'
  sources?: string[]
  model?: string
}
const coachPrompts = ['Build my 30-day meal & diet plan', 'How do I reach my protein goal?', 'What is my Monday Chest & Triceps workout?', 'How should I time water reminders?', 'What is my BMI and resting energy?', 'What should I eat before a workout?', 'Explain active muscle targets in 3D']
const initialDraft: IntakeDraft = {
  name: '', age: '', heightCm: '', weightKg: '', targetWeightKg: '', waistCm: '', proteinTargetG: '', formulaSex: '',
  activityLevel: 'light', goal: 'build_habits', dietStyle: 'no_preference', cuisinePreference: 'balanced', mealsPerDay: '4',
  allergies: '', preferredFoods: '', fitnessLevel: 'beginner', sessionDurationMinutes: '45', trainingPlace: 'home', trainingDays: '4',
  sleepHours: '7_to_8', stressLevel: '5', healthNotes: '', walkDistanceKm: '', walkDurationMinutes: '', pushUps: '', sitToStands: '',
}
const stepNames = ['About you', 'Food rhythm', 'Movement', 'Review']
const goalLabels: Record<string, string> = { build_habits: 'Build consistent habits', improve_stamina: 'Improve stamina', build_strength: 'Build strength', balanced_meals: 'Find balanced meal ideas', support_weight_goal: 'Support a weight goal' }

function Brand() { return <a className="brand" href="#top" aria-label="WellnessLoop home"><span className="brand-mark">w</span><span>wellness<span className="brand-light">loop</span></span></a> }
function LiquidLoader({ label, emojis = ['🥑', '💧', '✨'] }: { label: string; emojis?: [string, string, string] | string[] }) {
  return (
    <div className="wl-loader" role="status" aria-live="polite">
      <div className="wl-loader-emojis" aria-hidden="true">
        {emojis.map((emoji, idx) => (
          <span key={`${emoji}-${idx}`} style={{ animationDelay: `${idx * 0.16}s` }}>{emoji}</span>
        ))}
      </div>
      <b>{label}</b>
      <i className="wl-loader-bar" aria-hidden="true" />
    </div>
  )
}
function localDateKey() { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }

const moveArt = ['/art/modern-gym.jpg', '/art/nature-trail.jpg', '/art/mindful.jpg', '/art/hydration.jpg']
const mealArtById: Record<string, string> = {
  'oats-banana': '/art/oats-banana.jpg',
  'idli-sambar': '/art/idli-sambar.jpg',
  'poha-peas': '/art/poha-peas.jpg',
  'dal-rice': '/art/dal-rice.jpg',
  'chickpea-bowl': '/art/meal-bowl.jpg',
  'tofu-wrap': '/art/tofu-wrap.jpg',
  'paneer-roti': '/art/paneer-roti.jpg',
  'fruit-chana': '/art/fruit-chana.jpg',
  'yogurt-berries': '/art/yogurt-berries.jpg',
  'soy-yogurt-fruit': '/art/yogurt-berries.jpg',
}
function mealArt(id: string, slot: string) {
  if (mealArtById[id]) return { src: mealArtById[id], cls: 'meal-thumb' }
  const key = slot.toLowerCase()
  if (key.includes('break')) return { src: '/art/oats-banana.jpg', cls: 'meal-thumb' }
  if (key.includes('lunch')) return { src: '/art/dal-rice.jpg', cls: 'meal-thumb' }
  if (key.includes('dinner')) return { src: '/art/tofu-wrap.jpg', cls: 'meal-thumb' }
  if (key.includes('snack')) return { src: '/art/fruit-chana.jpg', cls: 'meal-thumb' }
  return { src: '/art/meal-bowl.jpg', cls: 'meal-thumb' }
}

const userAvatars = [
  { id: 'avocado', label: 'Sage Balance', icon: '🌿', gradient: 'linear-gradient(135deg, #2d6a4f, #52b788)' },
  { id: 'striker', label: 'Clinical Slate', icon: '◈', gradient: 'linear-gradient(135deg, #1b4332, #40916c)' },
  { id: 'aura', label: 'Mineral Calm', icon: '◎', gradient: 'linear-gradient(135deg, #0f766e, #5eead4)' },
  { id: 'zen', label: 'Forest Pulse', icon: '🍃', gradient: 'linear-gradient(135deg, #344e41, #588157)' },
  { id: 'runner', label: 'Endurance', icon: '🏃', gradient: 'linear-gradient(135deg, #334155, #0d9488)' },
  { id: 'spark', label: 'Focus Studio', icon: '◆', gradient: 'linear-gradient(135deg, #1e293b, #2d6a4f)' },
] as const

const appCapabilities = [
  {
    tag: '3D BIOMECHANICS & 5-DAY SPLIT',
    title: 'Mon–Fri muscle split with active 3D posture cues',
    desc: 'Structured Chest & Triceps, Back & Biceps, Legs & Glutes, Abs & Shoulders, and Arms days with exact sets, reps, and database set logging.',
    image: '/art/modern-gym.jpg',
  },
  {
    tag: '30-DAY BOOKLET PDF',
    title: '4-week diet, workout & grocery blueprint',
    desc: 'Rotate balanced, allergy-safe meals and progressive workouts across 30 days with an executive multi-page downloadable PDF booklet.',
    image: '/art/paneer-roti.jpg',
  },
  {
    tag: 'GEMINI AI + RAG COACH',
    title: 'Grounded coaching with live database telemetry',
    desc: 'Answers grounded in curated nutrition knowledge plus your saved weight, sleep, stress, water check-ins, and food logs.',
    image: '/art/nature-trail.jpg',
  },
  {
    tag: '3D HYDRATION & ALERTS',
    title: 'Animated 3D water tank & smart reminders',
    desc: 'Track daily milliliters with a live 3D liquid wave vessel, timed cadence alerts, gentle audio cues, and browser notifications.',
    image: '/art/hydration.jpg',
  },
] as const

const landingPillars = [
  {
    id: 'nourish',
    emoji: '🥗',
    label: 'Nourish',
    badge: '30-DAY NUTRITION & USDA LOG',
    title: 'Structured meals calibrated to your profile.',
    description: 'Mifflin–St Jeor energy targets, allergy-safe 30-day booklets, and instant gram-precision logging from local staples, Open Food Facts & USDA.',
    image: '/art/meal-bowl.jpg',
    alt: 'A balanced ceramic meal bowl with greens, egg, avocado, and roasted sweet potato',
    highlights: ['30-Day Booklet PDF', 'USDA + OFF Lookup', 'TheMealDB Recipes'],
  },
  {
    id: 'move',
    emoji: '◆',
    label: 'Move',
    badge: '3D BIOMECHANICS & 5-DAY SPLIT',
    title: 'Clear weekly splits, sets, reps & 3D alignment.',
    description: 'Follow structured Monday–Sunday muscle splits in the 3D Biomechanics Lab and log completed sets straight to PostgreSQL.',
    image: '/art/modern-gym.jpg',
    alt: 'Modern architectural daylight fitness studio with matte squat rack and oak flooring overlooking greenery',
    highlights: ['5-Day Structured Split', 'Set & Rep Logging', 'Target Muscle 3D Rig'],
  },
  {
    id: 'hydrate',
    emoji: '💧',
    label: 'Hydrate',
    badge: '3D LIQUID TRACKER & ALERTS',
    title: 'Stay steady with live hydration telemetry.',
    description: 'Watch your 3D water vessel fill across the day and turn on customizable browser reminders with audio chime alerts.',
    image: '/art/nature-trail.jpg',
    alt: 'Serene sunlit forest trail with warm morning light and fresh greenery',
    highlights: ['3D Liquid Vessel', 'Timed Reminders', 'Browser Alerts'],
  },
  {
    id: 'reset',
    emoji: '🌿',
    label: 'Coach',
    badge: 'GEMINI 4 + WELLNESS RAG',
    title: 'Evidence-informed AI guidance anytime.',
    description: 'Consult your Wellness RAG coach for protein swaps, recovery adjustments, sleep/stress habits, and BMI context.',
    image: '/art/mindful.jpg',
    alt: 'A calm morning stretch on a mat in soft natural sunlight',
    highlights: ['Gemini 4 + RAG', 'Live Telemetry Context', 'Clinical Boundaries'],
  },
] as const

function PrintableMealSheet({ plan, dashboard, user }: { plan: MealPlan; dashboard: Dashboard | null; user: User | null }) {
  const name = dashboard?.profile.display_name || user?.name || 'WellnessLoop member'
  const printedDate = new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  return <section className="print-sheet" aria-label="Printable daily meal plan">
    <header className="print-header"><div className="print-brand"><span className="print-brand-mark">w</span><span>wellnessloop</span></div><span className="print-date">{printedDate}</span></header>
    <section className="print-intro"><span className="print-kicker">YOUR DAILY WELLNESS PLAN</span><h1>A day that works for you, {name}.</h1><p>A clear, flexible meal outline built from your profile. Use it as a starting point and adjust portions to your needs.</p></section>
    <section className="print-summary"><article><small>DAILY PLAN ESTIMATE</small><strong>{plan.totalEstimatedKcal.toLocaleString()} <i>kcal</i></strong></article><article><small>PROTEIN GOAL</small><strong>{plan.protein.targetG ? `${plan.protein.targetG} g` : 'Not set'}</strong><span>{plan.protein.estimatedMenuG} g estimated in meals</span></article><article><small>WEIGHT JOURNEY</small><strong>{plan.weightGoal.currentKg ? `${plan.weightGoal.currentKg} kg` : '—'}{plan.weightGoal.targetKg ? ` → ${plan.weightGoal.targetKg} kg` : ''}</strong></article></section>
    <div className="print-section-title"><div><span>01</span><h2>Your meal rhythm</h2></div><small>Portions and nutrition are estimates</small></div>
    <section className="print-meals">{plan.meals.map((meal, index) => <article className="print-meal" key={meal.id}><div className="print-meal-head"><span className="print-meal-number">{String(index + 1).padStart(2, '0')}</span><div><small>{meal.slot.toUpperCase()}</small><h3>{meal.name}</h3></div><strong>{meal.estimatedKcal} <i>kcal</i></strong></div><p>{meal.portion}</p><div className="print-macros"><span>Protein <b>{meal.estimatedProteinG} g</b></span><span>Carbs <b>{meal.estimatedCarbsG} g</b></span><span>Fat <b>{meal.estimatedFatG} g</b></span></div></article>)}</section>
    {plan.protein.recommendedAddOn && <aside className="print-addon"><span>OPTIONAL PROTEIN TOP-UP</span><b>{plan.protein.recommendedAddOn.name}</b><p>{plan.protein.recommendedAddOn.servings} × {plan.protein.recommendedAddOn.serving} · about {plan.protein.recommendedAddOn.proteinG} g protein</p></aside>}
    <section className="print-notes"><h2>Keep it practical</h2><ul><li>Swap ingredients for foods you enjoy and can access.</li><li>Check food labels and confirm ingredients, especially for allergies.</li><li>Calories and macros are estimates; preparation and brands change the totals.</li></ul></section>
    <footer className="print-footer"><span>WELLNESSLOOP · GENERAL WELLNESS, NOT MEDICAL CARE</span><span>Estimates are not a medical diet prescription. Talk with a qualified professional about personal nutrition needs.</span></footer>
  </section>
}

function FoodLogPage({ plan, onViewPlan }: { plan: MealPlan | null; onViewPlan: () => void }) {
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<FoodSearchItem[]>([])
  const [selected, setSelected] = useState<FoodSearchItem | null>(null)
  const [amount, setAmount] = useState('100')
  const [log, setLog] = useState<FoodLogData | null>(null)
  const [searchingFood, setSearchingFood] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function reloadLog() {
    const response = await fetch(`/api/v1/food-log?date=${localDateKey()}`)
    const body = await response.json()
    if (!response.ok) throw new Error(body.message ?? 'Could not load today’s food log.')
    setLog(body as FoodLogData)
  }
  useEffect(() => { void reloadLog().catch((error) => setMessage(error instanceof Error ? error.message : 'Food log unavailable.')) }, [])
  useEffect(() => {
    const cleaned = query.trim()
    if (cleaned.length < 2 || selected) { setSuggestions([]); setSearchingFood(false); return }
    const controller = new AbortController()
    setSearchingFood(true)
    const timer = window.setTimeout(() => {
      void fetch(`/api/v1/foods/search?query=${encodeURIComponent(cleaned)}`, { signal: controller.signal }).then(async (response) => {
        const body = await response.json()
        if (!response.ok) throw new Error(body.message ?? 'Food search is unavailable.')
        setSuggestions((body.items ?? []) as FoodSearchItem[])
      }).catch((error) => { if (error.name !== 'AbortError') setMessage(error instanceof Error ? error.message : 'Food search is unavailable.') }).finally(() => setSearchingFood(false))
    }, 180)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, selected])

  async function addEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!selected) return
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/v1/food-log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fdcId: selected.fdcId, amountG: amount, eatenOn: localDateKey() }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not save this food.')
      setSelected(null); setQuery(''); setAmount('100'); await reloadLog(); setMessage('Added to today’s food log.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not save this food.') }
    finally { setBusy(false) }
  }

  const quickFoodPicks = ['Banana', 'Boiled egg', 'Oats', 'Cooked rice', 'Paneer', 'Chicken breast', 'Lentils', 'Avocado']
  const amountNumber = Number(amount) || 0
  return <section className="food-log-page page-enter"><div className="page-title-row"><div><span className="eyebrow">INSTANT FOOD INDEX · OPEN FOOD FACTS · USDA</span><h1>What did you eat?</h1><p>Search any food for instant per-100g macros, or tap a quick staple below.</p></div><div className="food-orb" aria-hidden="true">🥑</div></div>
    <div className="food-goal-card glass-panel"><div><span className="eyebrow">TODAY’S PLAN</span><h2>{plan?.estimate ? `${plan.estimate.targetKcal.toLocaleString()} kcal` : 'Build your daily meal plan'}</h2><p>{plan?.protein.targetG ? `Protein goal ${plan.protein.targetG} g · based on your profile` : 'Your meal and protein targets appear here when available.'}</p></div><button className="text-button" onClick={onViewPlan}>View meal plan →</button>{plan?.protein.targetG && <div className="food-goal-progress"><span>Protein <b>{(log?.totals.proteinG ?? 0).toFixed(0)} / {plan.protein.targetG} g</b></span><i><em style={{ width: `${Math.min(100, ((log?.totals.proteinG ?? 0) / plan.protein.targetG) * 100)}%` }}/></i></div>}</div>
    <div className="food-log-layout"><div className="food-search-panel glass-panel"><label className="search-label" htmlFor="food-search">Find a food</label><div className="food-search-wrap"><span>⌕</span><input id="food-search" value={query} onChange={(event) => { setSelected(null); setQuery(event.target.value); setMessage('') }} placeholder="Try banana, paneer, oats, chicken…" autoComplete="off"/>{query && <button onClick={() => { setQuery(''); setSelected(null); setSuggestions([]) }} aria-label="Clear search">×</button>}</div><div className="quick-food-chips" aria-label="Popular staples">{quickFoodPicks.map((item) => <button key={item} type="button" onClick={() => { setSelected(null); setQuery(item); setMessage('') }}>{item}</button>)}</div>{suggestions.length > 0 && <div className="food-suggestions" role="listbox">{suggestions.map((item) => <button key={item.fdcId} onClick={() => { setSelected(item); setSuggestions([]) }} role="option"><span><b>{item.name}</b><small>{item.dataType} · per 100 g</small></span><strong>{Math.round(item.energyKcal)} kcal</strong></button>)}</div>}{query.length > 1 && suggestions.length === 0 && !selected && (searchingFood ? <LiquidLoader label="Searching instant & live food databases…" emojis={['🔍', '🥑', '✨']} /> : <p className="search-hint">No matching foods found yet. Try a simpler food name like banana or oats.</p>)}
      {selected && <form className="selected-food-card" onSubmit={(event) => void addEntry(event)}><div><span className="eyebrow">SELECTED FOOD RECORD</span><h2>{selected.name}</h2><p>{Math.round(selected.energyKcal)} kcal · {selected.proteinG.toFixed(1)} g protein per 100 g</p></div><label className="field">Amount eaten <span className="unit">grams</span><input type="number" min="1" max="5000" step="1" value={amount} onChange={(event) => setAmount(event.target.value)} required/></label><div className="selected-preview"><span>Energy <b>{(selected.energyKcal * amountNumber / 100).toFixed(0)} kcal</b></span><span>Protein <b>{(selected.proteinG * amountNumber / 100).toFixed(1)} g</b></span><span>Carbs <b>{(selected.carbohydrateG * amountNumber / 100).toFixed(1)} g</b></span><span>Fat <b>{(selected.fatG * amountNumber / 100).toFixed(1)} g</b></span></div><button className="submit-button" disabled={busy}>{busy ? 'Saving…' : 'Add to today'} <span>＋</span></button></form>}
      <div className="api-credit">Nutrition records: Quick Reference Index, <a href="https://world.openfoodfacts.org/" target="_blank" rel="noreferrer">Open Food Facts</a>, and <a href="https://fdc.nal.usda.gov/" target="_blank" rel="noreferrer">USDA FoodData Central</a>. Values are reference estimates.</div></div>
      <div className="food-totals-card glass-panel"><span className="eyebrow">TODAY · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span><h2>Your food log</h2><div className="food-energy"><strong>{Math.round(log?.totals.energyKcal ?? 0)}</strong><span>kcal logged</span></div><div className="macro-bars"><div><span>Protein <b>{(log?.totals.proteinG ?? 0).toFixed(1)} g</b></span><i><em style={{ width: `${Math.min(100, (log?.totals.proteinG ?? 0) / 1.2)}%` }}/></i></div><div><span>Carbohydrates <b>{(log?.totals.carbohydrateG ?? 0).toFixed(1)} g</b></span><i><em style={{ width: `${Math.min(100, (log?.totals.carbohydrateG ?? 0) / 3)}%` }}/></i></div><div><span>Fat <b>{(log?.totals.fatG ?? 0).toFixed(1)} g</b></span><i><em style={{ width: `${Math.min(100, (log?.totals.fatG ?? 0) / 1)}%` }}/></i></div></div><div className="logged-food-list">{log?.entries.length ? log.entries.map((entry, index) => <article key={`${entry.fdcId}-${index}`}><span className="food-dot">✦</span><div><b>{entry.name}</b><small>{entry.amountG} g · {entry.dataType}</small></div><strong>{Math.round(entry.energyTotal)} kcal</strong></article>) : <div className="food-empty">Your day is a blank canvas.<br/>Add your first food to start tracking.</div>}</div><small className="food-log-note">These totals describe foods you logged; they are not a daily target.</small></div></div>{message && <p className="dashboard-message" role="status">{message}</p>}
</section>
}

function RecipeGallery({ profile }: { profile: Dashboard['profile'] | null }) {
  const [recipes, setRecipes] = useState<RecipeCard[]>([])
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<RecipeDetail | null>(null)
  const [loadingRecipe, setLoadingRecipe] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const preferredIngredient = profile?.preferred_foods?.split(',').map((food) => food.trim()).find(Boolean) ?? ''
  const dietLabel = profile?.diet_style?.replace('_', ' ') ?? 'balanced'
  const fitReason = query.trim()
    ? `Showing recipe results for “${query.trim()}”. Use your saved diet and ingredient preferences as a guide, then check the ingredient list.`
    : preferredIngredient
    ? `We’ll look for recipes featuring ${preferredIngredient}, based on your saved food preferences.`
    : profile?.diet_style === 'vegan'
      ? 'Plant-forward inspiration based on your vegan preference. Check every ingredient before cooking.'
      : profile?.diet_style === 'pescatarian'
        ? 'Seafood and plant-forward inspiration based on your pescatarian preference.'
        : `Ideas from the ${dietLabel} collection, matched to your saved food preference.`
  useEffect(() => {
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (query.trim()) params.set('query', query.trim())
    else if (preferredIngredient) params.set('ingredient', preferredIngredient)
    if (profile?.diet_style) params.set('dietStyle', profile.diet_style)
    const timer = window.setTimeout(() => {
      setBusy(true)
      void fetch(`/api/v1/recipes/discover${params.size ? `?${params}` : ''}`, { signal: controller.signal }).then(async (response) => { const body = await response.json(); if (!response.ok) throw new Error(body.message ?? 'Recipe ideas unavailable.'); setRecipes(body.items as RecipeCard[]) }).catch((error) => { if (error.name !== 'AbortError') setMessage(error instanceof Error ? error.message : 'Recipe ideas unavailable.') }).finally(() => setBusy(false))
    }, query ? 500 : 0)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, preferredIngredient, profile?.diet_style])
  async function openRecipe(id: string) {
    setLoadingRecipe(id); setMessage('')
    try { const response = await fetch(`/api/v1/recipes/${id}`); const body = await response.json(); if (!response.ok) throw new Error(body.message ?? 'Could not load recipe.'); setChosen(body as RecipeDetail) }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load recipe.') }
    finally { setLoadingRecipe('') }
  }
  return <section className="recipe-discovery"><div className="recipe-title-row"><div><span className="eyebrow">FRESH INSPIRATION · THEMEALDB</span><h2>Ideas picked for your food style.</h2><p>{fitReason} Recipe photos and steps are inspiration, not verified nutrition data. Check ingredient lists for allergens.</p></div><label className="recipe-search"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search a recipe…"/></label></div>{busy && recipes.length === 0 ? <LiquidLoader label="Finding bright recipe ideas…" emojis={['🍲', '🥗', '✨']} /> : <div className="recipe-gallery">{recipes.slice(0, 8).map((recipe, index) => <button className="recipe-photo-card" key={recipe.id} onClick={() => void openRecipe(recipe.id)} style={{ animationDelay: `${index * 65}ms` }}><img src={recipe.imageUrl} alt={recipe.name} loading="lazy"/><span className="recipe-photo-overlay"><small>{recipe.area || recipe.category}</small><b>{recipe.name}</b><i>View recipe ↗</i></span>{loadingRecipe === recipe.id && <span className="recipe-loading">Loading…</span>}</button>)}</div>}{recipes.length === 0 && !busy && <p className="search-hint">No recipe match found. Try a broader name like rice, chicken, curry, or pasta.</p>}<div className="api-credit">Recipe text and images by <a href="https://www.themealdb.com/" target="_blank" rel="noreferrer">TheMealDB</a>.</div>{message && <p className="dashboard-message">{message}</p>}{chosen && <div className="recipe-modal-backdrop" role="presentation" onClick={() => setChosen(null)}><article className="recipe-modal" role="dialog" aria-modal="true" aria-label={chosen.name} onClick={(event) => event.stopPropagation()}><button className="recipe-close" onClick={() => setChosen(null)} aria-label="Close recipe">×</button><img className="recipe-detail-image" src={chosen.imageUrl} alt={chosen.name}/><div className="recipe-detail-content"><span className="eyebrow">{chosen.area} · {chosen.category}</span><h2>{chosen.name}</h2><h3>Ingredients</h3><ul className="recipe-ingredients">{chosen.ingredients.map((item, index) => <li key={`${item.name}-${index}`}><span>{item.name}</span><b>{item.measure}</b></li>)}</ul><h3>Method</h3><p className="recipe-instructions">{chosen.instructions}</p>{chosen.sourceUrl && <a className="text-button" href={chosen.sourceUrl} target="_blank" rel="noreferrer">Open original recipe ↗</a>}<div className="api-credit">Recipe source: <a href={chosen.attributionUrl} target="_blank" rel="noreferrer">TheMealDB</a></div></div></article></div>}</section>
}

function CoachChat({ dashboard, onNavigate, onClose }: { dashboard: Dashboard | null; onNavigate: (tab: DashboardTab) => void; onClose: () => void }) {
  const [messages, setMessages] = useState<CoachMessage[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [typing, setTyping] = useState(false)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [error, setError] = useState('')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const firstName = dashboard?.profile.display_name?.split(/\s+/)[0] || dashboard?.user.name?.split(/\s+/)[0] || 'there'
  const filteredPrompts = coachPrompts.filter((prompt) => !input.trim() || prompt.toLowerCase().includes(input.toLowerCase()) || input.toLowerCase().split(/\s+/).some((word) => word.length > 2 && prompt.toLowerCase().includes(word)))

  useEffect(() => {
    let active = true
    setLoadingHistory(true)
    void fetch('/api/v1/chat/history').then(async (response) => {
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not load coach history.')
      if (active) setMessages((body.messages as CoachMessage[]).length ? body.messages as CoachMessage[] : [{ id: 'welcome', role: 'assistant', content: `Hey ${firstName}! ✨ I’ve got your saved wellness plan in view. Ask me about meals, protein, hydration, BMI, or your 3D anime coach. Tiny steps count here.`, createdAt: new Date().toISOString(), actions: [{ label: 'See my meal plan', tab: 'meal-plan' }, { label: 'Workout ideas', tab: 'move-habits' }] }])
    }).catch((cause) => { if (active) { setError(cause instanceof Error ? cause.message : 'Coach history is unavailable.'); setMessages([{ id: 'welcome', role: 'assistant', content: `Hey ${firstName}! I can help you explore your meals, protein, movement, and progress.`, createdAt: new Date().toISOString() }]) } }).finally(() => { if (active) setLoadingHistory(false) })
    return () => { active = false }
  }, [firstName])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, typing])

  async function sendMessage(event?: FormEvent<HTMLFormElement>, suggestion?: string) {
    event?.preventDefault()
    const text = (suggestion ?? input).trim()
    if (!text || busy) return
    setBusy(true); setTyping(true); setError(''); setShowSuggestions(false)
    const localUserMessage: CoachMessage = { id: `u-${Date.now()}`, role: 'user', content: text, createdAt: new Date().toISOString() }
    setMessages((current) => [...current, localUserMessage])
    setInput('')
    try {
      const response = await fetch('/api/v1/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: text }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'The coach could not reply.')
      const createdAt = body.createdAt ?? new Date().toISOString()
      setMessages((current) => [
        ...current,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: body.reply,
          createdAt,
          actions: body.actions ?? [],
          mode: body.mode,
          sources: body.sources ?? [],
          model: body.model,
        },
      ])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not send this message.') }
    finally { setTyping(false); setBusy(false) }
  }

  return <section className="coach-page page-enter" aria-label="WellnessLoop AI coach">
    <header className="coach-header glass-panel"><div className="coach-header-avatar"><span className="coach-emblem">◆</span><span/></div><div className="coach-header-copy"><span className="eyebrow">GEMINI 4 + WELLNESS RAG COACH</span><h1>Evidence-grounded daily coaching.</h1><p>Meals, 30-day schedule, protein pacing, hydration &amp; trends—connected to your live database profile.</p></div><div className="coach-header-actions"><span className="coach-local-badge"><i/> TELEMETRY + RAG</span><button className="coach-back-button" onClick={onClose}>← Back</button></div><div className="coach-header-orb" aria-hidden="true">✦</div></header>
    <div className="coach-chat-shell glass-panel"><div className="coach-chat-topline"><div><span>◆</span><b>WellnessLoop RAG Coach</b><small>Retrieves nutrition guides + your live logs</small></div><span className="coach-secure-note">🔒 Private to your account</span></div>
      <div className="coach-message-list" aria-live="polite">{loadingHistory && <LiquidLoader label="Loading your RAG knowledge & profile telemetry…" emojis={['◆', '🥗', '💧']} />}{messages.map((message) => <article className={`coach-message ${message.role}`} key={message.id}><div className="coach-message-avatar">{message.role === 'assistant' ? <span>◆</span> : <span>{(dashboard?.profile.display_name || dashboard?.user.name || 'Y').slice(0, 1).toUpperCase()}</span>}</div><div className="coach-message-body"><div className="coach-bubble">{message.content}</div>{message.role === 'assistant' && message.sources && message.sources.length > 0 && <div className="coach-rag-meta"><b className={message.mode === 'gemini-rag' ? 'rag-live' : 'rag-local'}>{message.mode === 'gemini-rag' ? 'Gemini 4 + RAG' : 'Wellness RAG'}</b>{message.sources.map((src) => <span key={`${message.id}-${src}`}>{src}</span>)}</div>}{message.role === 'assistant' && message.actions && message.actions.length > 0 && <div className="coach-actions">{message.actions.map((item) => <button key={`${message.id}-${item.tab}`} onClick={() => onNavigate(item.tab)}>{item.label}<span>↗</span></button>)}</div>}<small className="coach-message-time">{new Date(message.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</small></div></article>)}{typing && <article className="coach-message assistant"><div className="coach-message-avatar"><span>◆</span></div><div className="coach-typing-bubble" aria-label="Coach is thinking"><i/><i/><i/><span>Retrieving profile telemetry &amp; RAG guides…</span></div></article>}<div ref={bottomRef}/></div>
      {error && <p className="coach-error" role="alert">{error}</p>}
      <div className="coach-composer-area">{showSuggestions && filteredPrompts.length > 0 && <div className="coach-typeahead" role="listbox" aria-label="Suggested questions">{filteredPrompts.slice(0, 4).map((prompt) => <button key={prompt} role="option" onMouseDown={(event) => event.preventDefault()} onClick={() => { setInput(prompt); setShowSuggestions(false) }}><span>✦</span>{prompt}<i>↗</i></button>)}</div>}<div className="coach-prompt-chips" aria-label="Try asking">{coachPrompts.slice(0, 3).map((prompt) => <button key={prompt} onClick={() => void sendMessage(undefined, prompt)} disabled={busy}>{prompt}</button>)}</div><form className="coach-composer" onSubmit={(event) => void sendMessage(event)}><div className="coach-input-emoji" aria-hidden="true">💬</div><input value={input} maxLength={1000} onChange={(event) => setInput(event.target.value)} onFocus={() => setShowSuggestions(true)} onBlur={() => window.setTimeout(() => setShowSuggestions(false), 140)} onKeyDown={(event) => { if (event.key === 'Escape') setShowSuggestions(false) }} placeholder="Ask about your 30-day plan, protein, water reminders, or food logs…" aria-label="Message your wellness coach"/><span className="coach-character-sparkle" aria-hidden="true">◆</span><button type="submit" disabled={!input.trim() || busy} aria-label="Send message">{busy ? '…' : '↑'}</button></form><div className="coach-composer-foot"><span>Grounded in live logs + Wellness Knowledge RAG</span><span>{input.length}/1000</span></div></div>
    </div><p className="coach-disclaimer">General wellness guidance only. This coach can’t diagnose, prescribe, or replace a clinician or registered dietitian.</p>
  </section>
}

function ProgressInsights({ profile, weights, checkins }: { profile: Dashboard['profile'] | undefined; weights: ProgressData['weights']; checkins: ProgressData['checkins'] }) {
  const asFiniteNumber = (value: number | string | null | undefined): number | null => {
    if (value === null || value === undefined || value === '') return null
    const result = Number(value)
    return Number.isFinite(result) ? result : null
  }
  const heightCm = asFiniteNumber(profile?.height_cm)
  const heightM = heightCm ? heightCm / 100 : 0
  const current = asFiniteNumber(weights.at(-1)?.weightKg ?? profile?.weight_kg)
  const start = asFiniteNumber(weights[0]?.weightKg ?? profile?.weight_kg)
  const target = asFiniteNumber(profile?.target_weight_kg)
  const bmi = current && heightM ? current / (heightM * heightM) : null
  const targetBmi = target && heightM ? target / (heightM * heightM) : null
  const age = profile?.age_years ?? 0
  const bmiLabel = bmi === null ? 'Add height and weight' : age < 20 ? 'BMI estimate · adult category not shown' : bmi < 18.5 ? 'Below adult reference range' : bmi < 25 ? 'Within adult reference range' : bmi < 30 ? 'Above adult reference range' : 'Higher adult reference range'
  const goalProgress = start !== null && current !== null && target !== null && start !== target
    ? Math.max(0, Math.min(100, ((target < start ? start - current : current - start) / Math.abs(start - target)) * 100))
    : target !== null && current !== null && current === target ? 100 : 0
  const left = current !== null && target !== null ? Math.abs(current - target) : null
  const change = current !== null && start !== null ? current - start : null
  const recentCheckins = checkins.filter((item) => {
    const days = (new Date(`${localDateKey()}T12:00:00`).getTime() - new Date(`${item.date}T12:00:00`).getTime()) / 86400000
    return days >= 0 && days < 7
  }).length
  const marker = bmi === null ? 0 : Math.max(0, Math.min(100, ((bmi - 15) / 25) * 100))
  const circumference = 232.5
  return <>
    <section className="progress-insights" aria-label="BMI and weight goal progress">
      <article className="dashboard-card bmi-insight-card"><div className="insight-heading"><div><span className="eyebrow">BODY MASS INDEX · ESTIMATE</span><h2>Your BMI snapshot</h2></div><span className="insight-icon">⌁</span></div><div className="bmi-main"><strong>{bmi === null ? '—' : bmi.toFixed(1)}</strong><span>{bmiLabel}</span></div>{age >= 20 && <><div className="bmi-spectrum" aria-label="Adult BMI reference spectrum"><i style={{ left: `${marker}%` }}/></div><div className="bmi-spectrum-labels"><span>Lower</span><span>Adult reference</span><span>Higher</span></div></>}<div className="bmi-target-note">{targetBmi !== null ? <>At your goal weight of <b>{target} kg</b>, BMI would be about <b>{targetBmi.toFixed(1)}</b> at the same height.</> : 'Add a goal weight to see the BMI estimate at that weight.'}</div><small className="insight-footnote">BMI = weight ÷ height². It is a screening measure, not a diagnosis; it does not measure body composition.</small></article>
      <article className="dashboard-card goal-insight-card"><div className="insight-heading"><div><span className="eyebrow">YOUR WEIGHT JOURNEY</span><h2>Progress toward your goal</h2></div><button className="progress-print-button" onClick={() => window.print()} aria-label="Print progress report">⤓ <span>Print</span></button></div><div className="goal-ring-row"><div className="goal-ring" role="img" aria-label={`${Math.round(goalProgress)} percent toward weight goal`}><svg viewBox="0 0 100 100"><circle className="goal-ring-track" cx="50" cy="50" r="37"/><circle className="goal-ring-value" cx="50" cy="50" r="37" style={{ strokeDasharray: `${circumference * goalProgress / 100} ${circumference}` }}/></svg><div><b>{target === null ? '—' : `${Math.round(goalProgress)}%`}</b><small>{target === null ? 'set goal' : 'to goal'}</small></div></div><div className="goal-numbers"><div><small>CURRENT</small><b>{current === null ? '—' : `${current.toFixed(1)} kg`}</b></div><span>↓</span><div><small>GOAL</small><b>{target === null ? 'Not set' : `${target.toFixed(1)} kg`}</b></div></div></div><div className="goal-progress-track" role="progressbar" aria-label="Weight goal progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goalProgress)}><i style={{ width: `${goalProgress}%` }}/></div><div className="goal-progress-meta"><span>{start === null ? 'Log your starting weight' : `Start ${start.toFixed(1)} kg`}</span><b>{left === null ? 'Set a goal weight' : left < .05 ? 'Goal reached' : `${left.toFixed(1)} kg to goal`}</b></div><div className="journey-stat-row"><span>{change === null ? 'No weight trend yet' : `${change > 0 ? '+' : ''}${change.toFixed(1)} kg since start`}</span><span>{recentCheckins} check-ins this week</span></div><small className="insight-footnote">Progress is calculated from logged weights. Future weight or BMI changes are not guaranteed by following a meal plan.</small></article>
    </section>
    <section className="progress-print-sheet" aria-label="Printable wellness progress report"><header className="progress-report-header"><div className="print-brand"><span className="print-brand-mark">w</span><span>wellnessloop · progress</span></div><span>{new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span></header><h1>Your progress snapshot</h1><p className="progress-report-name">Prepared for {profile?.display_name || 'WellnessLoop member'} · Weight and BMI estimates from your saved profile and logged entries.</p><div className="progress-report-stats"><article><small>CURRENT BMI</small><b>{bmi === null ? 'Not available' : bmi.toFixed(1)}</b><span>{bmiLabel}</span></article><article><small>WEIGHT GOAL PROGRESS</small><b>{target === null ? 'Goal not set' : `${Math.round(goalProgress)}%`}</b><span>{current !== null && target !== null ? `${current.toFixed(1)} kg current · ${target.toFixed(1)} kg goal` : 'Add weight and goal to calculate'}</span></article><article><small>BMI AT GOAL WEIGHT</small><b>{targetBmi === null ? 'Not available' : targetBmi.toFixed(1)}</b><span>Estimate at the same height; not a forecast</span></article></div><div className="progress-report-bar"><span>Weight goal progress</span><i><em style={{ width: `${goalProgress}%` }}/></i><b>{left === null ? 'No goal weight set' : `${left.toFixed(1)} kg remaining`}</b></div><h2>Recent weight entries</h2>{weights.length ? <table className="progress-report-table"><thead><tr><th>Date</th><th>Weight</th><th>Estimated BMI</th></tr></thead><tbody>{weights.slice(-12).reverse().map((entry) => <tr key={`print-${entry.date}`}><td>{entry.date}</td><td>{entry.weightKg.toFixed(1)} kg</td><td>{heightM ? (entry.weightKg / (heightM * heightM)).toFixed(1) : '—'}</td></tr>)}</tbody></table> : <p>No weight entries logged yet.</p>}<p className="progress-report-note">BMI is weight in kilograms divided by height in meters squared. It is a screening measure, not a diagnosis, and it does not measure body composition. Weight trends and goal estimates are informational; they do not predict a particular result from a diet or exercise plan. Discuss personal health questions with a qualified clinician.</p><footer className="progress-report-footer">WELLNESSLOOP · GENERAL WELLNESS · NOT MEDICAL CARE</footer></section>
  </>
}

function DashboardScreen({
  dashboard,
  user,
  draft,
  onDraftChange,
  onProfileSaved,
  onLogout,
  initialTab = 'overview',
}: {
  dashboard: Dashboard | null
  user: User | null
  draft: IntakeDraft
  onDraftChange: <K extends keyof IntakeDraft>(key: K, value: IntakeDraft[K]) => void
  onProfileSaved: () => Promise<void>
  onLogout: () => void
  initialTab?: DashboardTab
}) {
  const [tab, setTab] = useState<DashboardTab>(initialTab)
  const [mealViewMode, setMealViewMode] = useState<'today' | '30day'>('today')
  const [coachReturnTab, setCoachReturnTab] = useState<DashboardTab>('overview')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [plan, setPlan] = useState<MealPlan | null>(null)
  const [planLoaded, setPlanLoaded] = useState(false)
  const [avatarId, setAvatarId] = useState<string>(() => localStorage.getItem('wl_user_avatar') ?? 'striker')
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false)
  const [progress, setProgress] = useState<ProgressData>({ weights: [], checkins: [] })
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLogItem[]>([])
  const [weight, setWeight] = useState('')
  const [water, setWater] = useState(6)
  const [movement, setMovement] = useState(false)
  const [followed, setFollowed] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [tab])

  function openCoach() {
    if (tab !== 'coach') setCoachReturnTab(tab)
    setTab('coach')
    setMobileNavOpen(false)
  }

  async function loadProgress() {
    const [progRes, wRes] = await Promise.all([
      fetch('/api/v1/progress'),
      fetch(`/api/v1/workouts/logs?date=${localDateKey()}`),
    ])
    const body = await progRes.json()
    if (!progRes.ok) throw new Error(body.message ?? 'Could not load progress.')
    setProgress(body as ProgressData)
    const today = (body as ProgressData).checkins.find((item) => item.date === localDateKey())
    if (today) { setWater(today.waterGlasses); setMovement(today.movementDone); setFollowed(today.planFollowed) }
    if (wRes.ok) {
      const wBody = await wRes.json() as { logs?: WorkoutLogItem[] }
      setWorkoutLogs(wBody.logs ?? [])
    }
  }

  useEffect(() => {
    void loadProgress().catch((cause) => setMessage(cause instanceof Error ? cause.message : 'Could not load progress.'))
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    }
  }, [])
  useEffect(() => {
    if (!['meal-plan', 'food-log'].includes(tab) || plan || planLoaded) return
    const controller = new AbortController()
    setBusy(true)
    void fetch('/api/v1/plan', { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json()
        if (!response.ok) throw new Error(body.message ?? 'Could not build your meal ideas.')
        setPlan(body as MealPlan)
      })
      .catch((cause) => {
        if ((cause as { name?: string }).name !== 'AbortError') {
          setMessage(cause instanceof Error ? cause.message : 'Could not build your meal ideas.')
        }
      })
      .finally(() => {
        setPlanLoaded(true)
        setBusy(false)
      })
    return () => controller.abort()
  }, [tab, plan, planLoaded])

  async function saveWeight(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/v1/progress/weight', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ weightKg: weight, date: localDateKey() }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not save your weight.')
      setWeight(''); await loadProgress(); setMessage('Weight entry saved for today.')
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Could not save your weight.') }
    finally { setBusy(false) }
  }

  async function saveWaterCount(nextWater: number) {
    setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/v1/progress/checkin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: localDateKey(), waterGlasses: nextWater, movementDone: movement, planFollowed: followed }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not update water intake.')
      await loadProgress(); setMessage(`Hydration updated: ${nextWater} glasses (${nextWater * 250} ml) saved.`)
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Could not save water intake.') }
    finally { setBusy(false) }
  }

  async function saveCheckin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage('')
    try {
      const response = await fetch('/api/v1/progress/checkin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: localDateKey(), waterGlasses: water, movementDone: movement, planFollowed: followed }) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not save today’s check-in.')
      await loadProgress(); setMessage('Today’s check-in saved. Nice work showing up.')
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Could not save today’s check-in.') }
    finally { setBusy(false) }
  }

  const weights = progress.weights
  const minWeight = weights.length ? Math.min(...weights.map((item) => item.weightKg)) : 0
  const maxWeight = weights.length ? Math.max(...weights.map((item) => item.weightKg)) : 0
  const spread = Math.max(maxWeight - minWeight, 1)
  const points = weights.map((item, index) => `${weights.length === 1 ? 50 : 35 + index * (510 / (weights.length - 1))},${155 - ((item.weightKg - minWeight) / spread) * 112}`).join(' ')
  const consistency = progress.checkins.filter((item) => { const ageDays = (new Date(`${localDateKey()}T12:00:00`).getTime() - new Date(`${item.date}T12:00:00`).getTime()) / 86400000; return ageDays >= 0 && ageDays < 7 }).length

  const displayName = user?.name || dashboard?.user.name || 'Welcome'
  const activeAvatar = userAvatars.find((item) => item.id === avatarId) ?? userAvatars[1]
  function chooseAvatar(id: string) {
    setAvatarId(id)
    localStorage.setItem('wl_user_avatar', id)
    setAvatarMenuOpen(false)
  }
  return <div className="app-shell dashboard-shell">
    <aside className={`dashboard-sidebar ${mobileNavOpen ? 'is-open' : ''}`}><Brand/><span className="sidebar-label">YOUR SPACE</span><nav className="sidebar-nav" aria-label="Main navigation">
      <button className={tab === 'overview' ? 'active' : ''} onClick={() => { setTab('overview'); setMobileNavOpen(false) }}><i>⌂</i><span>Overview</span></button>
      <button className={tab === 'meal-plan' ? 'active' : ''} onClick={() => { setTab('meal-plan'); setMobileNavOpen(false) }}><i>🥗</i><span>Meal &amp; 30-day plan</span><b className="nav-glint">PDF</b></button>
      <button className={tab === 'food-log' ? 'active' : ''} onClick={() => { setTab('food-log'); setMobileNavOpen(false) }}><i>🍓</i><span>Food log</span></button>
      <button className={tab === 'move-habits' ? 'active' : ''} onClick={() => { setTab('move-habits'); setMobileNavOpen(false) }}><i>💧</i><span>Hydration &amp; habits</span></button>
      <button className={tab === 'profile' ? 'active' : ''} onClick={() => { setTab('profile'); setMobileNavOpen(false) }}><i>💪</i><span>Health profile</span></button>
      <button className={tab === 'progress' ? 'active' : ''} onClick={() => { setTab('progress'); setMobileNavOpen(false) }}><i>↗</i><span>Progress &amp; BMI</span></button>
      <button className={`coach-nav-button ${tab === 'coach' ? 'active' : ''}`} onClick={openCoach}><i>◆</i><span>AI wellness coach</span><b className="coach-nav-dot">RAG</b></button>
    </nav><div className="sidebar-bottom-card"><span>◆</span><b>Structured consistency.</b><small>Every metric saves to your account.</small></div><div className="sidebar-foot">WELLNESSLOOP · PERSONAL PLATFORM</div></aside>
    <div className="dashboard-area"><header className="topbar dashboard-topbar"><button className="mobile-menu-button" onClick={() => setMobileNavOpen((open) => !open)} aria-label="Toggle navigation">☰</button><div className="dashboard-header-copy"><span className="topbar-note"><span className="status-dot"/> YOUR WELLNESS WORKSPACE</span><span className="dashboard-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span></div><div className="user-menu-wrap"><div className="user-menu"><button type="button" className="user-avatar-trigger" onClick={() => setAvatarMenuOpen((open) => !open)} aria-expanded={avatarMenuOpen} aria-label="Choose profile avatar"><span className="avatar-3d avatar-emoji" style={{ background: activeAvatar.gradient }}>{activeAvatar.icon}</span><span className="user-menu-copy"><small>{activeAvatar.label.toUpperCase()}</small><b>{displayName}</b></span><i className="avatar-caret">▾</i></button><button className="text-button" onClick={onLogout}>Sign out</button></div>{avatarMenuOpen && <div className="user-avatar-popover" role="dialog" aria-label="Choose your avatar"><div className="avatar-popover-head"><div><small>SIGNED IN AS</small><b>{displayName}</b><span>{user?.email || dashboard?.user.email || ''}</span></div><button type="button" onClick={() => setAvatarMenuOpen(false)} aria-label="Close avatar picker">×</button></div><span className="avatar-picker-label">PROFILE BADGE</span><div className="avatar-picker-grid">{userAvatars.map((item) => <button key={item.id} type="button" className={item.id === avatarId ? 'active' : ''} onClick={() => chooseAvatar(item.id)}><i style={{ background: item.gradient }}>{item.icon}</i><span>{item.label}</span></button>)}</div><div className="avatar-popover-actions"><button type="button" className="text-button" onClick={() => { setAvatarMenuOpen(false); setTab('profile') }}>Edit health &amp; fitness profile →</button></div></div>}</div></header>
    <main className="dashboard-main">{tab === 'overview' && <section className="dashboard-hero"><div><span className="eyebrow">YOUR WELLNESSLOOP</span><h1>Good to see you,<br/><em>{dashboard?.profile.display_name || user?.name || 'friend'}.</em></h1><p>Your 5-day training split, 30-day nutrition booklet, and Wellness RAG coach stay synchronized with your health profile.</p><div className="dashboard-hero-actions"><button className="submit-button" onClick={() => setTab('profile')}>Update health profile <span>↗</span></button><button className="glass-pill-btn" onClick={openCoach}>Ask AI coach <span>◆</span></button></div></div><div className="dashboard-collage" aria-hidden="true"><figure><img src="/art/nature-trail.jpg" alt="" loading="lazy"/></figure><figure><img src="/art/modern-gym.jpg" alt="" loading="lazy"/></figure><figure><img src="/art/meal-bowl.jpg" alt="" loading="lazy"/></figure></div></section>}

      {message && <p className="dashboard-message" role="status">{message}</p>}
      {tab === 'overview' && <Suspense fallback={<section className="home-coach-studio studio-loading"><LiquidLoader label="Loading your 3D biomechanics studio…" emojis={['◆', '🏋️', '🌿']} /></section>}><HomeCoachStudio dashboard={dashboard} onOpenCoach={openCoach} onOpenMovement={() => setTab('move-habits')}/></Suspense>}
      {tab === 'overview' && <section className="dashboard-grid"><article className="dashboard-card main-plan-card"><span className="eyebrow">30-DAY WELLNESS BLUEPRINT</span><h2>Your complete diet &amp; fitness booklet.</h2><p>Explore 4 weeks of macro-balanced meal rotations, weekly prep shopping lists, and exportable multi-page PDF reports.</p><div className="plan-card-footer"><span>✳ Mifflin–St Jeor calibrated</span><span>30-day PDF booklet ready</span></div><button className="text-button" onClick={() => { setMealViewMode('30day'); setTab('meal-plan') }}>Open 30-day plan →</button></article><article className="dashboard-card"><span className="eyebrow">YOUR FOCUS</span><h3>{goalLabels[dashboard?.profile.goal ?? ''] ?? 'Build your rhythm'}</h3><p>{dashboard?.profile.diet_style ? `${dashboard.profile.diet_style.replace('_', ' ')} · ` : ''}{dashboard?.profile.training_days ?? 4} movement days / week</p><button className="text-button" onClick={() => setTab('profile')}>Edit health profile →</button></article><article className="dashboard-card metric-card"><span className="eyebrow">MOVEMENT BASELINE</span>{dashboard?.profile.average_speed_kmh ? <><strong>{dashboard.profile.average_speed_kmh}<small> km/h</small></strong><p>Average speed from your walk/run entry. Personal tracking only.</p></> : <><strong>{dashboard?.profile.fitness_level ? dashboard.profile.fitness_level.toUpperCase() : '—'}</strong><p>{dashboard?.profile.session_duration_minutes ?? 45} min sessions · update pace anytime.</p></>}</article><article className="dashboard-card"><span className="eyebrow">HYDRATION TODAY</span><strong className="dashboard-id">{water} gl</strong><p>{water * 250} ml logged · 3D tank &amp; timed reminders ready.</p><button className="text-button" onClick={() => setTab('move-habits')}>Open water tracker →</button></article></section>}
      {tab === 'profile' && <HealthProfileEditor draft={draft} onChange={onDraftChange} onSaved={async () => { await onProfileSaved(); setPlan(null); setPlanLoaded(false); await loadProgress() }} />}
      {tab === 'food-log' && <FoodLogPage plan={plan} onViewPlan={() => setTab('meal-plan')}/>}
      {tab === 'coach' && <CoachChat dashboard={dashboard} onNavigate={setTab} onClose={() => setTab(coachReturnTab)}/>}
      {tab === 'meal-plan' && <section className="dashboard-card plan-view"><div className="plan-heading"><div><span className="eyebrow">PERSONALIZED NUTRITION &amp; 30-DAY BOOKLET</span><h2>{mealViewMode === 'today' ? 'Daily Meal Lineup' : '30-Day Complete Diet & Fitness Plan'}</h2></div><div className="plan-head-actions"><div className="plan-mode-switch" role="tablist" aria-label="Switch meal plan scope"><button type="button" role="tab" aria-selected={mealViewMode === 'today'} className={mealViewMode === 'today' ? 'active' : ''} onClick={() => setMealViewMode('today')}>Today’s Menu</button><button type="button" role="tab" aria-selected={mealViewMode === '30day'} className={mealViewMode === '30day' ? 'active' : ''} onClick={() => setMealViewMode('30day')}>30-Day Plan &amp; Booklet</button></div>{mealViewMode === 'today' && <button className="glass-pill-btn print-button" onClick={() => window.print()} disabled={!plan}>Print Single Sheet</button>}<a className="submit-button print-button" href="/api/v1/plan/booklet.pdf" download="WellnessLoop_30Day_Booklet.pdf">30-Day Booklet PDF <span>↓</span></a></div></div>{mealViewMode === '30day' && <PlanBookletView onError={setMessage} />}{mealViewMode === 'today' && busy && !plan && <LiquidLoader label="Preparing your personalized menu & movement plan…" emojis={['🥗', '🍲', '✨']} />}{mealViewMode === 'today' && plan && <><div className="plan-stats"><article><small>ESTIMATED DAY</small><strong>{plan.totalEstimatedKcal.toLocaleString()} <i>kcal</i></strong></article><article><small>ESTIMATED MAINTENANCE</small><strong>{plan.estimate ? `${plan.estimate.maintenanceKcal.toLocaleString()} kcal` : 'Not enough inputs'}</strong></article><article><small>MEALS</small><strong>{plan.meals.length}</strong></article></div><div className="nutrition-goal-strip"><article><span>⚖</span><div><small>WEIGHT GOAL</small><b>{plan.weightGoal.currentKg ? `${plan.weightGoal.currentKg} kg` : "Add current weight"}{plan.weightGoal.targetKg ? ` → ${plan.weightGoal.targetKg} kg` : " → add a goal"}</b></div></article><article><span>✦</span><div><small>DAILY PROTEIN</small><b>{plan.protein.estimatedMenuG} g{plan.protein.targetG ? ` / ${plan.protein.targetG} g goal` : " estimated"}</b><small>{plan.protein.remainingG ? `${plan.protein.remainingG} g gap · add a protein serving` : plan.protein.targetG ? "Menu estimate reaches your goal" : plan.protein.note}</small></div></article></div>{plan.protein.recommendedAddOn && <article className="protein-addon-card"><span className="eyebrow">PROTEIN TOP-UP · ESTIMATE</span><h3>{plan.protein.recommendedAddOn.name}</h3><p>{plan.protein.recommendedAddOn.servings} × {plan.protein.recommendedAddOn.serving} · about {plan.protein.recommendedAddOn.proteinG} g protein and {plan.protein.recommendedAddOn.kcal} kcal</p><small>This is an optional food suggestion, not a supplement or medical recommendation. Check labels and allergies.</small></article>}{plan.estimate && <p className="formula-note">Resting energy estimate: {plan.estimate.restingKcal.toLocaleString()} kcal/day · Activity factor {plan.estimate.activityFactor}. {plan.estimate.method}. The support-weight goal uses a modest 10% planning adjustment; this is a rough estimate, not a prescription. <a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noreferrer">Formula source</a></p>}<div className="meal-grid">{plan.meals.map((meal) => <article className="meal-card" key={meal.id}><img className={mealArt(meal.id, meal.slot).cls} src={mealArt(meal.id, meal.slot).src} alt={meal.name} loading="lazy"/><div className="meal-top"><span>{meal.slot}</span><strong>{meal.estimatedKcal} kcal</strong></div><h3>{meal.name}</h3><p>{meal.ingredients}</p><small className="portion-line">{meal.portion}</small><small>Estimate scaled to {meal.servingMultiplier}× catalog portion</small><div className="meal-macros"><span>Protein {meal.estimatedProteinG}g</span><span>Carbs {meal.estimatedCarbsG}g</span><span>Fat {meal.estimatedFatG}g</span></div></article>)}</div><section className="movement-plan"><span className="eyebrow">MOVEMENT IDEAS</span><h2>Your week of movement</h2><div className="movement-grid">{plan.movementDays.map((day, dayIndex) => <article key={day.day}><img className="move-thumb" src={moveArt[dayIndex % moveArt.length]} alt="" loading="lazy"/><small>{day.day}</small><h3>{day.focus}</h3><ul>{day.activities.map((activity) => <li key={activity}>{activity}</li>)}</ul></article>)}</div><p className="plan-source">{plan.movementNote}</p></section><RecipeGallery profile={dashboard?.profile ?? null}/><p className="safety-copy plan-disclaimer">{plan.sourceNote} {plan.safetyNote}</p><p className="plan-source">The recipe values are hand-authored prototype estimates, not verified nutrient-database calculations. Check ingredients, labels, and portions before eating. Protein goals use the selected amount or a 0.8 g/kg adult reference.</p><PrintableMealSheet plan={plan} dashboard={dashboard} user={user}/></>}</section>}
      {tab === 'move-habits' && <WaterHydrationPanel water={water} onChangeWater={setWater} onQuickSaveWater={saveWaterCount} saving={busy} />}
      {tab === 'progress' && <ProgressInsights profile={dashboard?.profile} weights={weights} checkins={progress.checkins}/>} 
      {(tab === 'progress' || tab === 'move-habits') && <section className={`progress-layout ${tab}`}><article className="dashboard-card progress-chart-card"><div className="plan-heading"><div><span className="eyebrow">BODY TREND</span><h2>Weight check-ins</h2></div><span className="optional-pill">{weights.length} entries</span></div>{weights.length ? <><svg className="weight-chart" viewBox="0 0 580 190" role="img" aria-label="Weight trend line chart"><line x1="25" y1="160" x2="555" y2="160"/><line x1="25" y1="95" x2="555" y2="95"/><line x1="25" y1="30" x2="555" y2="30"/>{weights.length > 1 && <polyline points={points} fill="none" stroke="#2d6a4f" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round"/>}{weights.map((item, index) => <g key={item.date}><circle cx={weights.length === 1 ? 50 : 35 + index * (510 / (weights.length - 1))} cy={155 - ((item.weightKg - minWeight) / spread) * 112} r="5"/><title>{item.date}: {item.weightKg} kg</title></g>)}</svg><div className="chart-range"><span>{weights[0]?.date}</span><b>{minWeight === maxWeight ? `${minWeight} kg` : `${minWeight}–${maxWeight} kg`}</b><span>{weights.at(-1)?.date}</span></div></> : <div className="empty-state">Add your first weight entry to start a personal trend. Daily changes are normal; this chart is for context, not judgment.</div>}<form className="inline-entry" onSubmit={(event) => void saveWeight(event)}><label className="field">Today’s weight <span className="unit">kg</span><input type="number" min="30" max="300" step="0.1" value={weight} onChange={(event) => setWeight(event.target.value)} placeholder="e.g. 68.5" required/></label><button className="submit-button" disabled={busy}>Save weight</button></form></article><article className="dashboard-card checkin-card"><span className="eyebrow">TODAY’S SMALL WINS</span><h2>Your daily check-in</h2><p>Keep track of what you did without treating one day as pass or fail.</p><form onSubmit={(event) => void saveCheckin(event)}><label className="field">Water glasses logged <span className="unit">250 ml / glass</span><input type="number" min="0" max="30" value={water} onChange={(event) => setWater(Number(event.target.value))}/></label><label className="progress-check"><input type="checkbox" checked={movement} onChange={(event) => setMovement(event.target.checked)}/> I did some movement</label><label className="progress-check"><input type="checkbox" checked={followed} onChange={(event) => setFollowed(event.target.checked)}/> I followed part of my plan</label><button className="submit-button" disabled={busy}>Save today’s check-in</button></form><div className="consistency-count"><strong>{consistency}</strong><span>check-in days in the last 7 days</span></div></article></section>}
      {(tab === 'progress' || tab === 'move-habits') && workoutLogs.length > 0 && <section className="dashboard-card workout-history-card"><div className="plan-heading"><div><span className="eyebrow">SAVED WORKOUT TELEMETRY</span><h2>Recent Completed Sets</h2></div><span className="optional-pill">{workoutLogs.length} logged</span></div><div className="workout-log-list">{workoutLogs.slice(0, 8).map((item) => <article key={item.id}><span>{item.dayKey.toUpperCase()} · {item.loggedOn}</span><b>{item.exerciseName}</b><strong>{item.setsCompleted} sets ({item.repsTarget})</strong></article>)}</div></section>}
    </main>{tab !== 'coach' && <button className="coach-fab" onClick={openCoach} aria-label="Open your AI wellness coach"><span className="coach-fab-orbit"/><span className="coach-fab-emoji">💬</span><i>✨</i><b>Ask your coach</b></button>}<footer className="site-footer"><span>wellnessloop <i>✦</i></span><span>Small steps count. Your plan can change.</span><span>GENERAL WELLNESS · NOT MEDICAL CARE</span></footer></div></div>
}

function App() {
  useGlassTilt()
  const [screen, setScreen] = useState<Screen>('landing')
  const [activePillar, setActivePillar] = useState(0)
  const [pillarLocked, setPillarLocked] = useState(false)
  const [simGoal, setSimGoal] = useState<'build_strength' | 'support_weight_goal' | 'balanced_meals' | 'improve_stamina'>('build_strength')
  const [simDiet, setSimDiet] = useState<'vegetarian' | 'vegan' | 'no_preference'>('vegetarian')
  const [simDays, setSimDays] = useState(4)
  const [authMode, setAuthMode] = useState<'signup' | 'signin'>('signup')
  const [authDraft, setAuthDraft] = useState({ name: '', email: '', password: '' })
  const [draft, setDraft] = useState(initialDraft)
  const [step, setStep] = useState(0)
  const [user, setUser] = useState<User | null>(null)
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [result, setResult] = useState<IntakeResponse | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [ready, setReady] = useState(false)

  async function loadDashboard() {
    const response = await fetch('/api/v1/dashboard')
    const body = await response.json()
    if (!response.ok) throw new Error(body.message ?? 'Could not load your home screen.')
    setDashboard(body as Dashboard)
    setUser(body.user as User)
    const profile = (body as Dashboard).profile
    setDraft((current) => ({
      ...current,
      name: profile.display_name ?? '',
      age: profile.age_years?.toString() ?? '',
      heightCm: profile.height_cm?.toString() ?? '',
      weightKg: profile.weight_kg?.toString() ?? '',
      targetWeightKg: profile.target_weight_kg?.toString() ?? '',
      waistCm: profile.waist_cm?.toString() ?? '',
      proteinTargetG: profile.protein_target_g?.toString() ?? '',
      formulaSex: profile.formula_sex ?? '',
      activityLevel: profile.activity_level ?? 'light',
      goal: profile.goal,
      dietStyle: profile.diet_style,
      cuisinePreference: profile.cuisine_preference ?? 'balanced',
      mealsPerDay: profile.meals_per_day?.toString() ?? '4',
      allergies: profile.allergies ?? '',
      preferredFoods: profile.preferred_foods ?? '',
      fitnessLevel: profile.fitness_level ?? 'beginner',
      sessionDurationMinutes: profile.session_duration_minutes?.toString() ?? '45',
      trainingPlace: profile.training_place,
      trainingDays: profile.training_days.toString(),
      sleepHours: profile.sleep_hours ?? '7_to_8',
      stressLevel: profile.stress_level?.toString() ?? '5',
      healthNotes: profile.health_notes ?? '',
      walkDistanceKm: profile.walk_distance_km?.toString() ?? '',
      walkDurationMinutes: profile.walk_duration_minutes?.toString() ?? '',
      pushUps: profile.push_up_count?.toString() ?? '',
      sitToStands: profile.sit_to_stand_count?.toString() ?? '',
    }))
  }

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' })
  }, [screen])

  useEffect(() => {
    let mounted = true
    async function restoreSession() {
      try {
        const response = await fetch('/api/v1/auth/me')
        if (!response.ok) return
        const body = await response.json() as { user: User; hasProfile: boolean }
        if (!mounted) return
        setUser(body.user)
        if (body.hasProfile) {
          await loadDashboard()
          if (mounted) setScreen('dashboard')
        } else setScreen('onboarding')
      } catch { /* The landing screen remains available while local APIs start. */ }
      finally { if (mounted) setReady(true) }
    }
    void restoreSession()
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (screen !== 'landing' || pillarLocked) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setActivePillar((current) => (current + 1) % landingPillars.length)
    }, 5500)
    return () => window.clearInterval(timer)
  }, [screen, pillarLocked])

  function update<K extends keyof IntakeDraft>(key: K, value: IntakeDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setError('')
  }

  async function handleAuthSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError('')
    try {
      const endpoint = authMode === 'signup' ? '/api/v1/auth/register' : '/api/v1/auth/login'
      const payload = authMode === 'signup' ? authDraft : { email: authDraft.email, password: authDraft.password }
      const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not complete sign in.')
      setUser(body.user as User)
      if (body.hasProfile) {
        await loadDashboard()
        setScreen('dashboard')
      } else {
        setDraft((current) => ({ ...current, name: body.user.name || current.name }))
        setStep(0)
        setScreen('onboarding')
      }
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The account service is unavailable.') }
    finally { setSaving(false) }
  }

  function validateCurrentStep(): string | null {
    return validateDraftFields(draft)
  }

  async function handleIntakeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const stepError = validateCurrentStep()
    if (stepError) { setError(stepError); return }
    if (step < 3) { setStep((current) => current + 1); setError(''); window.scrollTo({ top: 0, behavior: 'smooth' }); return }
    setSaving(true); setError('')
    const payload = {
      ...draft,
      formulaSex: draft.formulaSex || undefined,
      age: draft.age || undefined,
      heightCm: draft.heightCm || undefined,
      weightKg: draft.weightKg || undefined,
      targetWeightKg: draft.targetWeightKg || undefined,
      waistCm: draft.waistCm || undefined,
      proteinTargetG: draft.proteinTargetG || undefined,
      trainingDays: Number(draft.trainingDays),
      stressLevel: Number(draft.stressLevel),
      mealsPerDay: Number(draft.mealsPerDay),
      sessionDurationMinutes: Number(draft.sessionDurationMinutes),
      walkDistanceKm: draft.walkDistanceKm || undefined,
      walkDurationMinutes: draft.walkDurationMinutes || undefined,
      pushUps: draft.pushUps || undefined,
      sitToStands: draft.sitToStands || undefined,
    }
    try {
      const response = await fetch('/api/v1/intakes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not save this check-in.')
      setResult(body as IntakeResponse)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Something went wrong.') }
    finally { setSaving(false) }
  }

  async function continueToHome() {
    setResult(null)
    try { await loadDashboard(); setScreen('dashboard') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Your dashboard is not ready yet.') }
  }

  async function logout() {
    await fetch('/api/v1/auth/logout', { method: 'POST' }).catch(() => undefined)
    setUser(null); setDashboard(null); setResult(null); setScreen('landing'); setAuthMode('signin')
  }

  if (!ready) return <div className="boot-screen"><span className="brand-mark">w</span><LiquidLoader label="Getting your liquid-glass wellness space ready…" emojis={['🥑', '⚡', '✨']} /></div>

  const currentPillar = landingPillars[activePillar] ?? landingPillars[0]
  const simMealPreview = simDiet === 'vegan'
    ? { name: 'Spiced Tofu Veggie Wrap & Chia Oats', img: '/art/tofu-wrap.jpg', protein: simGoal === 'build_strength' ? 92 : 76 }
    : simDiet === 'vegetarian'
      ? { name: 'Paneer Roti Plate & Berry Yogurt', img: '/art/paneer-roti.jpg', protein: simGoal === 'build_strength' ? 96 : 80 }
      : { name: 'Dal Rice Bowl & Idli Sambar', img: '/art/dal-rice.jpg', protein: simGoal === 'build_strength' ? 98 : 82 }
  const simFocusSummary = simGoal === 'build_strength'
    ? '3D Biomechanics Squat & Muscle Studio'
    : simGoal === 'support_weight_goal'
      ? 'Modest 10% energy pacing + 30-day booklet'
      : simGoal === 'improve_stamina'
        ? 'Outdoor pace tracking & steady cardio blocks'
        : '30-day meal rotation + Gemini RAG coach'

  if (screen === 'landing') return <div className="app-shell public-shell">
    <header className="topbar"><Brand /><nav className="public-links"><a href="#spotlight">Explore</a><a href="#simulator">Simulator</a><a href="#capabilities">Platform</a><a href="#moments">Nature &amp; Studio</a></nav><div className="public-actions"><button className="text-button" onClick={() => { setAuthMode('signin'); setScreen('signin') }}>Sign in</button><button className="submit-button nav-cta" onClick={() => { setAuthMode('signup'); setScreen('signup') }}>Get started <span>↗</span></button></div></header>
    <main className="landing-main" id="top">
      <section className="landing-copy">
        <span className="hero-eyebrow-pill"><span className="hero-live-dot" aria-hidden="true" /> PERSONALIZED NUTRITION · 3D TRAINING · RAG COACH</span>
        <h1>Structured wellness<br /><em>built around you.</em></h1>
        <p>Combine Mifflin–St Jeor 30-day meal booklets, structured 5-day exercise splits, 3D hydration tracking, and Gemini AI + RAG coaching in one calm workspace.</p>
        <div className="landing-buttons">
          <button className="submit-button" onClick={() => { setAuthMode('signup'); setScreen('signup') }}>Create your free plan <span>↗</span></button>
          <a className="glass-pill-btn" href="#spotlight">Explore platform ↓</a>
        </div>
        <div className="hero-pillar-strip" role="tablist" aria-label="Wellness pillars">
          {landingPillars.map((pillar, index) => (
            <button
              key={pillar.id}
              type="button"
              role="tab"
              aria-selected={activePillar === index}
              className={`hero-stat-pill ${activePillar === index ? 'active' : ''}`}
              onClick={() => { setActivePillar(index); setPillarLocked(true) }}
            >
              <span>{pillar.emoji}</span>
              <span>{pillar.label}</span>
            </button>
          ))}
        </div>
        <small>✳ 30-Day Printable Booklet PDF · 5-Day Muscle Split · Persistent Database Telemetry</small>
      </section>
      <section className="landing-art hero-showcase-grid" aria-label="Nature and studio wellness photography">
        <figure className="hero-media-primary">
          <img src="/art/nature-trail.jpg" alt="Sunlit serene pine and eucalyptus forest trail in morning mist" />
          <figcaption><small>OUTDOOR CLARITY</small><b>Daily Zone-2 movement &amp; hydration</b></figcaption>
        </figure>
        <div className="hero-media-stack">
          <figure className="hero-media-card">
            <img src="/art/modern-gym.jpg" alt="Minimalist daylight gym studio with matte squat rack and oak floor" />
            <figcaption><small>3D STUDIO</small><b>5-Day Muscle Split</b></figcaption>
          </figure>
          <figure className="hero-media-card">
            <img src="/art/meal-bowl.jpg" alt="Nutrient-dense ceramic meal bowl" />
            <figcaption><small>NUTRITION BOOKLET</small><b>30-Day Macro Plan</b></figcaption>
          </figure>
        </div>
      </section>
    </main>

    <section className="home-spotlight" id="spotlight" aria-label="Interactive wellness preview">
      <article className="spotlight-card">
        <div className="spotlight-visual">
          <img key={currentPillar.id} src={currentPillar.image} alt={currentPillar.alt} />
          <div className="spotlight-visual-badge">
            <span>{currentPillar.emoji}</span>
            <div><small>{currentPillar.badge}</small><b>{currentPillar.label} · WellnessLoop</b></div>
          </div>
        </div>
        <div className="spotlight-body">
          <div className="spotlight-tabs" role="tablist" aria-label="Switch preview feature">
            {landingPillars.map((pillar, index) => (
              <button
                key={pillar.id}
                type="button"
                role="tab"
                aria-selected={activePillar === index}
                className={activePillar === index ? 'active' : ''}
                onClick={() => { setActivePillar(index); setPillarLocked(true) }}
              >
                <span>{pillar.emoji}</span> {pillar.label}
              </button>
            ))}
          </div>
          <div className="spotlight-copy" key={`copy-${currentPillar.id}`}>
            <span className="eyebrow"><span>◆</span> {currentPillar.badge}</span>
            <h2>{currentPillar.title}</h2>
            <p>{currentPillar.description}</p>
            <div className="spotlight-chips">
              {currentPillar.highlights.map((item) => <span key={item}>◆ {item}</span>)}
            </div>
            <div className="spotlight-actions">
              <button className="submit-button" onClick={() => { setAuthMode('signup'); setScreen('signup') }}>Start free assessment <span>↗</span></button>
              <a className="glass-pill-btn" href="#simulator">Preview plan ↓</a>
            </div>
          </div>
        </div>
      </article>
    </section>

    <section className="moments" id="moments" aria-label="Nature and studio environments">
      <span className="eyebrow"><span>◆</span> NATURE &amp; STUDIO ATMOSPHERE</span>
      <h2>Designed for calm, sustainable adherence.</h2>
      <p>From outdoor Zone-2 forest walks to structured gym strength sessions and balanced meals, every module integrates into one quiet loop.</p>
      <div className="moments-grid">
        <figure className="gallery-card"><img src="/art/nature-trail.jpg" alt="Quiet sunlit pine nature trail" loading="lazy" /><figcaption><div><small>OUTDOORS</small><b>Active recovery &amp; cardio walks</b></div><span>↗</span></figcaption></figure>
        <figure className="gallery-card"><img src="/art/modern-gym.jpg" alt="Architectural daylight gym studio" loading="lazy" /><figcaption><div><small>GYM LAB</small><b>5-day muscle split &amp; sets</b></div><span>↗</span></figcaption></figure>
        <figure className="gallery-card"><img src="/art/hydration.jpg" alt="Glass of clean infused hydration water" loading="lazy" /><figcaption><div><small>HYDRATE</small><b>3D vessel &amp; smart alerts</b></div><span>↗</span></figcaption></figure>
        <figure className="gallery-card"><img src="/art/meal-bowl.jpg" alt="Balanced protein bowl" loading="lazy" /><figcaption><div><small>NOURISH</small><b>30-day calorie booklet</b></div><span>↗</span></figcaption></figure>
        <figure className="gallery-card"><img src="/art/mindful.jpg" alt="Morning mobility stretch" loading="lazy" /><figcaption><div><small>RESET</small><b>Sleep, stress &amp; coaching</b></div><span>↗</span></figcaption></figure>
      </div>
    </section>

    <section className="loop-simulator" id="simulator" aria-label="Interactive daily loop simulator">
      <article className="simulator-card">
        <div className="simulator-controls">
          <span className="eyebrow"><span>◆</span> INTERACTIVE 30-DAY &amp; SPLIT PREVIEW</span>
          <h2>Preview your tailored weekly system.</h2>
          <p>Choose a goal, dietary focus, and active days to preview how your 30-day meals, protein target, and 5-day muscle split align.</p>
          <div className="sim-group">
            <small>1. CHOOSE YOUR FOCUS</small>
            <div className="sim-chips">
              {([
                ['build_strength', 'Strength'],
                ['support_weight_goal', 'Weight goal'],
                ['balanced_meals', 'Balanced meals'],
                ['improve_stamina', 'Stamina'],
              ] as const).map(([val, label]) => (
                <button key={val} type="button" className={simGoal === val ? 'active' : ''} onClick={() => setSimGoal(val)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="sim-group">
            <small>2. PICK FOOD PREFERENCE</small>
            <div className="sim-chips">
              {([
                ['vegetarian', 'Vegetarian'],
                ['vegan', 'Vegan'],
                ['no_preference', 'Open menu'],
              ] as const).map(([val, label]) => (
                <button key={val} type="button" className={simDiet === val ? 'active' : ''} onClick={() => setSimDiet(val)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="sim-group">
            <small>3. TRAINING DAYS / WEEK: <b>{simDays} DAYS</b></small>
            <input className="sim-range" type="range" min={2} max={5} value={simDays} onChange={(e) => setSimDays(Number(e.target.value))} aria-label="Movement days per week" />
          </div>
        </div>
        <div className="simulator-output">
          <div className="sim-preview-media">
            <img src={simMealPreview.img} alt={simMealPreview.name} />
            <span className="sim-preview-pill">LIVE SAMPLE · {simDiet.replace('_', ' ').toUpperCase()}</span>
          </div>
          <div className="sim-metrics">
            <div><small>FEATURED DISH PAIR</small><b>{simMealPreview.name}</b></div>
            <div><small>TRAINING TRACK</small><b>{simFocusSummary}</b></div>
            <div className="sim-bars">
              <span><i>Daily protein target</i><b>~{simMealPreview.protein} g</b></span>
              <div className="sim-track"><em style={{ width: `${Math.min(100, simMealPreview.protein)}%` }} /></div>
              <span><i>Weekly active cadence</i><b>{simDays} / 7 days</b></span>
              <div className="sim-track"><em style={{ width: `${(simDays / 7) * 100}%` }} /></div>
            </div>
            <button className="submit-button" onClick={() => { setAuthMode('signup'); setScreen('signup') }}>Start with this setup <span>↗</span></button>
          </div>
        </div>
      </article>
    </section>

    <section className="app-capabilities" id="capabilities" aria-label="Core capabilities">
      <div className="capabilities-head">
        <span className="eyebrow"><span>◆</span> CORE ARCHITECTURE</span>
        <h2>Four integrated pillars in one calm space.</h2>
        <p>Every calculation, food entry, hydration log, workout set, and AI coach insight persists in your database account.</p>
      </div>
      <div className="capabilities-grid capabilities-four">
        {appCapabilities.map((item) => (
          <article className="app-capability-card" key={item.tag}>
            <img src={item.image} alt={item.title} loading="lazy" />
            <div className="capability-body">
              <small>{item.tag}</small>
              <h3>{item.title}</h3>
              <p>{item.desc}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
    <footer className="site-footer"><span>wellnessloop <i>◆</i></span><span>Structured meals, 3D training &amp; Gemini RAG coaching.</span><span>GENERAL WELLNESS · NOT MEDICAL CARE</span></footer>
  </div>

  if (screen === 'signup' || screen === 'signin') return <div className="auth-shell">
    <header className="auth-topbar"><Brand/><button className="text-button" onClick={() => setScreen('landing')}>← Back to home</button></header>
    <main className="auth-layout"><section className="auth-card"><span className="eyebrow">{authMode === 'signup' ? 'CREATE YOUR WELLNESS ACCOUNT' : 'WELCOME BACK'}</span><h1>{authMode === 'signup' ? <>Start your<br/>personal plan.</> : <>Sign in to<br/>your workspace.</>}</h1><p>{authMode === 'signup' ? 'Create your account to save your health profile, 30-day PDF booklet, and set logs.' : 'Access your saved meal plans, workout split, and AI wellness coach.'}</p>
      <form onSubmit={handleAuthSubmit} className="auth-form">{authMode === 'signup' && <label className="field">Your name<input required maxLength={40} autoComplete="given-name" value={authDraft.name} onChange={(e) => setAuthDraft({ ...authDraft, name: e.target.value })} placeholder="e.g. Sandeep"/></label>}<label className="field">Email address<input required type="email" autoComplete="email" value={authDraft.email} onChange={(e) => setAuthDraft({ ...authDraft, email: e.target.value })} placeholder="you@example.com"/></label><label className="field">Password<input required type="password" minLength={8} maxLength={128} autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'} value={authDraft.password} onChange={(e) => setAuthDraft({ ...authDraft, password: e.target.value })} placeholder={authMode === 'signup' ? 'At least 8 characters' : 'Your password'}/></label>{authMode === 'signup' && <label className="terms-check"><input type="checkbox" required/> I agree to the Terms and Privacy Policy for this application.</label>}{error && <div className="message error-message" role="alert">{error}</div>}<button className="submit-button auth-submit" disabled={saving}>{saving ? 'Please wait…' : authMode === 'signup' ? 'Create my account' : 'Sign in'} <span>↗</span></button></form>
      <p className="auth-switch">{authMode === 'signup' ? 'Already have an account?' : 'New to WellnessLoop?'} <button onClick={() => { setError(''); setAuthMode(authMode === 'signup' ? 'signin' : 'signup'); setScreen(authMode === 'signup' ? 'signin' : 'signup') }}>{authMode === 'signup' ? 'Sign in' : 'Create an account'}</button></p><small className="auth-privacy">Passwords are salted &amp; hashed with scrypt before storage.</small>
    </section><aside className="auth-aside auth-visual-aside"><figure className="auth-photo-card"><img src="/art/modern-gym.jpg" alt="Modern daylight wellness studio overlooking greenery"/><figcaption><span className="eyebrow">PERSONALIZED TELEMETRY</span><h2>Built for measurable daily habits.</h2><p>30-day booklets · 5-day splits · 3D hydration · RAG coaching.</p></figcaption></figure></aside></main>
    <footer className="site-footer"><span>wellnessloop <i>◆</i></span><span>All metrics stay private to your account.</span><span>GENERAL WELLNESS · NOT MEDICAL CARE</span></footer>
  </div>

  if (screen === 'dashboard') return <DashboardScreen dashboard={dashboard} user={user} draft={draft} onDraftChange={update} onProfileSaved={loadDashboard} onLogout={() => void logout()} />

  return <div className="app-shell">
    <header className="topbar onboarding-topbar"><Brand/>{dashboard ? <button className="text-button onboarding-back-home" onClick={() => setScreen('dashboard')}>← Back to your dashboard</button> : <div className="topbar-note"><span className="status-dot"/> ASSESSMENT STEP {step + 1} OF 4</div>}<div className="public-actions"><button className="text-button" onClick={() => void logout()}>Sign out</button></div></header>
    <main className="layout">
      <section className="intro-panel"><div className="eyebrow"><span>◆</span> COMPREHENSIVE HEALTH ASSESSMENT</div><h1>{step === 0 ? <>Biometrics &amp;<br/><em>body baseline.</em></> : step === 1 ? <>Nutrition, cuisine<br/><em>&amp; allergies.</em></> : step === 2 ? <>Sleep, stress &amp;<br/><em>training split.</em></> : <>Your baseline,<br/><em>ready to save.</em></>}</h1><p className="intro-copy">{step === 0 ? 'Share measurements comfortable for you to personalize Mifflin–St Jeor energy, BMI, and waist-to-height context.' : step === 1 ? 'Configure dietary preferences, cuisine style, meal frequency, and strict food avoidances.' : step === 2 ? 'Capture sleep, stress, fitness level, and weekly training preferences to calibrate your 5-day split.' : 'Confirm your health profile before saving directly to PostgreSQL.'}</p><figure className="onboarding-photo-preview"><img src={step === 1 ? '/art/meal-bowl.jpg' : step === 2 ? '/art/modern-gym.jpg' : '/art/nature-trail.jpg'} alt="Wellness environment preview"/></figure><div className="step-list" aria-label="Onboarding progress">{stepNames.map((name, index) => <span key={name} className={index === step ? 'step-active' : ''}><i>{index < step ? '✓' : index + 1}</i> {name}</span>)}</div></section>
      <section className="form-panel"><div className="form-heading"><div><span className="eyebrow">HEALTH &amp; FITNESS PROFILE</span><h2>{stepNames[step]}</h2></div><span className="optional-pill">STEP {step + 1} / 4</span></div><div className="wizard-progress"><i style={{ width: `${((step + 1) / 4) * 100}%` }}/></div>
        <form onSubmit={handleIntakeSubmit}>
          {step === 0 && <section className="form-section"><div className="section-heading"><span className="section-icon mint">01</span><div><h3>Biometrics &amp; goals</h3><p>Saved directly to your account profile for nutrition &amp; BMI tracking.</p></div></div><label className="field full-field">Full / Display name<input value={draft.name} onChange={(e) => update('name', e.target.value)} placeholder="Your name" autoComplete="given-name"/></label><div className="field-grid three-cols"><label className="field">Age <span className="unit">years</span><input type="number" min="18" max="100" value={draft.age} onChange={(e) => update('age', e.target.value)} placeholder="25"/></label><label className="field">Height <span className="unit">cm</span><input type="number" min="100" max="250" value={draft.heightCm} onChange={(e) => update('heightCm', e.target.value)} placeholder="172"/></label><label className="field">Weight <span className="unit">kg</span><input type="number" min="30" max="300" step="0.1" value={draft.weightKg} onChange={(e) => update('weightKg', e.target.value)} placeholder="70"/></label><label className="field">Goal weight <span className="unit">kg</span><input type="number" min="30" max="300" step="0.1" value={draft.targetWeightKg} onChange={(e) => update('targetWeightKg', e.target.value)} placeholder="65"/></label><label className="field">Waist <span className="unit">cm · optional</span><input type="number" min="45" max="200" step="0.5" value={draft.waistCm} onChange={(e) => update('waistCm', e.target.value)} placeholder="82"/></label><label className="field">Formula sex<select value={draft.formulaSex} onChange={(e) => update('formulaSex', e.target.value)}><option value="">Skip estimate</option><option value="female">Female formula</option><option value="male">Male formula</option></select></label></div><label className="field full-field">Primary wellness goal<select value={draft.goal} onChange={(e) => update('goal', e.target.value)}><option value="build_habits">Build consistent habits</option><option value="improve_stamina">Improve stamina</option><option value="build_strength">Build strength</option><option value="balanced_meals">Find balanced meal ideas</option><option value="support_weight_goal">Support gradual weight goal</option></select></label></section>}
          {step === 1 && <section className="form-section"><div className="section-heading"><span className="section-icon mint">02</span><div><h3>Nutrition, cuisine &amp; allergy safety</h3><p>Filters both your daily menu and 30-day PDF booklet.</p></div></div><div className="field-grid two-cols"><label className="field">Food preference<select value={draft.dietStyle} onChange={(e) => update('dietStyle', e.target.value)}><option value="no_preference">No preference</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="pescatarian">Pescatarian</option></select></label><label className="field">Cuisine emphasis<select value={draft.cuisinePreference} onChange={(e) => update('cuisinePreference', e.target.value)}><option value="balanced">Balanced Everyday</option><option value="indian">Indian Wholesome</option><option value="mediterranean">Mediterranean</option><option value="high_protein">High-Protein Focus</option></select></label><label className="field">Meals per day<select value={draft.mealsPerDay} onChange={(e) => update('mealsPerDay', e.target.value)}><option value="3">3 main meals</option><option value="4">3 meals + 1 snack</option><option value="5">3 meals + 2 snacks</option></select></label><label className="field">Daily protein goal <span className="unit">g · optional</span><input type="number" min="20" max="250" value={draft.proteinTargetG} onChange={(e) => update('proteinTargetG', e.target.value)} placeholder="e.g. 90"/></label></div><label className="field full-field">Foods to avoid / allergies<input value={draft.allergies} onChange={(e) => update('allergies', e.target.value)} placeholder="e.g. peanuts, lactose"/></label><label className="field full-field">Preferred ingredients <span className="unit">comma separated</span><input value={draft.preferredFoods} onChange={(e) => update('preferredFoods', e.target.value)} placeholder="e.g. chickpeas, oats, paneer"/></label><div className="safety-copy">Always verify physical packaging labels for allergies. Calorie and protein values remain adaptable estimates.</div></section>}
          {step === 2 && <section className="form-section"><div className="section-heading"><span className="section-icon mint">03</span><div><h3>Sleep, stress &amp; training split</h3><p>Calibrates your 5-day muscle split sets, recovery, and RAG advice.</p></div></div><div className="field-grid two-cols"><label className="field">Experience level<select value={draft.fitnessLevel} onChange={(e) => update('fitnessLevel', e.target.value)}><option value="beginner">Beginner (3 sets base)</option><option value="intermediate">Intermediate (3–4 sets)</option><option value="advanced">Advanced (4 sets)</option></select></label><label className="field">Training days / week<select value={draft.trainingDays} onChange={(e) => update('trainingDays', e.target.value)}><option value="2">2 days</option><option value="3">3 days</option><option value="4">4 days</option><option value="5">5-day muscle split</option></select></label><label className="field">Session duration<select value={draft.sessionDurationMinutes} onChange={(e) => update('sessionDurationMinutes', e.target.value)}><option value="20">20 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option></select></label><label className="field">Preferred place<select value={draft.trainingPlace} onChange={(e) => update('trainingPlace', e.target.value)}><option value="home">At home</option><option value="gym">At a gym</option><option value="mixed">Mixed</option><option value="outdoors">Outdoors</option></select></label><label className="field">Activity baseline<select value={draft.activityLevel} onChange={(e) => update('activityLevel', e.target.value)}><option value="sedentary">Sedentary</option><option value="light">Lightly active</option><option value="moderate">Moderately active</option><option value="high">Very active</option></select></label><label className="field">Sleep / night<select value={draft.sleepHours} onChange={(e) => update('sleepHours', e.target.value)}><option value="under_6">&lt; 6 hours</option><option value="6_to_7">6–7 hours</option><option value="7_to_8">7–8 hours</option><option value="over_8">8+ hours</option></select></label><label className="field">Stress (1–10) <span className="unit">{draft.stressLevel}/10</span><input type="range" min="1" max="10" value={draft.stressLevel} onChange={(e) => update('stressLevel', e.target.value)}/></label><label className="field">Health or joint notes<input value={draft.healthNotes} maxLength={400} onChange={(e) => update('healthNotes', e.target.value)} placeholder="e.g. knee comfort, none"/></label><label className="field">Walk/run distance <span className="unit">km · opt</span><input type="number" min="0" max="100" step="0.1" value={draft.walkDistanceKm} onChange={(e) => update('walkDistanceKm', e.target.value)} placeholder="1.0"/></label><label className="field">Walk/run duration <span className="unit">min · opt</span><input type="number" min="0" max="1440" step="0.1" value={draft.walkDurationMinutes} onChange={(e) => update('walkDurationMinutes', e.target.value)} placeholder="12"/></label><label className="field">Push-ups <span className="unit">optional</span><input type="number" min="0" max="1000" value={draft.pushUps} onChange={(e) => update('pushUps', e.target.value)} placeholder="8"/></label><label className="field">Sit-to-stands <span className="unit">optional</span><input type="number" min="0" max="1000" value={draft.sitToStands} onChange={(e) => update('sitToStands', e.target.value)} placeholder="10"/></label></div></section>}
          {step === 3 && <section className="form-section review-section"><div className="section-heading"><span className="section-icon mint">04</span><div><h3>Review your baseline</h3><p>Editable anytime inside your Dashboard Health Profile tab.</p></div></div><div className="review-list"><div><small>NAME &amp; BIOMETRICS</small><b>{draft.name || user?.name || 'Member'}{draft.age ? ` · ${draft.age}y` : ''}{draft.heightCm ? ` · ${draft.heightCm} cm` : ''}{draft.weightKg ? ` · ${draft.weightKg} kg` : ''}</b></div><div><small>GOAL &amp; RECOVERY</small><b>{goalLabels[draft.goal]} · Sleep {draft.sleepHours.replace(/_/g, ' ')} · Stress {draft.stressLevel}/10</b></div><div><small>NUTRITION</small><b>{draft.dietStyle.replace('_', ' ')} ({draft.cuisinePreference}, {draft.mealsPerDay} meals/d){draft.allergies ? ` · Avoid: ${draft.allergies}` : ''}</b></div><div><small>TRAINING</small><b>{draft.fitnessLevel} · {draft.trainingDays} days × {draft.sessionDurationMinutes} min · {draft.trainingPlace}</b></div></div><div className="safety-copy">Saving builds your 30-day meal &amp; workout booklet and enables your Gemini RAG wellness coach.</div></section>}
          {error && <div className="message error-message" role="alert">{error}</div>}
          <div className="submit-row"><button type="button" className="text-button" onClick={() => step === 0 ? setScreen(dashboard ? 'dashboard' : 'landing') : setStep((current) => current - 1)}>{step === 0 ? dashboard ? '← Back to dashboard' : 'Cancel' : '← Previous step'}</button><button className="submit-button" type="submit" disabled={saving}>{saving ? 'Saving…' : step < 3 ? 'Continue' : 'Save & Launch Dashboard'} <span>{step < 3 ? '→' : '◆'}</span></button></div>
        </form>
        {result && <div className="success-backdrop"><section className="success-modal" role="dialog" aria-modal="true" aria-labelledby="save-title"><div className="success-emoji" aria-hidden="true">🌿</div><span className="success-kicker">PROFILE SAVED TO DATABASE</span><h2 id="save-title">Welcome to your studio{result.profile.name ? `, ${result.profile.name}` : ''}.</h2><p>Your health, nutrition, and 5-day training baseline are stored cleanly.</p><div className="saved-id">PROFILE <b>#{result.profile.id}</b></div>{result.fitnessSummary && <div className="saved-pace">Average pace: <b>{result.fitnessSummary.averageSpeedKmh} km/h</b><span>{result.fitnessSummary.paceMinutesPerKm} min/km</span></div>}<button className="success-continue" onClick={() => void continueToHome()}>Enter my dashboard <span>→</span></button></section></div>}
      </section>
    </main>
    <footer className="site-footer"><span>wellnessloop <i>◆</i></span><span>Structured health, 30-day planning &amp; RAG guidance.</span><span>GENERAL WELLNESS · NOT MEDICAL CARE</span></footer>
  </div>
}

export default App
