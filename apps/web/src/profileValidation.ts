export type ComprehensiveDraft = {
  name: string
  age: string
  heightCm: string
  weightKg: string
  targetWeightKg: string
  waistCm: string
  proteinTargetG: string
  formulaSex: string
  activityLevel: string
  goal: string
  dietStyle: string
  cuisinePreference: string
  mealsPerDay: string
  allergies: string
  preferredFoods: string
  fitnessLevel: string
  sessionDurationMinutes: string
  trainingPlace: string
  trainingDays: string
  sleepHours: string
  stressLevel: string
  healthNotes: string
  walkDistanceKm: string
  walkDurationMinutes: string
  pushUps: string
  sitToStands: string
}

export function validateDraftFields(draft: ComprehensiveDraft): string | null {
  const checkRange = (raw: string, min: number, max: number, label: string) => {
    if (!raw.trim()) return null
    const num = Number(raw)
    if (!Number.isFinite(num) || num < min || num > max) return `${label} must be between ${min} and ${max}.`
    return null
  }
  const hasDist = draft.walkDistanceKm.trim() !== '' && Number(draft.walkDistanceKm) > 0
  const hasDur = draft.walkDurationMinutes.trim() !== '' && Number(draft.walkDurationMinutes) > 0
  if (hasDist !== hasDur) return 'Enter a positive walk/run distance and time together to calculate pace.'

  return (
    checkRange(draft.age, 18, 100, 'Age') ||
    checkRange(draft.heightCm, 100, 250, 'Height') ||
    checkRange(draft.weightKg, 30, 300, 'Weight') ||
    checkRange(draft.targetWeightKg, 30, 300, 'Goal weight') ||
    checkRange(draft.waistCm, 45, 200, 'Waist circumference') ||
    checkRange(draft.proteinTargetG, 20, 250, 'Daily protein goal') ||
    checkRange(draft.stressLevel, 1, 10, 'Stress level') ||
    checkRange(draft.walkDistanceKm, 0, 100, 'Walk / run distance') ||
    checkRange(draft.walkDurationMinutes, 0, 1440, 'Time taken') ||
    checkRange(draft.pushUps, 0, 1000, 'Push-ups') ||
    checkRange(draft.sitToStands, 0, 1000, 'Sit-to-stands')
  )
}
