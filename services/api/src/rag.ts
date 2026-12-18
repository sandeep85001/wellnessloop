import { makeMealPlan } from './mealPlanner.js'

export type KnowledgeChunk = {
  id: string
  topic: string
  tags: string[]
  content: string
}

export type CoachTelemetry = {
  recentWeights?: Array<{ date: string; weightKg: number }>
  recentCheckins?: Array<{ date: string; waterGlasses: number; movementDone: boolean; planFollowed: boolean }>
  todayFoodTotals?: { energyKcal: number; proteinG: number; carbohydrateG: number; fatG: number }
  todayFoodItems?: Array<{ name: string; amountG: number; energyTotal: number; proteinTotal: number }>
  hydrationGoalGlasses?: number
  recentMessages?: Array<{ role: 'user' | 'assistant'; content: string }>
}

export const WELLNESS_KNOWLEDGE_BASE: KnowledgeChunk[] = [
  {
    id: 'bmr-mifflin',
    topic: 'Energy Balance & Mifflin–St Jeor Math',
    tags: ['calories', 'bmr', 'tdee', 'maintenance', 'deficit', 'weight', 'loss', 'mifflin', 'kcal'],
    content:
      'WellnessLoop calculates adult resting energy (ages 19–78) using Mifflin–St Jeor: (10 × weight_kg) + (6.25 × height_cm) − (5 × age) + (+5 male / −161 female), multiplied by activity factor (1.2 sedentary, 1.375 light, 1.55 moderate, 1.725 high). For gentle weight goals, a moderate 10% buffer (capped at 500 kcal) supports sustainability without metabolic crash or extreme hunger.',
  },
  {
    id: 'protein-synergy',
    topic: 'Protein Pacing & Complete Plant/Dairy Combinations',
    tags: ['protein', 'muscle', 'strength', 'vegetarian', 'vegan', 'dal', 'paneer', 'tofu', 'eggs', 'yogurt', 'chana'],
    content:
      'Spreading protein evenly across 3–4 feedings (20–35 g per meal) supports satiety and muscle repair. Vegetarian and Indian staples reach strong amino-acid completeness when legumes combine with grains (dal + rice, idli + sambar) or pair with concentrated proteins such as paneer, firm tofu, Greek/plain curd, roasted chana, soy chunks, or eggs.',
  },
  {
    id: 'hydration-electrolytes',
    topic: 'Hydration Timing & Cognitive/Physical Output',
    tags: ['water', 'hydration', 'drink', 'thirst', 'glass', 'reminder', 'electrolytes', 'fatigue', 'headache'],
    content:
      'Even 1–2% mild dehydration raises perceived exertion and dampens focus. Practical cue anchoring—one glass (250 ml) on waking, one before main meals, and 300–500 ml within 30 minutes after training—helps reach 8–10 glasses smoothly without evening sleep disruption. Add natural potassium/sodium sources (fruit, buttermilk, lightly salted meals) after heavy sweat.',
  },
  {
    id: 'meal-timing-training',
    topic: 'Pre- & Post-Workout Fueling',
    tags: ['pre-workout', 'post-workout', 'workout', 'before', 'after', 'energy', 'carbs', 'recovery'],
    content:
      'Eat easily digested carbohydrates plus moderate protein 45–90 minutes before training (banana chia oats, poha with peas, or toast with yogurt) for steady output without GI heaviness. Follow training within 2 hours with balanced carbohydrates and 20–35 g protein (paneer roti, tofu wrap, or dal bowl) to replenish glycogen and support tissue recovery.',
  },
  {
    id: 'progressive-overload-4wk',
    topic: '30-Day Progressive Training Structure',
    tags: ['30-day', 'plan', 'workout', 'split', 'squat', 'pushup', 'pulldown', 'bench', 'gym', 'home', 'stamina'],
    content:
      'Sustainable 30-day conditioning alternates stimulus and recovery: Week 1 establishes clean tempo and neutral joint tracking; Week 2 adds controlled repetition volume; Week 3 applies gentle resistance or pace progression; Week 4 rotates into active deload/mobility so joints and central nervous system adapt cleanly without burnout.',
  },
  {
    id: 'biomechanics-safety',
    topic: 'Joint Alignment & Exercise Safety Boundaries',
    tags: ['form', 'pain', 'knee', 'back', 'shoulder', 'posture', '3d', 'biomechanics', 'squat', 'bench', 'injury'],
    content:
      'Safe strength mechanics prioritize stacked wrists during presses, knees tracking smoothly in line with toes during squats, braced neutral lumbar spine during hinges, and controlled 2-second lowering phases. Mild muscular effort is expected; sharp joint pain, dizziness, chest tightness, or numbness requires stopping immediately.',
  },
  {
    id: 'cravings-fiber',
    topic: 'Satiety, Cravings & Fiber Pairing',
    tags: ['hungry', 'craving', 'sweet', 'snack', 'binge', 'late', 'night', 'sugar', 'fiber'],
    content:
      'Evening or stress cravings often stem from under-eating protein/fiber earlier in the day or poor sleep. Pairing fruit or dark chocolate with Greek yogurt, roasted chana, or chia seeds blunts glucose spikes and keeps total energy steady without rigid restriction.',
  },
  {
    id: 'weight-fluctuations',
    topic: 'Interpreting Scale Trends & BMI Context',
    tags: ['bmi', 'weight', 'scale', 'fluctuation', 'trend', 'progress', 'plateaus'],
    content:
      'Day-to-day body weight shifts 0.5–1.5 kg naturally from glycogen storage, sodium, hydration, and digestion—never judge progress from a single morning weighing. Evaluate 7–14 day rolling averages. BMI provides a quick population screening ratio (kg / m²) but does not distinguish lean muscle mass from fat tissue.',
  },
  {
    id: 'food-allergies-labels',
    topic: 'Allergen Filtering & Label Verification',
    tags: ['allergy', 'allergies', 'dairy', 'lactose', 'soy', 'peanut', 'gluten', 'wheat', 'safe'],
    content:
      'Automated recipe filters check known ingredient terms only. Cross-contact during manufacturing, shared cookware, and hidden sauces require reading physical packaging allergen declarations every time for severe allergies.',
  },
  {
    id: 'sleep-recovery-consistency',
    topic: 'Sleep, Stress & Habit Loop Consistency',
    tags: ['sleep', 'tired', 'stressed', 'motivation', 'habit', 'streak', 'missed', 'consistency'],
    content:
      'Seven to eight hours of consistent sleep regulates leptin and ghrelin hunger hormones and supports training recovery. When energy dips, a minimum viable win—one glass of water, a 10-minute walk, and one protein-rich meal—preserves routine momentum far better than all-or-nothing perfectionism.',
  },
  {
    id: 'food-swaps-budget',
    topic: 'Practical Macro Swaps & Recipe Discovery',
    tags: ['swap', 'replace', 'substitute', 'recipe', 'menu', 'usda', 'food', 'log', 'indian'],
    content:
      'Any meal slot can swap iso-caloric alternatives while keeping macro rhythm: oats <-> poha <-> idli at breakfast; dal-rice <-> chickpea grain bowl <-> rajma brown rice at lunch; tofu wrap <-> paneer roti <-> grilled legumes at dinner. Log exact gram weights in Instant Food Log for real-time macro totals.',
  },
  {
    id: 'red-flag-medical',
    topic: 'Clinical Triage & Medical Scope Limits',
    tags: ['chest', 'faint', 'breathe', 'pregnant', 'diabetes', 'kidney', 'medication', 'doctor', 'medical'],
    content:
      'WellnessLoop provides general educational wellness suggestions and is not a substitute for clinical diagnosis. Any urgent cardiopulmonary symptoms require immediate emergency medical care, and chronic endocrine, renal, pregnancy, or eating-disorder needs should be supervised by a physician or registered dietitian.',
  },
]

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2)
}

