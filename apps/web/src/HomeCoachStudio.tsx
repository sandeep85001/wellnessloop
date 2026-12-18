import { useEffect, useMemo, useState } from 'react'
import Trainer3D, { type CoachAvatar, type DemoExercise, type TrainingEnvironment } from './Trainer3D'

type StudioProfile = {
  training_place?: string
  goal?: string
  training_days?: number
  fitness_level?: string | null
  session_duration_minutes?: number | null
  push_up_count?: number | null
  height_cm?: number | null
  weight_kg?: number | null
}
type StudioDashboard = { profile: StudioProfile } | null

type SplitExercise = {
  name: string
  demoId: DemoExercise
  sets: number
  reps: string
  rest: string
  targetMuscle: string
}

type WeeklyDay = {
  dayKey: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
  dayName: string
  shortDay: string
  focus: string
  muscles: string
  isRestDay?: boolean
  durationLabel: string
  exercises: SplitExercise[]
}

const DEFAULT_SPLIT: WeeklyDay[] = [
  {
    dayKey: 'mon', dayName: 'Monday', shortDay: 'Mon', focus: 'Chest & Triceps', muscles: 'Pectorals · Triceps · Anterior Delts', durationLabel: '45 min',
    exercises: [
      { name: 'Barbell Bench Press / Flat Press', demoId: 'bench', sets: 4, reps: '8–10 reps', rest: '2 min', targetMuscle: 'Mid Pectorals' },
      { name: 'Push-up Alignment Progression', demoId: 'pushup', sets: 3, reps: '10–12 reps', rest: '90 sec', targetMuscle: 'Upper Chest · Core' },
      { name: 'Overhead Tricep Extension', demoId: 'curl', sets: 3, reps: '10–12 reps', rest: '75 sec', targetMuscle: 'Triceps Long Head' },
    ],
  },
  {
    dayKey: 'tue', dayName: 'Tuesday', shortDay: 'Tue', focus: 'Back & Biceps', muscles: 'Lats · Rhomboids · Biceps Brachii', durationLabel: '45 min',
    exercises: [
      { name: 'Wide-Grip Lat Pulldown', demoId: 'pulldown', sets: 4, reps: '8–10 reps', rest: '2 min', targetMuscle: 'Latissimus Dorsi' },
      { name: 'Seated Row / Back Pull', demoId: 'pulldown', sets: 3, reps: '10–12 reps', rest: '90 sec', targetMuscle: 'Mid-Back · Rhomboids' },
      { name: 'Standing Dumbbell Bicep Curl', demoId: 'curl', sets: 3, reps: '10–12 reps', rest: '75 sec', targetMuscle: 'Biceps Brachii' },
    ],
  },
  {
    dayKey: 'wed', dayName: 'Wednesday', shortDay: 'Wed', focus: 'Legs & Glutes', muscles: 'Quadriceps · Hamstrings · Glutes', durationLabel: '50 min',
    exercises: [
      { name: 'Barbell Back Squat', demoId: 'squat', sets: 4, reps: '8–10 reps', rest: '2–3 min', targetMuscle: 'Quads · Glutes · Erectors' },
      { name: 'Goblet Kettlebell Squat', demoId: 'kettlebell', sets: 3, reps: '10–12 reps', rest: '90 sec', targetMuscle: 'Quads · Anterior Core' },
    ],
  },
  {
    dayKey: 'thu', dayName: 'Thursday', shortDay: 'Thu', focus: 'Abs, Core & Shoulders', muscles: 'Rectus Abdominis · Obliques · Delts', durationLabel: '40 min',
    exercises: [
      { name: 'Plank Alignment & Dead Bug', demoId: 'pushup', sets: 3, reps: '45 sec hold', rest: '60 sec', targetMuscle: 'Deep Core · Spine' },
      { name: 'Overhead Press & Lateral Raises', demoId: 'curl', sets: 3, reps: '10–12 reps', rest: '90 sec', targetMuscle: 'Medial & Anterior Delts' },
      { name: 'Rear Delt Posture Pulldown', demoId: 'pulldown', sets: 3, reps: '12–15 reps', rest: '60 sec', targetMuscle: 'Rear Delts · Posture' },
    ],
  },
  {
    dayKey: 'fri', dayName: 'Friday', shortDay: 'Fri', focus: 'Arms & Conditioning', muscles: 'Biceps · Triceps · Aerobic Base', durationLabel: '40 min',
    exercises: [
      { name: 'Strict Dumbbell Concentration Curl', demoId: 'curl', sets: 3, reps: '10–12 reps', rest: '75 sec', targetMuscle: 'Biceps Peak' },
      { name: 'Close-Grip Bench Press', demoId: 'bench', sets: 3, reps: '8–10 reps', rest: '90 sec', targetMuscle: 'Triceps Lateral Head' },
      { name: 'Kettlebell Conditioning Complex', demoId: 'kettlebell', sets: 3, reps: '12 reps', rest: '60 sec', targetMuscle: 'Full-Body Stamina' },
    ],
  },
  {
    dayKey: 'sat', dayName: 'Saturday', shortDay: 'Sat', focus: 'Active Recovery Walk', muscles: 'Mobility · Aerobic Recovery', isRestDay: true, durationLabel: '25 min',
    exercises: [{ name: 'Brisk Outdoor Walk & Hip Flow', demoId: 'kettlebell', sets: 1, reps: '25–30 min', rest: 'Conversational', targetMuscle: 'Joint Recovery' }],
  },
  {
    dayKey: 'sun', dayName: 'Sunday', shortDay: 'Sun', focus: 'Rest & Hydration Reset', muscles: 'Sleep · Meal Prep · Mobility', isRestDay: true, durationLabel: '15 min',
    exercises: [{ name: 'Gentle Breathwork & Spine Stretch', demoId: 'pushup', sets: 1, reps: '15 min', rest: 'Relaxed', targetMuscle: 'Nervous System Reset' }],
  },
]

