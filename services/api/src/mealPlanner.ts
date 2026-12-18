const activityFactors = { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 } as const
const mealCatalog = [
  { id: 'oats-banana', slot: 'Breakfast', name: 'Banana chia oats', vegan: true, portion: '40 g oats, 1 medium banana, 200 ml soy milk, 10 g chia', ingredients: 'Oats, soy milk, banana, chia seeds', kcal: 370, protein: 14, carbs: 59, fat: 10 },
  { id: 'idli-sambar', slot: 'Breakfast', name: 'Idli with sambar', vegan: true, portion: '3 idli, 1 cup lentil sambar, extra vegetables', ingredients: 'Idli, lentil sambar, vegetables', kcal: 390, protein: 15, carbs: 72, fat: 6 },
  { id: 'poha-peas', slot: 'Breakfast', name: 'Peas and peanut poha', vegan: true, portion: '60 g dry poha, 50 g peas, 10 g peanuts, vegetables, 1 tsp oil', ingredients: 'Flattened rice, peas, peanuts, vegetables', kcal: 360, protein: 11, carbs: 57, fat: 11 },
  { id: 'dal-rice', slot: 'Lunch', name: 'Dal, rice and vegetables', vegan: true, portion: '1 cup cooked lentils, 1 cup cooked rice, 1 cup vegetables, 1 tsp oil', ingredients: 'Lentils, rice, mixed vegetables, oil', kcal: 560, protein: 22, carbs: 92, fat: 12 },
  { id: 'chickpea-bowl', slot: 'Lunch', name: 'Chickpea grain bowl', vegan: true, portion: '¾ cup chickpeas, 1 cup cooked brown rice, 1 cup vegetables, lemon dressing', ingredients: 'Chickpeas, brown rice, cucumber, tomato, lemon', kcal: 520, protein: 19, carbs: 86, fat: 11 },
  { id: 'tofu-wrap', slot: 'Dinner', name: 'Tofu veggie wrap', vegan: true, portion: '150 g tofu, 2 whole wheat rotis, 1 cup vegetables, light sauce', ingredients: 'Tofu, whole wheat roti, vegetables, yogurt-free sauce', kcal: 490, protein: 27, carbs: 61, fat: 16 },
  { id: 'paneer-roti', slot: 'Dinner', name: 'Paneer and roti plate', vegan: false, portion: '100 g paneer, 2 whole wheat rotis, 1 cup vegetables', ingredients: 'Paneer, whole wheat roti, vegetables', kcal: 540, protein: 28, carbs: 58, fat: 22 },
  { id: 'fruit-chana', slot: 'Snack', name: 'Fruit with roasted chana', vegan: true, portion: '1 medium seasonal fruit, 30 g roasted chana', ingredients: 'Seasonal fruit, roasted chickpeas', kcal: 230, protein: 9, carbs: 42, fat: 4 },
  { id: 'yogurt-berries', slot: 'Snack', name: 'Yogurt, fruit and seeds', vegan: false, portion: '170 g plain yogurt, ½ cup fruit, 1 tsp pumpkin seeds', ingredients: 'Plain yogurt, seasonal fruit, pumpkin seeds', kcal: 250, protein: 15, carbs: 29, fat: 9 },
  { id: 'soy-yogurt-fruit', slot: 'Snack', name: 'Soy yogurt and fruit', vegan: true, portion: '170 g soy yogurt, ½ cup fruit, 1 tsp pumpkin seeds', ingredients: 'Soy yogurt, seasonal fruit, pumpkin seeds', kcal: 240, protein: 12, carbs: 31, fat: 8 },
]

