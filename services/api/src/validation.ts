import { z } from 'zod'

export const optionalNumber = (min: number, max: number) => z.preprocess(
  (value) => value === '' || value === undefined || value === null ? undefined : Number(value),
  z.number().finite().min(min).max(max).optional(),
)

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(40),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128),
})
export const loginSchema = z.object({ email: z.string().trim().email().max(254), password: z.string().min(1).max(128) })
export const intakeSchema = z.object({
  name: z.string().trim().max(40).default(''),
  age: optionalNumber(18, 100),
  heightCm: optionalNumber(100, 250),
  weightKg: optionalNumber(30, 300),
  targetWeightKg: optionalNumber(30, 300),
  proteinTargetG: optionalNumber(20, 250),
  formulaSex: z.enum(['female', 'male']).optional(),
  activityLevel: z.enum(['sedentary', 'light', 'moderate', 'high']).default('light'),
  goal: z.enum(['build_habits', 'improve_stamina', 'build_strength', 'balanced_meals', 'support_weight_goal']),
  dietStyle: z.enum(['no_preference', 'vegetarian', 'vegan', 'pescatarian']),
  allergies: z.string().trim().max(300).default(''),
  preferredFoods: z.string().trim().max(200).default(''),
  trainingPlace: z.enum(['home', 'gym', 'mixed', 'outdoors']),
  trainingDays: z.coerce.number().int().min(2).max(5),
  walkDistanceKm: optionalNumber(0, 100),
  walkDurationMinutes: optionalNumber(0, 1440),
  pushUps: optionalNumber(0, 1000),
  sitToStands: optionalNumber(0, 1000),
  fitnessLevel: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
  sleepHours: z.enum(['under_6', '6_to_7', '7_to_8', 'over_8']).default('7_to_8'),
  stressLevel: z.coerce.number().int().min(1).max(10).default(5),
  waistCm: optionalNumber(45, 200),
  mealsPerDay: z.coerce.number().int().min(3).max(5).default(4),
  cuisinePreference: z.enum(['balanced', 'indian', 'mediterranean', 'high_protein']).default('balanced'),
  sessionDurationMinutes: z.coerce.number().int().min(15).max(120).default(45),
  healthNotes: z.string().trim().max(400).default(''),
}).refine((data) => {
  const hasDistance = data.walkDistanceKm !== undefined && data.walkDistanceKm > 0
  const hasDuration = data.walkDurationMinutes !== undefined && data.walkDurationMinutes > 0
  return hasDistance === hasDuration
}, { path: ['walkDistanceKm'], message: 'Enter a positive distance and time together to calculate pace.' })

export type Intake = z.infer<typeof intakeSchema>