const studioModes: Array<{ id: CoachAvatar; name: string; role: string; badge: string }> = [
  { id: 'kai', name: 'Clinical Emerald', role: 'Dark Stage', badge: '◈' },
  { id: 'hana', name: 'Mineral Daylight', role: 'Light Stage', badge: '◎' },
  { id: 'ren', name: 'Nocturne Mesh', role: 'Slate Mesh', badge: '◆' },
]

const demos: Array<{
  id: DemoExercise
  name: string
  equipment: string
  muscles: string
  level: string
  icon: string
  steps: Array<{ title: string; cue: string; phase: number }>
}> = [
  {
    id: 'pushup', name: 'Push-up Alignment', equipment: 'MAT · PARALLETTES', muscles: 'Pectorals · Triceps · Core', level: 'FOUNDATION', icon: '↗',
    steps: [
      { title: 'Stack shoulders over wrists', cue: 'Plant palms slightly outside shoulder width to neutralize wrist torque.', phase: 0 },
      { title: 'Engage lumbar & glute line', cue: 'Brace abdomen smoothly so head, hips, and ankles form a straight neutral line.', phase: 0 },
      { title: 'Controlled 2s lowering', cue: 'Tuck elbows ~45° from ribs while lowering sternum cleanly toward mat.', phase: 1 },
      { title: 'Press symmetrically to top', cue: 'Exhale and push evenly through palms without flaring elbows.', phase: 0 },
    ],
  },
  {
    id: 'squat', name: 'Barbell Squat', equipment: 'POWER RACK · BARBELL', muscles: 'Quadriceps · Glutes · Erectors', level: 'GYM MECHANICS', icon: '⬆',
    steps: [
      { title: 'Verify rack & safety pins', cue: 'Set safety spotter rails just below comfortable bottom depth before loading weight.', phase: 0 },
      { title: 'Balanced midfoot walkout', cue: 'Center the bar across upper traps, brace breath, and step squarely onto platform.', phase: 0 },
      { title: 'Hip hinge & knee tracking', cue: 'Send hips back and down; let knees track inline over 2nd–3rd toes.', phase: 1 },
      { title: 'Full-foot vertical drive', cue: 'Push evenly through heels and midfoot to return upright.', phase: 0 },
    ],
  },
  {
    id: 'curl', name: 'Dumbbell Curl', equipment: 'DUMBBELL RACK', muscles: 'Biceps Brachii · Forearms', level: 'ISOLATION', icon: '◉',
    steps: [
      { title: 'Select controlled load', cue: 'Stand tall with soft knees, shoulders retracted, and neutral ribcage.', phase: 0 },
      { title: 'Fix upper arm axis', cue: 'Pin elbows gently beside ribs to eliminate shoulder swing.', phase: 0 },
      { title: 'Concentric curl arc', cue: 'Lift weights smoothly upward through full biceps contraction.', phase: 1 },
      { title: 'Controlled 2s descent', cue: 'Lower dumbbells deliberately to full extension without snapping elbows.', phase: 0 },
    ],
  },
  {
    id: 'pulldown', name: 'Lat Pulldown', equipment: 'CABLE TOWER · STACK', muscles: 'Latissimus Dorsi · Mid-Back', level: 'POSTURE GUIDE', icon: '⌄',
    steps: [
      { title: 'Lock thigh pad stability', cue: 'Select comfortable pin weight and anchor thighs firmly under support pad.', phase: 0 },
      { title: 'Depress shoulder blades', cue: 'Grip wider than shoulders and initiate pull by lowering scapulae downward.', phase: 0 },
      { title: 'Drive elbows to flanks', cue: 'Guide bar toward upper sternum using back muscles rather than wrists.', phase: 1 },
      { title: 'Smooth overhead return', cue: 'Control the cable stack smoothly back to full stretch.', phase: 0 },
    ],
  },
  {
    id: 'bench', name: 'Bench Press', equipment: 'BENCH · OLYMPIC BAR', muscles: 'Pectorals · Front Delts · Triceps', level: 'SPOTTER ADVISED', icon: '━',
    steps: [
      { title: '5-point bench stability', cue: 'Keep head, upper back, glutes, and both feet anchored solidly.', phase: 0 },
      { title: 'Stacked forearm line', cue: 'Align eyes under barbell with wrists stacked directly over elbows.', phase: 0 },
      { title: 'Controlled lower to sternum', cue: 'Bring bar steadily toward mid-chest at ~45° upper-arm angle.', phase: 1 },
      { title: 'Press smoothly to rack', cue: 'Drive bar upward evenly before guiding back onto rack hooks.', phase: 0 },
    ],
  },
  {
    id: 'kettlebell', name: 'Kettlebell Squat', equipment: 'KETTLEBELL · MAT', muscles: 'Quads · Glutes · Upper Core', level: 'FULL BODY', icon: '◈',
    steps: [
      { title: 'Rack kettlebell at chest', cue: 'Hold bell by the horns close against your sternum with vertical forearms.', phase: 0 },
      { title: 'Set balanced stance', cue: 'Place feet slightly wider than hips with toes turned outward gently.', phase: 0 },
      { title: 'Upright deep descent', cue: 'Lower hips smoothly between knees keeping chest tall and brace tight.', phase: 1 },
      { title: 'Drive through midfoot', cue: 'Stand tall evenly and exhale near top lockout.', phase: 0 },
    ],
  },
]

