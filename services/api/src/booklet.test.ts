import test from 'node:test'
import assert from 'node:assert/strict'
import { make30DayPlan, render30DayBookletPdf } from './booklet.js'

const sampleProfile = {
  display_name: 'Sandeep Test',
  age_years: 26,
  height_cm: 174,
  weight_kg: 72,
  target_weight_kg: 68,
  protein_target_g: 95,
  formula_sex: 'male' as const,
  activity_level: 'moderate' as const,
  goal: 'build_strength',
  diet_style: 'vegetarian',
  allergies: 'peanuts',
  preferred_foods: 'paneer, oats',
  training_days: 4,
  training_place: 'gym',
  water_goal_glasses: 10,
}

test('generates a complete 30-day plan with 4 weeks, allergy filtering, and smart grocery list', () => {
  const plan = make30DayPlan(sampleProfile)
  assert.equal(plan.days.length, 30)
  assert.equal(plan.weeks.length, 4)
  assert.equal(plan.waterGoalGlasses, 10)
  assert.ok(plan.groceryList.length >= 3)
  for (const d of plan.days) {
    assert.doesNotMatch(d.breakfast.name.toLowerCase(), /peanut/)
    assert.ok(d.totalKcal > 800)
    assert.ok(d.totalProteinG > 30)
  }
})

test('renders a valid non-empty multi-page PDF booklet binary', async () => {
  const plan = make30DayPlan(sampleProfile)
  const pdfBuffer = await render30DayBookletPdf(plan, sampleProfile)
  assert.ok(pdfBuffer.length > 4000, `Expected booklet PDF > 4KB, got ${pdfBuffer.length}`)
  assert.equal(pdfBuffer.subarray(0, 5).toString('ascii'), '%PDF-')
})