export function makeMealPlan(profile: { age_years: number | null; height_cm: number | null; weight_kg: number | null; target_weight_kg?: number | null; protein_target_g?: number | null; formula_sex: 'female' | 'male' | null; activity_level: keyof typeof activityFactors; goal: string; diet_style: string; allergies: string | null; preferred_foods: string | null; training_days: number; training_place: string }) {
  let restingKcal: number | null = null
  let maintenanceKcal: number | null = null
  if (profile.age_years && profile.age_years >= 19 && profile.age_years <= 78 && profile.height_cm && profile.weight_kg && profile.formula_sex) {
    restingKcal = Math.round(10 * profile.weight_kg + 6.25 * profile.height_cm - 5 * profile.age_years + (profile.formula_sex === 'male' ? 5 : -161))
    maintenanceKcal = Math.round(restingKcal * activityFactors[profile.activity_level])
  }
  const targetKcal = maintenanceKcal === null ? null : profile.goal === 'support_weight_goal' ? Math.round(maintenanceKcal - Math.min(500, maintenanceKcal * 0.1)) : maintenanceKcal
  const slotTargets = targetKcal ? [targetKcal * 0.25, targetKcal * 0.35, targetKcal * 0.3, targetKcal * 0.1] : [400, 550, 500, 250]
  const slots = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
  const avoided = (profile.allergies ?? '').split(/[,;]/).map((item) => item.trim().toLowerCase()).filter(Boolean)
  const allergenTerms: Record<string, string[]> = { dairy: ['milk', 'yogurt', 'paneer', 'cheese'], milk: ['dairy', 'yogurt', 'paneer', 'cheese'], lactose: ['dairy', 'milk', 'yogurt', 'paneer'], soy: ['tofu', 'soy'], peanut: ['peanut'], peanuts: ['peanut'], gluten: ['wheat', 'roti'], wheat: ['wheat', 'roti'] }
  const preferred = (profile.preferred_foods ?? '').split(/[,;]/).map((item) => item.trim().toLowerCase()).filter((item) => item.length > 1)
  const meals = slots.map((slot, index) => {
    const options = mealCatalog.filter((meal) => meal.slot === slot)
      .filter((meal) => profile.diet_style !== 'vegan' || meal.vegan)
      .filter((meal) => !avoided.some((allergen) => [allergen, ...(allergenTerms[allergen] ?? [])].some((term) => meal.ingredients.toLowerCase().includes(term))))
      .sort((a, b) => preferred.filter((item) => b.ingredients.toLowerCase().includes(item)).length - preferred.filter((item) => a.ingredients.toLowerCase().includes(item)).length)
    const base = options[index % options.length]
    if (!base) return null
    const factor = Math.max(0.75, Math.min(1.35, slotTargets[index] / base.kcal))
    return { ...base, servingMultiplier: Number(factor.toFixed(2)), estimatedKcal: Math.round(base.kcal * factor), estimatedProteinG: Math.round(base.protein * factor), estimatedCarbsG: Math.round(base.carbs * factor), estimatedFatG: Math.round(base.fat * factor) }
  }).filter((meal) => meal !== null)
  const totalProteinG = Math.round(meals.reduce((sum, meal) => sum + meal.estimatedProteinG, 0))
  const proteinTargetG = profile.protein_target_g ?? (profile.weight_kg ? Math.round(profile.weight_kg * 0.8) : null)
  const proteinGapG = proteinTargetG === null ? null : Math.max(0, proteinTargetG - totalProteinG)
  const availableProteinAddOns = [
    { name: 'Soy chunks', serving: '25 g dry', proteinG: 13, kcal: 86, allergens: ['soy'], vegan: true },
    { name: 'Firm tofu', serving: '100 g', proteinG: 12, kcal: 145, allergens: ['soy'], vegan: true },
    { name: 'Roasted chana', serving: '30 g', proteinG: 6, kcal: 120, allergens: [], vegan: true },
    { name: 'Plain Greek yogurt', serving: '170 g', proteinG: 17, kcal: 100, allergens: ['dairy'], vegan: false },
    { name: 'Eggs', serving: '2 large', proteinG: 12, kcal: 140, allergens: ['egg'], vegan: false },
  ].filter((food) => (profile.diet_style !== 'vegan' || food.vegan) && !avoided.some((allergen) => [allergen, ...(allergenTerms[allergen] ?? [])].some((term) => food.allergens.includes(term))))
  const recommendedAddOn = proteinGapG && proteinGapG > 0
    ? availableProteinAddOns.map((food) => ({ ...food, servings: Math.ceil(proteinGapG / food.proteinG) })).sort((a, b) => a.servings * a.kcal - b.servings * b.kcal)[0] ?? null
    : null
  const homeMoves = ['Chair or bodyweight squat', 'Wall or incline push-up', 'Glute bridge', 'Bird-dog', 'Easy march in place']
  const gymMoves = ['Leg press or supported squat', 'Machine chest press', 'Seated cable row', 'Hip hinge with light weight', 'Easy bike warm-up']
  const outdoorsMoves = ['Comfortable brisk walk', 'Gentle hill walk or easy intervals', 'Step-ups on a low step', 'Standing calf raise', 'Mobility and stretching']
  const moveList = profile.training_place === 'gym' ? gymMoves : profile.training_place === 'outdoors' ? outdoorsMoves : homeMoves
  const movementDays = Array.from({ length: profile.training_days }, (_, index) => ({ day: `Day ${index + 1}`, focus: index % 2 === 0 ? 'Strength and mobility' : 'Easy cardio and recovery', activities: index % 2 === 0 ? moveList.slice(0, 4).map((name) => `${name}: 2 comfortable sets`) : [moveList[4] ?? 'Comfortable walk: 15–25 minutes', 'Gentle mobility: 5 minutes'] }))
  return {
    generatedAt: new Date().toISOString(),
    estimate: maintenanceKcal === null ? null : { restingKcal, maintenanceKcal, targetKcal, method: 'Mifflin–St Jeor resting energy estimate multiplied by a self-selected activity factor', activityFactor: activityFactors[profile.activity_level] },
    weightGoal: { currentKg: profile.weight_kg, targetKg: profile.target_weight_kg ?? null, remainingKg: profile.weight_kg !== null && profile.target_weight_kg !== null && profile.target_weight_kg !== undefined ? Number((profile.weight_kg - profile.target_weight_kg).toFixed(1)) : null },
    protein: { targetG: proteinTargetG, estimatedMenuG: totalProteinG, remainingG: proteinGapG, recommendedAddOn: recommendedAddOn ? { name: recommendedAddOn.name, serving: recommendedAddOn.serving, servings: recommendedAddOn.servings, proteinG: recommendedAddOn.servings * recommendedAddOn.proteinG, kcal: recommendedAddOn.servings * recommendedAddOn.kcal } : null, note: profile.protein_target_g ? 'User-selected daily protein goal. Confirm it is appropriate for you with a qualified professional.' : 'Default reference uses 0.8 g/kg of current body weight for adults; needs vary by health and activity.' },
    meals,
    movementDays,
    movementNote: 'Starter suggestions only. Choose a comfortable variation, rest as needed, and stop if you feel pain, dizziness, or unwell. Consider a qualified trainer for gym equipment and technique.',
    totalEstimatedKcal: meals.reduce((sum, meal) => sum + meal.estimatedKcal, 0) + (recommendedAddOn?.servings ?? 0) * (recommendedAddOn?.kcal ?? 0),
    sourceNote: 'Illustrative meal estimates from a small local recipe catalog. Ingredient brands, quantities, preparation, and portions change nutrition values. The Mifflin–St Jeor equation was derived for adults aged 19–78; outside that range or without required inputs, no personal energy estimate is shown. This is not medical nutrition advice.',
    safetyNote: 'Allergy filtering checks recipe ingredient text only and cannot guarantee allergy safety or prevent cross-contact. Confirm every ingredient and label yourself. Calorie values are estimates; do not use a low calorie target without guidance from a qualified clinician.',
  }
}