function todayDayKey(): WeeklyDay['dayKey'] {
  const keys: WeeklyDay['dayKey'][] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
  return keys[new Date().getDay()] ?? 'mon'
}

export default function HomeCoachStudio({
  dashboard,
  onOpenCoach,
  onOpenMovement,
}: {
  dashboard: StudioDashboard
  onOpenCoach: () => void
  onOpenMovement: () => void
}) {
  const preferred = dashboard?.profile.training_place?.toLowerCase().includes('gym') ? 'squat' : 'pushup'
  const [exerciseId, setExerciseId] = useState<DemoExercise>(preferred)
  const [avatar, setAvatar] = useState<CoachAvatar>('kai')
  const [stepIndex, setStepIndex] = useState(0)
  const [playing, setPlaying] = useState(true)
  const [environment, setEnvironment] = useState<TrainingEnvironment>(
    dashboard?.profile.training_place?.toLowerCase().includes('gym') ? 'gym' : 'home',
  )
  const [weeklySplit, setWeeklySplit] = useState<WeeklyDay[]>(DEFAULT_SPLIT)
  const [selectedDayKey, setSelectedDayKey] = useState<WeeklyDay['dayKey']>(() => {
    const k = todayDayKey()
    return k === 'sat' || k === 'sun' ? 'mon' : k
  })
  const [selectedSplitExName, setSelectedSplitExName] = useState<string>('')
  const [setsCompletedByEx, setSetsCompletedByEx] = useState<Record<string, number>>({})
  const [logStatus, setLogStatus] = useState('')
  const [loggingSet, setLoggingSet] = useState(false)

  useEffect(() => {
    void fetch('/api/v1/workouts/weekly-split')
      .then(async (r) => {
        if (!r.ok) return
        const body = (await r.json()) as { days?: WeeklyDay[] }
        if (Array.isArray(body.days) && body.days.length > 0) setWeeklySplit(body.days)
      })
      .catch(() => undefined)
  }, [])

  const activeDay = useMemo(
    () => weeklySplit.find((d) => d.dayKey === selectedDayKey) ?? weeklySplit[0],
    [weeklySplit, selectedDayKey],
  )

  const activeSplitExercise = useMemo(
    () => activeDay.exercises.find((e) => e.name === selectedSplitExName) ?? activeDay.exercises[0],
    [activeDay, selectedSplitExName],
  )

  const demo = useMemo(() => demos.find((item) => item.id === exerciseId) ?? demos[0], [exerciseId])
  const activeStep = demo.steps[stepIndex] ?? demo.steps[0]
  const doneSets = setsCompletedByEx[activeSplitExercise?.name ?? demo.name] ?? 0
  const targetSets = activeSplitExercise?.sets ?? 3

  const selectExercise = (id: DemoExercise, exName?: string) => {
    setExerciseId(id)
    if (exName) setSelectedSplitExName(exName)
    setStepIndex(0)
    setPlaying(true)
  }

  async function logCompletedSet() {
    const exName = activeSplitExercise?.name ?? demo.name
    const nextCount = Math.min(20, doneSets + 1)
    setSetsCompletedByEx((prev) => ({ ...prev, [exName]: nextCount }))
    setLoggingSet(true)
    setLogStatus('')
    try {
      const resp = await fetch('/api/v1/workouts/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dayKey: activeDay.dayKey,
          exerciseName: exName,
          setsCompleted: nextCount,
          repsTarget: activeSplitExercise?.reps ?? '10–12 reps',
        }),
      })
      if (resp.ok) setLogStatus(`Logged Set ${nextCount}/${targetSets} for ${exName}`)
    } catch {
      /* kept locally if offline */
    } finally {
      setLoggingSet(false)
    }
  }

  const heightStr = dashboard?.profile.height_cm ? `${dashboard.profile.height_cm} cm` : 'Height: add in profile'
  const weightStr = dashboard?.profile.weight_kg ? `${dashboard.profile.weight_kg} kg` : 'Weight: add in profile'

  return (
    <section className="home-coach-studio" aria-label="Interactive 3D biomechanics and weekly training studio">
      <header className="studio-heading">
        <div>
          <span className="eyebrow">3D BIOMECHANICS &amp; 5-DAY TRAINING STUDIO</span>
          <h2>Guided 3D Form &amp; Weekly Workout Split</h2>
          <p>Select your training day (Mon–Sun), inspect target sets &amp; reps, and orbit the anatomical 3D guide.</p>
        </div>
        <div className="studio-header-right">
          <div className="studio-metrics-chip" aria-label="Saved body measurements">
            <span>{heightStr}</span>
            <i>·</i>
            <span>{weightStr}</span>
          </div>
          <div className="studio-live-pill">
            <i /> KINESIOLOGY RIG
          </div>
        </div>
      </header>

      {/* Complete Weekly Split Selector (Monday Chest/Triceps -> Sunday Recovery) */}
      <div className="studio-week-strip" role="tablist" aria-label="Weekly training split">
        {weeklySplit.map((day) => (
          <button
            key={day.dayKey}
            type="button"
            role="tab"
            aria-selected={selectedDayKey === day.dayKey}
            className={`${selectedDayKey === day.dayKey ? 'active' : ''} ${day.isRestDay ? 'rest-day' : ''}`}
            onClick={() => {
              setSelectedDayKey(day.dayKey)
              const first = day.exercises[0]
              if (first) selectExercise(first.demoId, first.name)
            }}
          >
            <small>{day.shortDay.toUpperCase()}</small>
            <b>{day.focus}</b>
            <span>{day.exercises.length} {day.exercises.length === 1 ? 'block' : 'exercises'}</span>
          </button>
        ))}
      </div>

      {/* Selected Day Exercises with Sets x Reps */}
      <div className="studio-day-plan-panel">
        <div className="studio-day-head">
          <div>
            <strong>{activeDay.dayName}: {activeDay.focus}</strong>
            <small>{activeDay.muscles} · Est. {activeDay.durationLabel}</small>
          </div>
          <span className="studio-day-badge">{activeDay.isRestDay ? 'Active Recovery' : `${activeDay.exercises.reduce((s, e) => s + e.sets, 0)} Total Sets`}</span>
        </div>
        <div className="studio-day-exercises">
          {activeDay.exercises.map((ex) => {
            const isSelected = activeSplitExercise?.name === ex.name
            const logged = setsCompletedByEx[ex.name] ?? 0
            return (
              <button
                key={`${activeDay.dayKey}-${ex.name}`}
                type="button"
                className={isSelected ? 'active' : ''}
                onClick={() => selectExercise(ex.demoId, ex.name)}
              >
                <div className="ex-main">
                  <b>{ex.name}</b>
                  <small>{ex.targetMuscle}</small>
                </div>
                <div className="ex-sets">
                  <strong>{ex.sets} sets × {ex.reps}</strong>
                  <span>Rest {ex.rest}{logged > 0 ? ` · ${logged}/${ex.sets} done` : ''}</span>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="studio-top-controls">
        <div className="studio-avatar-picker" role="group" aria-label="Choose studio lighting mode">
          <small>STAGE CONTRAST</small>
          <div>
            {studioModes.map((choice) => (
              <button
                key={choice.id}
                type="button"
                className={avatar === choice.id ? 'active' : ''}
                onClick={() => setAvatar(choice.id)}
              >
                <span>{choice.badge}</span>
                <b>{choice.name}</b>
                <i>{choice.role}</i>
              </button>
            ))}
          </div>
        </div>

        <div className="studio-environment-picker" role="group" aria-label="Choose a scene background">
          {(
            [
              { id: 'gym', label: 'Gym Lab' },
              { id: 'home', label: 'Home Studio' },
              { id: 'nature', label: 'Outdoors' },
            ] as const
          ).map((item) => (
            <button key={item.id} className={environment === item.id ? 'active' : ''} onClick={() => setEnvironment(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="studio-equipment-picker" role="group" aria-label="Choose 3D equipment rig">
        {demos.map((item) => (
          <button key={item.id} className={exerciseId === item.id ? 'active' : ''} onClick={() => selectExercise(item.id)}>
            <span>{item.icon}</span>
            <b>{item.name}</b>
            <small>{item.equipment}</small>
          </button>
        ))}
      </div>

      <div className="studio-layout">
        <div className="trainer-scene">
          <Trainer3D
            exercise={exerciseId}
            avatar={avatar}
            playing={playing}
            phase={activeStep.phase}
            environment={environment}
            heightCm={dashboard?.profile.height_cm}
            weightKg={dashboard?.profile.weight_kg}
          />
        </div>
        <article className="studio-guide">
          <div className="studio-guide-top">
            <span className="studio-level">{demo.level}</span>
            <span className="studio-place">{demo.equipment}</span>
          </div>
          <h3>{activeSplitExercise?.name ?? demo.name}</h3>
          <div className="studio-muscle-badge">Target: <strong>{activeSplitExercise?.targetMuscle ?? demo.muscles}</strong></div>

          {/* Sets & Reps Log (Replaced Timer with Sets Tracker saved to DB) */}
          <div className="studio-sets-bar" aria-label="Exercise sets progress">
            <div>
              <small>TARGET PRESCRIPTION</small>
              <strong>{targetSets} sets × {activeSplitExercise?.reps ?? '10–12 reps'}</strong>
              <span>Logged today: {doneSets} / {targetSets} sets · Rest {activeSplitExercise?.rest ?? '90 sec'}</span>
            </div>
            <div className="studio-timer-btns">
              <button type="button" className="studio-log-set-btn" disabled={loggingSet} onClick={() => void logCompletedSet()}>
                {loggingSet ? 'Saving…' : `+1 Complete Set`}
              </button>
            </div>
          </div>
          {logStatus && <p className="studio-log-status" role="status">{logStatus}</p>}

          <div className="studio-step-header">
            <span>
              PHASE {stepIndex + 1} <i>/ {demo.steps.length}</i>
            </span>
            <span className="studio-step-dots">
              {demo.steps.map((_, index) => (
                <button
                  key={index}
                  aria-label={`Go to step ${index + 1}`}
                  className={index === stepIndex ? 'current' : index < stepIndex ? 'done' : ''}
                  onClick={() => {
                    setStepIndex(index)
                    setPlaying(false)
                  }}
                />
              ))}
            </span>
          </div>
          <div className="studio-step-card">
            <span className="studio-step-icon">{String(stepIndex + 1).padStart(2, '0')}</span>
            <div>
              <b>{activeStep.title}</b>
              <p>{activeStep.cue}</p>
            </div>
          </div>
          <div className="studio-step-controls">
            <button
              onClick={() => {
                setStepIndex((i) => Math.max(i - 1, 0))
                setPlaying(false)
              }}
              disabled={stepIndex === 0}
            >
              ← Previous
            </button>
            <button
              className="studio-next"
              onClick={() => {
                if (stepIndex === demo.steps.length - 1) setStepIndex(0)
                else setStepIndex((i) => i + 1)
                setPlaying(false)
              }}
            >
              {stepIndex === demo.steps.length - 1 ? '↻ Replay sequence' : 'Next phase →'}
            </button>
          </div>
          <div className="studio-actions">
            <button className="studio-primary" onClick={() => setPlaying((value) => !value)}>
              {playing ? 'Ⅱ Pause 3D rig' : '▶ Play 3D rig'}
            </button>
            <button className="studio-chat-link" onClick={onOpenCoach}>
              Ask AI coach <span>↗</span>
            </button>
          </div>
          <button className="studio-week-link" onClick={onOpenMovement}>
            Open 3D water tracker &amp; habits <span>→</span>
          </button>
        </article>
      </div>
      <p className="studio-disclaimer">
        Model proportions reflect an illustrative scaling from saved height and weight—not a body scan or medical assessment.
        This 3D guide demonstrates joint mechanics only; start with light loads and stop immediately if you feel pain or dizziness.
      </p>
    </section>
  )
}
