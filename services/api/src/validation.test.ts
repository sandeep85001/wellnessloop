import test from 'node:test'
import assert from 'node:assert/strict'
import { intakeSchema, loginSchema, registerSchema } from './validation.js'

const baseIntake = {
  age: '25',
  heightCm: '180',
  weightKg: '80',
  targetWeightKg: '60',
  proteinTargetG: '80',
  formulaSex: 'male',
  activityLevel: 'moderate',
  goal: 'support_weight_goal',
  dietStyle: 'vegetarian',
  allergies: '',
  preferredFoods: 'lentils, oats',
  trainingPlace: 'gym',
  trainingDays: '4',
}

test('accepts string-form UI values and converts optional nutrition goals to numbers', () => {
  const result = intakeSchema.safeParse(baseIntake)
  assert.equal(result.success, true)
  if (!result.success) return
  assert.equal(result.data.weightKg, 80)
  assert.equal(result.data.targetWeightKg, 60)
  assert.equal(result.data.proteinTargetG, 80)
  assert.equal(result.data.trainingDays, 4)
})

test('accepts omitted optional measurements and applies documented defaults', () => {
  const result = intakeSchema.safeParse({ ...baseIntake, age: '', heightCm: '', weightKg: '', targetWeightKg: '', proteinTargetG: '', formulaSex: undefined })
  assert.equal(result.success, true)
  if (!result.success) return
  assert.equal(result.data.age, undefined)
  assert.equal(result.data.targetWeightKg, undefined)
  assert.equal(result.data.proteinTargetG, undefined)
  assert.equal(result.data.activityLevel, 'moderate')
})

test('rejects out-of-range protein, weight, age, and training-day values', () => {
  for (const invalid of [
    { proteinTargetG: '19' },
    { proteinTargetG: '251' },
    { weightKg: '29' },
    { targetWeightKg: '301' },
    { age: '17' },
    { trainingDays: '1' },
    { trainingDays: '6' },
  ]) assert.equal(intakeSchema.safeParse({ ...baseIntake, ...invalid }).success, false, JSON.stringify(invalid))
})

test('requires walk distance and duration together and both must be positive', () => {
  assert.equal(intakeSchema.safeParse({ ...baseIntake, walkDistanceKm: '1.2' }).success, false)
  assert.equal(intakeSchema.safeParse({ ...baseIntake, walkDurationMinutes: '15' }).success, false)
  assert.equal(intakeSchema.safeParse({ ...baseIntake, walkDistanceKm: '0', walkDurationMinutes: '15' }).success, false)
  assert.equal(intakeSchema.safeParse({ ...baseIntake, walkDistanceKm: '1.2', walkDurationMinutes: '15' }).success, true)
})

test('validates registration and login email/password shapes', () => {
  assert.equal(registerSchema.safeParse({ name: '  Alex  ', email: 'alex@example.com', password: 'strong-pass-123' }).success, true)
  assert.equal(registerSchema.safeParse({ name: ' ', email: 'wrong', password: 'short' }).success, false)
  assert.equal(loginSchema.safeParse({ email: 'alex@example.com', password: 'x' }).success, true)
  assert.equal(loginSchema.safeParse({ email: 'wrong', password: '' }).success, false)
})

test('rejects invalid height, negative pushUps, and invalid goal/diet enums', () => {
  for (const invalid of [
    { heightCm: '99' },
    { heightCm: '251' },
    { pushUps: '-1' },
    { sitToStands: '1001' },
    { goal: 'unknown_goal' },
    { dietStyle: 'carnivore' },
    { trainingPlace: 'mars' },
  ]) assert.equal(intakeSchema.safeParse({ ...baseIntake, ...invalid }).success, false, JSON.stringify(invalid))
})
