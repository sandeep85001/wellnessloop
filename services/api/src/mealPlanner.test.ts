import test from 'node:test'
import assert from 'node:assert/strict'
import { makeMealPlan } from './mealPlanner.js'

const profile = {
  age_years: 25,
  height_cm: 180,
  weight_kg: 80,
  target_weight_kg: 60,
  protein_target_g: 80,
  formula_sex: 'male' as const,
  activity_level: 'light' as const,
  goal: 'support_weight_goal',
  diet_style: 'vegetarian',
  allergies: null,
  preferred_foods: null,
  training_days: 3,
  training_place: 'home',
}

test('creates a conservative calorie estimate and reflects a selected weight/protein goal', () => {
  const plan = makeMealPlan(profile)
  assert.equal(plan.weightGoal.currentKg, 80)
  assert.equal(plan.weightGoal.targetKg, 60)
  assert.equal(plan.weightGoal.remainingKg, 20)
  assert.equal(plan.protein.targetG, 80)
  const estimate = plan.estimate
  if (estimate === null) throw new Error('Expected an energy estimate for a complete profile.')
  const targetKcal = estimate.targetKcal
  if (targetKcal === null) throw new Error('Expected a target calorie estimate.')
  assert.ok(targetKcal < estimate.maintenanceKcal)
  assert.ok(estimate.maintenanceKcal - targetKcal <= 500)
  assert.ok(plan.protein.estimatedMenuG >= 80 || plan.protein.recommendedAddOn !== null)
})

test('uses the adult reference protein target when the user leaves it blank', () => {
  const plan = makeMealPlan({ ...profile, protein_target_g: null, target_weight_kg: null })
  assert.equal(plan.protein.targetG, 64)
})

test('protein top-up respects vegan preference and a soy allergy', () => {
  const plan = makeMealPlan({ ...profile, protein_target_g: 250, diet_style: 'vegan', allergies: 'soy' })
  assert.ok(plan.protein.recommendedAddOn)
  assert.equal(plan.protein.recommendedAddOn.name, 'Roasted chana')
  assert.ok(plan.protein.recommendedAddOn.proteinG >= (plan.protein.remainingG ?? 0))
  assert.ok(!plan.meals.some((meal) => meal.ingredients.toLowerCase().includes('paneer') || meal.ingredients.toLowerCase().includes('yogurt')))
})

test('does not recommend a dairy protein add-on for a milk allergy', () => {
  const plan = makeMealPlan({ ...profile, protein_target_g: 250, allergies: 'milk' })
  assert.ok(plan.protein.recommendedAddOn)
  assert.notEqual(plan.protein.recommendedAddOn.name, 'Plain Greek yogurt')
})

test('maintains calories for a non-weight-loss goal and handles varied adult inputs', () => {
  const plan = makeMealPlan({
    ...profile,
    age_years: 42,
    height_cm: 165,
    weight_kg: 68,
    target_weight_kg: null,
    protein_target_g: 100,
    formula_sex: 'female',
    activity_level: 'moderate',
    goal: 'build_strength',
    diet_style: 'pescatarian',
    allergies: 'peanuts',
    training_days: 5,
    training_place: 'gym',
  })
  assert.ok(plan.estimate)
  assert.equal(plan.estimate?.targetKcal, plan.estimate?.maintenanceKcal)
  assert.equal(plan.protein.targetG, 100)
  assert.equal(plan.movementDays.length, 5)
  assert.ok(plan.meals.every((meal) => Number.isFinite(meal.estimatedProteinG) && meal.estimatedProteinG > 0))
})

test('handles missing energy-estimate inputs without crashing or inventing a personal estimate', () => {
  const plan = makeMealPlan({
    ...profile,
    age_years: null,
    height_cm: null,
    weight_kg: null,
    target_weight_kg: null,
    protein_target_g: null,
    formula_sex: null,
    diet_style: 'vegan',
    allergies: 'gluten, peanuts',
  })
  assert.equal(plan.estimate, null)
  assert.equal(plan.protein.targetG, null)
  assert.ok(plan.meals.length > 0)
  assert.ok(plan.meals.every((meal) => !/wheat|roti|peanut/i.test(meal.ingredients)))
  assert.ok(Number.isFinite(plan.totalEstimatedKcal))
})

test('keeps the calorie deficit capped at 500 kcal for high-activity profiles', () => {
  const plan = makeMealPlan({
    ...profile,
    age_years: 30,
    height_cm: 190,
    weight_kg: 120,
    target_weight_kg: 80,
    protein_target_g: 150,
    activity_level: 'high',
    goal: 'support_weight_goal',
  })
  assert.ok(plan.estimate)
  if (!plan.estimate || plan.estimate.targetKcal === null) throw new Error('Expected a calorie estimate.')
  assert.ok(plan.estimate.targetKcal > 0)
  assert.ok(plan.estimate.maintenanceKcal - plan.estimate.targetKcal <= 500)
})
