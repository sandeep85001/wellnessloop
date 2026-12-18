import test from 'node:test'
import assert from 'node:assert/strict'
import { answerCoach, answerCoachWithGeminiRAG } from './coach.js'
import { retrieveKnowledge } from './rag.js'

const profile = {
  display_name: 'Maya R',
  age_years: 25,
  height_cm: 168,
  weight_kg: 72,
  target_weight_kg: 64,
  protein_target_g: 90,
  formula_sex: 'female' as const,
  activity_level: 'light' as const,
  goal: 'support_weight_goal',
  diet_style: 'vegetarian',
  allergies: 'peanuts',
  preferred_foods: 'lentils, oats',
  training_days: 3,
  training_place: 'home',
}

test('answers meal questions using the member profile and gives in-app actions', () => {
  const reply = answerCoach('What meals should I eat today?', profile)
  assert.match(reply.message, /Maya/)
  assert.match(reply.message, /kcal/)
  assert.match(reply.message, /Breakfast:/)
  assert.ok(reply.actions.some((item) => item.tab === 'meal-plan'))
})

test('answers protein questions with the saved target and personalized menu estimate', () => {
  const reply = answerCoach('How can I hit my protein goal?', profile)
  assert.match(reply.message, /90 g/)
  assert.match(reply.message, /protein/i)
  assert.ok(reply.actions.some((item) => item.tab === 'food-log'))
})

test('answers movement questions using the selected home training preference', () => {
  const reply = answerCoach('Can you suggest a workout?', profile)
  assert.match(reply.message, /home/)
  assert.match(reply.message, /3 movement days/)
  assert.match(reply.message, /stop if you feel pain/i)
  assert.ok(reply.actions.some((item) => item.tab === 'move-habits'))
})

test('repeats saved allergen guidance without guaranteeing a recipe is safe', () => {
  const reply = answerCoach('Are these meals safe with my allergy?', profile)
  assert.match(reply.message, /peanuts/)
  assert.match(reply.message, /cannot guarantee allergen safety/i)
})

test('routes urgent symptoms to urgent medical help rather than a workout plan', () => {
  const reply = answerCoach('I have chest pain during a workout', profile)
  assert.match(reply.message, /urgent medical help/i)
  assert.equal(reply.actions.length, 0)
})

test('refers medical conditions to a clinician for tailored advice', () => {
  const reply = answerCoach('I have kidney disease, what protein target should I use?', profile)
  assert.match(reply.message, /clinician or a registered dietitian/i)
})

test('handles an unrelated question with clear scope and usable quick actions', () => {
  const reply = answerCoach('Can you write my job application?', profile)
  assert.match(reply.message, /meals, protein target, 30-day diet/i)
  assert.ok(reply.actions.length >= 3)
})

test('does not invent a calorie target when required profile values are missing', () => {
  const reply = answerCoach('How many calories should I eat?', { ...profile, age_years: null, height_cm: null, weight_kg: null, formula_sex: null, protein_target_g: null })
  assert.match(reply.message, /don’t have enough profile details/i)
})

test('answers hydration, BMI/energy formula, pre-workout snack, and 3D coach questions', () => {
  const hydration = answerCoach('How much water should I drink?', profile)
  assert.match(hydration.message, /hydration/i)
  assert.ok(hydration.actions.some((a) => a.tab === 'move-habits'))

  const bmi = answerCoach('What is my BMI and resting energy?', profile)
  assert.match(bmi.message, /BMI estimate is 25\.5/i)
  assert.match(bmi.message, /Mifflin–St Jeor/i)

  const pre = answerCoach('What should I eat before a workout?', profile)
  assert.match(pre.message, /movement energy/i)
  assert.ok(pre.actions.some((a) => a.tab === 'meal-plan'))

  const studio = answerCoach('How do I use the 3D biomechanics coach?', profile)
  assert.match(studio.message, /3D Biomechanics/i)
})

test('RAG knowledge retrieval and Gemini fallback include telemetry and cited sources', async () => {
  const chunks = retrieveKnowledge('How can I balance protein and water hydration?', 3)
  assert.equal(chunks.length, 3)
  assert.ok(chunks.some((c) => c.id === 'hydration-electrolytes' || c.id === 'protein-synergy'))

  const origKey = process.env.GEMINI_API_KEY
  process.env.GEMINI_API_KEY = ''
  try {
    const ragReply = await answerCoachWithGeminiRAG('How is my hydration today?', profile, {
      hydrationGoalGlasses: 10,
      recentCheckins: [{ date: '2026-12-16', waterGlasses: 5, movementDone: true, planFollowed: true }],
      todayFoodTotals: { energyKcal: 1200, proteinG: 52, carbohydrateG: 140, fatG: 35 },
    })
    assert.equal(ragReply.mode, 'rag-fallback')
    assert.ok(ragReply.sources && ragReply.sources.length >= 1)
    assert.match(ragReply.message, /5\/10 glasses/i)
  } finally {
    process.env.GEMINI_API_KEY = origKey
  }
})
