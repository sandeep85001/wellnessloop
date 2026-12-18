import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWeekly5DaySplit } from './workouts.js'
import { intakeSchema } from './validation.js'

test('builds complete 7-day schedule with 5 structured training days and sets/reps', () => {
  const beginner = buildWeekly5DaySplit({ fitnessLevel: 'beginner', trainingPlace: 'gym', sessionDurationMinutes: 45 })
  assert.equal(beginner.length, 7)
  assert.equal(beginner[0].focus, 'Chest & Triceps')
  assert.equal(beginner[1].focus, 'Back & Biceps')
  assert.equal(beginner[2].focus, 'Legs & Glutes')
  assert.equal(beginner[3].focus, 'Abs, Core & Shoulders')
  assert.equal(beginner[4].focus, 'Arms & Conditioning')
  assert.equal(beginner[5].isRestDay, true)
  assert.equal(beginner[6].isRestDay, true)
  assert.equal(beginner[0].exercises[0].sets, 3)

  const intermediate = buildWeekly5DaySplit({ fitnessLevel: 'intermediate', trainingPlace: 'gym', sessionDurationMinutes: 60 })
  assert.equal(intermediate[0].exercises[0].sets, 4)
})

test('validates extended health, lifestyle, sleep, stress, waist, and training intake fields', () => {
  const parsed = intakeSchema.parse({
    name: 'Sandeep',
    age: '26',
    heightCm: '174',
    weightKg: '72',
    waistCm: '82',
    goal: 'build_strength',
    dietStyle: 'vegetarian',
    trainingPlace: 'gym',
    trainingDays: '5',
    fitnessLevel: 'intermediate',
    sleepHours: '7_to_8',
    stressLevel: '4',
    mealsPerDay: '4',
    cuisinePreference: 'indian',
    sessionDurationMinutes: '50',
    healthNotes: 'Mild knee care',
  })
  assert.equal(parsed.waistCm, 82)
  assert.equal(parsed.fitnessLevel, 'intermediate')
  assert.equal(parsed.cuisinePreference, 'indian')
  assert.equal(parsed.stressLevel, 4)
})
