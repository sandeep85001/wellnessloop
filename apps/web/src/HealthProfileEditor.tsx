import { useState, type FormEvent } from 'react'
import { validateDraftFields, type ComprehensiveDraft } from './profileValidation'

export default function HealthProfileEditor({
  draft,
  onChange,
  onSaved,
}: {
  draft: ComprehensiveDraft
  onChange: <K extends keyof ComprehensiveDraft>(key: K, value: ComprehensiveDraft[K]) => void
  onSaved: () => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const heightM = Number(draft.heightCm) > 0 ? Number(draft.heightCm) / 100 : 0
  const weightNum = Number(draft.weightKg) || 0
  const waistNum = Number(draft.waistCm) || 0
  const liveBmi = heightM && weightNum ? (weightNum / (heightM * heightM)).toFixed(1) : null
  const waistHeightRatio = Number(draft.heightCm) > 0 && waistNum > 0 ? (waistNum / Number(draft.heightCm)).toFixed(2) : null

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const err = validateDraftFields(draft)
    if (err) { setError(err); setSuccess(''); return }
    setSaving(true); setError(''); setSuccess('')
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
      const response = await fetch('/api/v1/intakes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const body = await response.json()
      if (!response.ok) throw new Error(body.message ?? 'Could not update your wellness profile.')
      await onSaved()
      setSuccess('All health, nutrition & training preferences saved to your database profile. Your 30-day meal plan, 5-day split, and RAG coach are updated.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-card profile-editor-page page-enter" aria-label="Comprehensive health and fitness profile">
      <div className="plan-heading">
        <div>
          <span className="eyebrow">PERSONAL HEALTH · DIET · FITNESS TELEMETRY</span>
          <h2>Health &amp; Fitness Profile</h2>
          <p className="profile-sub">
            Update body composition, sleep, stress, cuisine rhythm, and training capacity—saved directly to your account so every calculation, 30-day booklet, and AI coach answer stays accurate.
          </p>
        </div>
        {(liveBmi || waistHeightRatio) && (
          <div className="profile-live-ratios">
            {liveBmi && <div><small>LIVE BMI</small><b>{liveBmi}</b></div>}
            {waistHeightRatio && <div><small>WAIST / HEIGHT</small><b>{waistHeightRatio}</b></div>}
          </div>
        )}
      </div>

      <form className="profile-editor-form" onSubmit={(e) => void handleSubmit(e)}>
        <div className="profile-block">
          <h3>01 · Biometrics &amp; Metabolic Inputs</h3>
          <div className="field-grid four-cols">
            <label className="field">Display name<input value={draft.name} onChange={(e) => onChange('name', e.target.value)} placeholder="Your name" /></label>
            <label className="field">Age <span className="unit">yrs</span><input type="number" min="18" max="100" value={draft.age} onChange={(e) => onChange('age', e.target.value)} placeholder="25" /></label>
            <label className="field">Height <span className="unit">cm</span><input type="number" min="100" max="250" value={draft.heightCm} onChange={(e) => onChange('heightCm', e.target.value)} placeholder="172" /></label>
            <label className="field">Current weight <span className="unit">kg</span><input type="number" min="30" max="300" step="0.1" value={draft.weightKg} onChange={(e) => onChange('weightKg', e.target.value)} placeholder="70" /></label>
            <label className="field">Target weight <span className="unit">kg</span><input type="number" min="30" max="300" step="0.1" value={draft.targetWeightKg} onChange={(e) => onChange('targetWeightKg', e.target.value)} placeholder="65" /></label>
            <label className="field">Waist circumference <span className="unit">cm · optional</span><input type="number" min="45" max="200" step="0.5" value={draft.waistCm} onChange={(e) => onChange('waistCm', e.target.value)} placeholder="82" /></label>
            <label className="field">BMR formula sex<select value={draft.formulaSex} onChange={(e) => onChange('formulaSex', e.target.value)}><option value="">Skip estimate</option><option value="female">Female formula</option><option value="male">Male formula</option></select></label>
            <label className="field">Primary goal<select value={draft.goal} onChange={(e) => onChange('goal', e.target.value)}><option value="build_habits">Consistent habits</option><option value="build_strength">Build strength</option><option value="improve_stamina">Improve stamina</option><option value="balanced_meals">Balanced nutrition</option><option value="support_weight_goal">Gradual weight goal</option></select></label>
          </div>
        </div>

        <div className="profile-block">
          <h3>02 · Diet, Cuisine &amp; Meal Cadence</h3>
          <div className="field-grid three-cols">
            <label className="field">Diet style<select value={draft.dietStyle} onChange={(e) => onChange('dietStyle', e.target.value)}><option value="no_preference">No preference</option><option value="vegetarian">Vegetarian</option><option value="vegan">Vegan</option><option value="pescatarian">Pescatarian</option></select></label>
            <label className="field">Cuisine emphasis<select value={draft.cuisinePreference} onChange={(e) => onChange('cuisinePreference', e.target.value)}><option value="balanced">Balanced Everyday</option><option value="indian">Indian Wholesome</option><option value="mediterranean">Mediterranean</option><option value="high_protein">High-Protein Focus</option></select></label>
            <label className="field">Meals per day<select value={draft.mealsPerDay} onChange={(e) => onChange('mealsPerDay', e.target.value)}><option value="3">3 main meals</option><option value="4">3 meals + 1 snack</option><option value="5">3 meals + 2 snacks</option></select></label>
            <label className="field">Daily protein goal <span className="unit">g</span><input type="number" min="20" max="250" value={draft.proteinTargetG} onChange={(e) => onChange('proteinTargetG', e.target.value)} placeholder="e.g. 90" /></label>
            <label className="field">Allergies / foods to avoid<input value={draft.allergies} onChange={(e) => onChange('allergies', e.target.value)} placeholder="e.g. peanuts, lactose" /></label>
            <label className="field">Preferred foods<input value={draft.preferredFoods} onChange={(e) => onChange('preferredFoods', e.target.value)} placeholder="e.g. paneer, oats, dal" /></label>
          </div>
        </div>

        <div className="profile-block">
          <h3>03 · Recovery, Sleep, Stress &amp; Training Baseline</h3>
          <div className="field-grid three-cols">
            <label className="field">Experience level<select value={draft.fitnessLevel} onChange={(e) => onChange('fitnessLevel', e.target.value)}><option value="beginner">Beginner (3 sets base)</option><option value="intermediate">Intermediate (3–4 sets)</option><option value="advanced">Advanced (4 sets progressive)</option></select></label>
            <label className="field">Training days / week<select value={draft.trainingDays} onChange={(e) => onChange('trainingDays', e.target.value)}><option value="2">2 days</option><option value="3">3 days</option><option value="4">4 days</option><option value="5">5-day full split</option></select></label>
            <label className="field">Session duration<select value={draft.sessionDurationMinutes} onChange={(e) => onChange('sessionDurationMinutes', e.target.value)}><option value="20">20 minutes</option><option value="30">30 minutes</option><option value="45">45 minutes</option><option value="60">60 minutes</option><option value="75">75 minutes</option></select></label>
            <label className="field">Preferred environment<select value={draft.trainingPlace} onChange={(e) => onChange('trainingPlace', e.target.value)}><option value="home">At home</option><option value="gym">At a gym</option><option value="mixed">Mixed</option><option value="outdoors">Outdoors</option></select></label>
            <label className="field">Daily activity baseline<select value={draft.activityLevel} onChange={(e) => onChange('activityLevel', e.target.value)}><option value="sedentary">Sedentary (desk work)</option><option value="light">Lightly active</option><option value="moderate">Moderately active</option><option value="high">Very active</option></select></label>
            <label className="field">Sleep duration / night<select value={draft.sleepHours} onChange={(e) => onChange('sleepHours', e.target.value)}><option value="under_6">&lt; 6 hours</option><option value="6_to_7">6–7 hours</option><option value="7_to_8">7–8 hours</option><option value="over_8">8+ hours</option></select></label>
            <label className="field">Stress level (1–10) <span className="unit">{draft.stressLevel}/10</span><input type="range" min="1" max="10" value={draft.stressLevel} onChange={(e) => onChange('stressLevel', e.target.value)} /></label>
            <label className="field">Walk / run distance <span className="unit">km</span><input type="number" min="0" max="100" step="0.1" value={draft.walkDistanceKm} onChange={(e) => onChange('walkDistanceKm', e.target.value)} placeholder="1.5" /></label>
            <label className="field">Walk / run duration <span className="unit">min</span><input type="number" min="0" max="1440" step="0.1" value={draft.walkDurationMinutes} onChange={(e) => onChange('walkDurationMinutes', e.target.value)} placeholder="15" /></label>
            <label className="field">Baseline push-ups<input type="number" min="0" max="1000" value={draft.pushUps} onChange={(e) => onChange('pushUps', e.target.value)} placeholder="10" /></label>
            <label className="field">Sit-to-stands (30s)<input type="number" min="0" max="1000" value={draft.sitToStands} onChange={(e) => onChange('sitToStands', e.target.value)} placeholder="12" /></label>
            <label className="field">Health, joint or injury notes<input value={draft.healthNotes} maxLength={400} onChange={(e) => onChange('healthNotes', e.target.value)} placeholder="e.g. mild knee care, low sodium" /></label>
          </div>
        </div>

        {error && <div className="message error-message" role="alert">{error}</div>}
        {success && <div className="message success-message" role="status">{success}</div>}

        <div className="profile-save-row">
          <small>All inputs persist directly to your PostgreSQL health profile for long-term tracking.</small>
          <button type="submit" className="submit-button" disabled={saving}>
            {saving ? 'Saving profile…' : 'Save & Recalculate Plan ✦'}
          </button>
        </div>
      </form>
    </section>
  )
}
