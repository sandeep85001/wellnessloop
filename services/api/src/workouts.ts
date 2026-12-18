export type DemoExerciseKey = 'pushup' | 'squat' | 'curl' | 'pulldown' | 'bench' | 'kettlebell'

export type SplitExercise = {
  name: string
  demoId: DemoExerciseKey
  sets: number
  reps: string
  rest: string
  targetMuscle: string
  homeAlternative: string
}

export type WeeklySplitDay = {
  dayKey: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
  dayName: string
  shortDay: string
  focus: string
  muscles: string
  isRestDay?: boolean
  durationLabel: string
  exercises: SplitExercise[]
}

export function buildWeekly5DaySplit(options: {
  fitnessLevel?: string | null
  trainingPlace?: string | null
  sessionDurationMinutes?: number | null
}): WeeklySplitDay[] {
  const level = options.fitnessLevel === 'intermediate' || options.fitnessLevel === 'advanced' ? options.fitnessLevel : 'beginner'
  const baseCompoundSets = level === 'beginner' ? 3 : 4
  const accessorySets = level === 'advanced' ? 4 : 3
  const place = options.trainingPlace === 'outdoors' ? 'outdoors' : options.trainingPlace === 'home' ? 'home' : 'gym'
  const durationLabel = `${options.sessionDurationMinutes ?? 45} min`

  return [
    {
      dayKey: 'mon',
      dayName: 'Monday',
      shortDay: 'Mon',
      focus: 'Chest & Triceps',
      muscles: 'Pectorals · Anterior Delts · Triceps',
      durationLabel,
      exercises: [
        {
          name: place === 'home' ? 'Decline / Standard Push-up' : 'Barbell Bench Press',
          demoId: place === 'home' ? 'pushup' : 'bench',
          sets: baseCompoundSets,
          reps: level === 'beginner' ? '8–10 reps' : '6–8 reps',
          rest: '2 min',
          targetMuscle: 'Mid & Upper Pectorals',
          homeAlternative: 'Incline or flat push-up progression',
        },
        {
          name: 'Incline Push-up / Dumbbell Press',
          demoId: 'pushup',
          sets: accessorySets,
          reps: '10–12 reps',
          rest: '90 sec',
          targetMuscle: 'Clavicular Chest · Anterior Deltoid',
          homeAlternative: 'Hands-elevated controlled push-ups',
        },
        {
          name: 'Overhead Tricep Extension',
          demoId: 'curl',
          sets: 3,
          reps: '10–12 reps',
          rest: '75 sec',
          targetMuscle: 'Triceps Long Head',
          homeAlternative: 'Single dumbbell / band overhead extension',
        },
        {
          name: 'Close-Grip Bench / Tricep Pushdown',
          demoId: 'bench',
          sets: 3,
          reps: '12–15 reps',
          rest: '60 sec',
          targetMuscle: 'Lateral Triceps · Chest Lockout',
          homeAlternative: 'Diamond / close-grip push-ups',
        },
      ],
    },
    {
      dayKey: 'tue',
      dayName: 'Tuesday',
      shortDay: 'Tue',
      focus: 'Back & Biceps',
      muscles: 'Lats · Rhomboids · Biceps Brachii',
      durationLabel,
      exercises: [
        {
          name: place === 'home' ? 'Resistance Band / Doorway Pulldown' : 'Wide-Grip Lat Pulldown',
          demoId: 'pulldown',
          sets: baseCompoundSets,
          reps: '8–10 reps',
          rest: '2 min',
          targetMuscle: 'Latissimus Dorsi · Teres Major',
          homeAlternative: 'Band kneeling lat pulldown',
        },
        {
          name: 'Seated Cable / Bent-Over Row',
          demoId: 'pulldown',
          sets: accessorySets,
          reps: '10–12 reps',
          rest: '90 sec',
          targetMuscle: 'Mid-Back · Rhomboids · Traps',
          homeAlternative: 'Single-arm dumbbell or band row',
        },
        {
          name: 'Standing Dumbbell Bicep Curl',
          demoId: 'curl',
          sets: accessorySets,
          reps: '10–12 reps',
          rest: '75 sec',
          targetMuscle: 'Biceps Brachii',
          homeAlternative: 'Strict elbow-tucked dumbbell curl',
        },
        {
          name: 'Hammer Curl & Scapular Retraction',
          demoId: 'curl',
          sets: 3,
          reps: '12 reps',
          rest: '60 sec',
          targetMuscle: 'Brachialis · Forearms',
          homeAlternative: 'Neutral-grip hammer curl',
        },
      ],
    },
    {
      dayKey: 'wed',
      dayName: 'Wednesday',
      shortDay: 'Wed',
      focus: 'Legs & Glutes',
      muscles: 'Quadriceps · Hamstrings · Glutes',
      durationLabel,
      exercises: [
        {
          name: place === 'gym' ? 'Barbell Back Squat' : 'Goblet Kettlebell Squat',
          demoId: place === 'gym' ? 'squat' : 'kettlebell',
          sets: baseCompoundSets,
          reps: level === 'beginner' ? '8–10 reps' : '6–8 reps',
          rest: '2–3 min',
          targetMuscle: 'Quads · Glutes · Core Bracing',
          homeAlternative: 'Kettlebell / backpack goblet squat',
        },
        {
          name: 'Romanian Hip Hinge / Kettlebell Squat',
          demoId: 'kettlebell',
          sets: accessorySets,
          reps: '10–12 reps',
          rest: '90 sec',
          targetMuscle: 'Hamstrings · Glute Max',
          homeAlternative: 'Single-leg glute bridge or KB hinge',
        },
        {
          name: 'Split Squat / Alternating Lunge',
          demoId: 'squat',
          sets: 3,
          reps: '10 / leg',
          rest: '90 sec',
          targetMuscle: 'Quads · Hip Stabilizers',
          homeAlternative: 'Bodyweight reverse lunge',
        },
        {
          name: 'Standing Calf Raises',
          demoId: 'kettlebell',
          sets: 4,
          reps: '12–15 reps',
          rest: '60 sec',
          targetMuscle: 'Gastrocnemius · Soleus',
          homeAlternative: 'Step-edge slow calf raises',
        },
      ],
    },
    {
      dayKey: 'thu',
      dayName: 'Thursday',
      shortDay: 'Thu',
      focus: 'Abs, Core & Shoulders',
      muscles: 'Rectus Abdominis · Obliques · Deltoids',
      durationLabel,
      exercises: [
        {
          name: 'Forearm Plank Alignment Hold',
          demoId: 'pushup',
          sets: 3,
          reps: level === 'beginner' ? '35–45 sec' : '50–60 sec',
          rest: '60 sec',
          targetMuscle: 'Transverse Abdominis · Deep Core',
          homeAlternative: 'Mat forearm plank',
        },
        {
          name: 'Controlled Dead Bug / Knee Raise',
          demoId: 'pushup',
          sets: 3,
          reps: '12 reps / side',
          rest: '60 sec',
          targetMuscle: 'Lower Abs · Lumbar Stability',
          homeAlternative: 'Supine hollow dead bug',
        },
        {
          name: 'Seated Overhead Dumbbell Press',
          demoId: 'curl',
          sets: baseCompoundSets,
          reps: '8–10 reps',
          rest: '90 sec',
          targetMuscle: 'Anterior & Medial Deltoids',
          homeAlternative: 'Standing alternating press',
        },
        {
          name: 'Lateral Raise & Rear Delt Pull',
          demoId: 'pulldown',
          sets: 3,
          reps: '12–15 reps',
          rest: '60 sec',
          targetMuscle: 'Side & Rear Shoulders · Posture',
          homeAlternative: 'Light lateral raises + band pull-apart',
        },
      ],
    },
    {
      dayKey: 'fri',
      dayName: 'Friday',
      shortDay: 'Fri',
      focus: 'Arms & Conditioning',
      muscles: 'Biceps · Triceps · Aerobic Core',
      durationLabel,
      exercises: [
        {
          name: 'Strict Concentration / Preacher Curl',
          demoId: 'curl',
          sets: 3,
          reps: '10–12 reps',
          rest: '75 sec',
          targetMuscle: 'Biceps Peak · Brachialis',
          homeAlternative: 'Seated knee-braced dumbbell curl',
        },
        {
          name: 'Close-Grip Bench Press / Dips',
          demoId: 'bench',
          sets: 3,
          reps: '8–10 reps',
          rest: '90 sec',
          targetMuscle: 'All 3 Tricep Heads',
          homeAlternative: 'Bench dips or close-grip push-up',
        },
        {
          name: 'Kettlebell Full-Body Complex',
          demoId: 'kettlebell',
          sets: 3,
          reps: '12 reps',
          rest: '75 sec',
          targetMuscle: 'Legs · Core · Work Capacity',
          homeAlternative: 'Goblet squat + brisk step combo',
        },
        {
          name: 'Zone-2 Walk / Bike Finisher',
          demoId: 'squat',
          sets: 1,
          reps: '15–20 min',
          rest: 'Steady pace',
          targetMuscle: 'Cardiovascular Endurance',
          homeAlternative: 'Brisk outdoor or treadmill walk',
        },
      ],
    },
    {
      dayKey: 'sat',
      dayName: 'Saturday',
      shortDay: 'Sat',
      focus: 'Active Recovery & Mobility',
      muscles: 'Hips · Thoracic Spine · Cardio Base',
      isRestDay: true,
      durationLabel: '25 min',
      exercises: [
        {
          name: 'Easy Outdoor Zone-2 Walk',
          demoId: 'kettlebell',
          sets: 1,
          reps: '25–30 min',
          rest: 'Conversational pace',
          targetMuscle: 'Aerobic Recovery · Blood Flow',
          homeAlternative: 'Neighborhood or park walk',
        },
        {
          name: 'Hip & Shoulder Mobility Flow',
          demoId: 'pushup',
          sets: 2,
          reps: '5 min flow',
          rest: '30 sec',
          targetMuscle: 'Joint Range of Motion',
          homeAlternative: 'Cat-cow, world greatest stretch, deep squat hold',
        },
      ],
    },
    {
      dayKey: 'sun',
      dayName: 'Sunday',
      shortDay: 'Sun',
      focus: 'Full Rest & Weekly Prep',
      muscles: 'CNS Recovery · Hydration & Sleep Reset',
      isRestDay: true,
      durationLabel: '15 min',
      exercises: [
        {
          name: 'Gentle Breathwork & Walk',
          demoId: 'pushup',
          sets: 1,
          reps: '15 min easy',
          rest: 'Relaxed',
          targetMuscle: 'Stress Reduction & Recovery',
          homeAlternative: 'Light stretch + review next week meal booklet',
        },
      ],
    },
  ]
}