export function retrieveKnowledge(query: string, topK = 3): KnowledgeChunk[] {
  const qTokens = new Set(tokenize(query))
  if (qTokens.size === 0) return WELLNESS_KNOWLEDGE_BASE.slice(0, topK)

  const scored = WELLNESS_KNOWLEDGE_BASE.map((chunk) => {
    let score = 0
    const bodyTokens = new Set(tokenize(chunk.topic + ' ' + chunk.content))
    for (const qt of qTokens) {
      if (chunk.tags.some((tag) => tag === qt || tag.includes(qt) || qt.includes(tag))) score += 4
      if (chunk.topic.toLowerCase().includes(qt)) score += 2.5
      if (bodyTokens.has(qt)) score += 1
    }
    return { chunk, score }
  })

  scored.sort((a, b) => b.score - a.score)
  const matches = scored.filter((item) => item.score > 0).slice(0, topK).map((item) => item.chunk)
  return matches.length > 0 ? matches : [WELLNESS_KNOWLEDGE_BASE[0], WELLNESS_KNOWLEDGE_BASE[2], WELLNESS_KNOWLEDGE_BASE[4]].slice(0, topK)
}

export function buildTelemetrySnapshot(
  profile: Parameters<typeof makeMealPlan>[0] & {
    display_name?: string | null
    fitness_level?: string | null
    sleep_hours?: string | null
    stress_level?: number | null
    waist_cm?: number | null
    meals_per_day?: number | null
    cuisine_preference?: string | null
    health_notes?: string | null
  },
  telemetry?: CoachTelemetry,
): string {
  const plan = makeMealPlan(profile)
  const wthr = profile.waist_cm && profile.height_cm ? (profile.waist_cm / profile.height_cm).toFixed(2) : null
  const lines: string[] = [
    `User: ${profile.display_name || 'Member'} | Goal: ${profile.goal} | Diet: ${profile.diet_style} (${profile.cuisine_preference || 'balanced'}, ${profile.meals_per_day ?? 4} meals/day)`,
    `Body Metrics: age=${profile.age_years ?? 'n/a'}, height_cm=${profile.height_cm ?? 'n/a'}, weight_kg=${profile.weight_kg ?? 'n/a'}, target_weight_kg=${profile.target_weight_kg ?? 'n/a'}, waist_cm=${profile.waist_cm ?? 'n/a'}${wthr ? ` (Waist-to-Height Ratio=${wthr})` : ''}`,
    `Lifestyle & Health: fitness_level=${profile.fitness_level ?? 'beginner'}, sleep=${profile.sleep_hours ?? '7_to_8'}, stress=${profile.stress_level ?? 5}/10, health_notes=${profile.health_notes || 'none'}`,
    `Allergies: ${profile.allergies || 'none listed'} | Preferred foods: ${profile.preferred_foods || 'open'}`,
    `Training: ${profile.training_days} days/wk at ${profile.training_place}`,
  ]

  if (plan.estimate) {
    lines.push(
      `Calculated Energy: Resting BMR=${plan.estimate.restingKcal} kcal, Maintenance=${plan.estimate.maintenanceKcal} kcal, Recommended Target=${plan.estimate.targetKcal} kcal`,
    )
  }
  lines.push(
    `Protein Target: ${plan.protein.targetG ?? 'auto'} g/day | Sample Menu Protein: ${plan.protein.estimatedMenuG} g`,
  )
  lines.push(`Starter Menu: ${plan.meals.map((m) => `${m.slot}: ${m.name} (${m.estimatedKcal} kcal, ${m.estimatedProteinG}g P)`).join(' ; ')}`)

  if (telemetry?.todayFoodTotals && telemetry.todayFoodTotals.energyKcal > 0) {
    const t = telemetry.todayFoodTotals
    lines.push(
      `Logged Food Today: ${Math.round(t.energyKcal)} kcal | P ${Math.round(t.proteinG)}g | C ${Math.round(t.carbohydrateG)}g | F ${Math.round(t.fatG)}g`,
    )
  }
  if (telemetry?.todayFoodItems && telemetry.todayFoodItems.length > 0) {
    lines.push(
      `Food Items Logged Today: ${telemetry.todayFoodItems
        .slice(0, 6)
        .map((f) => `${f.name} (${f.amountG}g, ${Math.round(f.energyTotal)} kcal)`)
        .join(', ')}`,
    )
  }
  if (telemetry?.recentCheckins && telemetry.recentCheckins.length > 0) {
    const latest = telemetry.recentCheckins[0]
    const avgWater = (
      telemetry.recentCheckins.slice(0, 7).reduce((s, c) => s + c.waterGlasses, 0) /
      Math.min(7, telemetry.recentCheckins.length)
    ).toFixed(1)
    lines.push(
      `Hydration & Check-ins: Latest (${latest.date}) = ${latest.waterGlasses}/${telemetry.hydrationGoalGlasses ?? 8} glasses, movement=${latest.movementDone}, plan_followed=${latest.planFollowed}; 7-day water avg = ${avgWater} glasses/day`,
    )
  }
  if (telemetry?.recentWeights && telemetry.recentWeights.length > 0) {
    const latest = telemetry.recentWeights[telemetry.recentWeights.length - 1]
    const first = telemetry.recentWeights[0]
    lines.push(`Weight Trend: Earliest ${first.date} (${first.weightKg} kg) -> Latest ${latest.date} (${latest.weightKg} kg)`)
  }
  return lines.join('\n')
}
