import PDFDocument from 'pdfkit'
import { makeMealPlan } from './mealPlanner.js'
import { buildWeekly5DaySplit } from './workouts.js'

type PlanProfile = Parameters<typeof makeMealPlan>[0] & {
  display_name?: string | null
  water_goal_glasses?: number
  fitness_level?: string | null
  session_duration_minutes?: number | null
}

type MealOption = {
  id: string
  slot: 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack'
  name: string
  vegan: boolean
  portion: string
  ingredients: string
  kcal: number
  protein: number
  carbs: number
  fat: number
}

const expandedCatalog: MealOption[] = [
  { id: 'oats-banana', slot: 'Breakfast', name: 'Banana chia oats', vegan: true, portion: '40 g oats, 1 banana, 200 ml soy milk, 10 g chia', ingredients: 'Oats, soy milk, banana, chia seeds', kcal: 370, protein: 14, carbs: 59, fat: 10 },
  { id: 'idli-sambar', slot: 'Breakfast', name: 'Idli with lentil sambar', vegan: true, portion: '3 steamed idlis, 1 cup vegetable sambar', ingredients: 'Rice lentils idli, toor dal sambar, mixed vegetables', kcal: 390, protein: 15, carbs: 72, fat: 6 },
  { id: 'poha-peas', slot: 'Breakfast', name: 'Peas & peanut poha bowl', vegan: true, portion: '60 g dry poha, 50 g green peas, 10 g peanuts', ingredients: 'Flattened rice, green peas, peanuts, curry leaves, vegetables', kcal: 360, protein: 11, carbs: 57, fat: 11 },
  { id: 'besan-chilla', slot: 'Breakfast', name: 'Spiced moong & besan chilla', vegan: true, portion: '2 savory chickpea-lentil pancakes + mint chutney', ingredients: 'Chickpea flour, moong dal, spinach, tomato, coriander', kcal: 380, protein: 18, carbs: 49, fat: 10 },
  { id: 'egg-toast-avocado', slot: 'Breakfast', name: 'Whole-grain toast, 2 eggs & greens', vegan: false, portion: '2 boiled/poached eggs, 2 whole-wheat toast, cucumber', ingredients: 'Eggs, whole wheat bread, greens, olive oil', kcal: 410, protein: 20, carbs: 38, fat: 18 },

  { id: 'dal-rice', slot: 'Lunch', name: 'Tadka dal, steamed rice & sabzi', vegan: true, portion: '1 cup lentils, 1 cup cooked rice, 1 cup sautéed veg', ingredients: 'Yellow lentils, rice, seasonal vegetables, 1 tsp oil', kcal: 560, protein: 22, carbs: 92, fat: 12 },
  { id: 'chickpea-bowl', slot: 'Lunch', name: 'Mediterranean chickpea grain bowl', vegan: true, portion: '3/4 cup chickpeas, 1 cup brown rice, lemon herbs', ingredients: 'Chickpeas, brown rice, cucumber, tomato, lemon', kcal: 520, protein: 19, carbs: 86, fat: 11 },
  { id: 'rajma-brown-rice', slot: 'Lunch', name: 'Rajma kidney bean rice platter', vegan: true, portion: '1 cup red kidney bean curry, 1 cup brown rice, salad', ingredients: 'Kidney beans, tomato, brown rice, onion, cucumber', kcal: 550, protein: 21, carbs: 94, fat: 9 },
  { id: 'curd-rice-lentil', slot: 'Lunch', name: 'Millet khichdi & plain curd bowl', vegan: false, portion: '1.5 cups dal-millet khichdi, 150 g plain yogurt', ingredients: 'Millet, moong lentils, plain yogurt, carrot, cumin', kcal: 540, protein: 24, carbs: 79, fat: 13 },

  { id: 'tofu-wrap', slot: 'Dinner', name: 'Spiced tofu whole-wheat wrap', vegan: true, portion: '150 g firm tofu, 2 whole-wheat rotis, crisp veg', ingredients: 'Tofu, whole wheat roti, bell pepper, cabbage', kcal: 490, protein: 27, carbs: 61, fat: 16 },
  { id: 'paneer-roti', slot: 'Dinner', name: 'Grilled paneer, 2 rotis & veg medley', vegan: false, portion: '100 g paneer, 2 whole-wheat rotis, roasted vegetables', ingredients: 'Paneer, whole wheat roti, broccoli, carrot, peppers', kcal: 540, protein: 28, carbs: 58, fat: 22 },
  { id: 'soy-pulao-salad', slot: 'Dinner', name: 'High-protein soy chunk veggie bowl', vegan: true, portion: '40 g cooked soy chunks, quinoa/rice, greens', ingredients: 'Soy chunks, rice, peas, spinach, garlic', kcal: 485, protein: 30, carbs: 63, fat: 10 },
  { id: 'palak-tofu-roti', slot: 'Dinner', name: 'Palak tofu & jowar/wheat rotis', vegan: true, portion: '140 g firm tofu in spinach puree, 2 rotis', ingredients: 'Spinach, tofu, whole wheat roti, ginger', kcal: 475, protein: 26, carbs: 57, fat: 14 },

  { id: 'fruit-chana', slot: 'Snack', name: 'Seasonal fruit & roasted chana', vegan: true, portion: '1 medium fruit + 30 g dry-roasted chickpeas', ingredients: 'Seasonal fruit, roasted chickpeas', kcal: 230, protein: 9, carbs: 42, fat: 4 },
  { id: 'yogurt-berries', slot: 'Snack', name: 'Yogurt, fruit & pumpkin seeds', vegan: false, portion: '170 g plain yogurt, 1/2 cup fruit, 1 tsp seeds', ingredients: 'Plain yogurt, seasonal fruit, pumpkin seeds', kcal: 250, protein: 15, carbs: 29, fat: 9 },
  { id: 'soy-yogurt-fruit', slot: 'Snack', name: 'Soy yogurt, berries & chia', vegan: true, portion: '170 g unsweetened soy yogurt, fruit, pumpkin seeds', ingredients: 'Soy yogurt, seasonal fruit, pumpkin seeds', kcal: 240, protein: 12, carbs: 31, fat: 8 },
  { id: 'sprouts-chaat', slot: 'Snack', name: 'Moong sprouts & lemon cucumber bowl', vegan: true, portion: '1 cup steamed moong sprouts, tomato, lemon', ingredients: 'Green moong sprouts, cucumber, tomato, lemon', kcal: 220, protein: 14, carbs: 36, fat: 2 },
]

const allergenTerms: Record<string, string[]> = {
  dairy: ['milk', 'yogurt', 'paneer', 'cheese', 'curd'],
  milk: ['dairy', 'yogurt', 'paneer', 'cheese', 'curd'],
  lactose: ['dairy', 'milk', 'yogurt', 'paneer', 'curd'],
  soy: ['tofu', 'soy'],
  peanut: ['peanut'],
  peanuts: ['peanut'],
  gluten: ['wheat', 'roti', 'bread'],
  wheat: ['wheat', 'roti', 'bread'],
  egg: ['egg', 'eggs'],
  eggs: ['egg', 'eggs'],
}

const weekThemes = [
  { week: 1, title: 'Week 1: Foundation & Form Mechanics', cue: 'Learn clean tempo, neutral joints, and steady meal rhythm.' },
  { week: 2, title: 'Week 2: Volume & Aerobic Base', cue: 'Add 1 extra set or 5 minutes of brisk Zone-2 movement.' },
  { week: 3, title: 'Week 3: Progressive Strength & Protein Focus', cue: 'Prioritize full range of motion and consistent protein spacing.' },
  { week: 4, title: 'Week 4: Consolidation & Active Recovery', cue: 'Dial volume slightly back to lock in habits for Month 2.' },
]

export type DayPlan30 = {
  dayNumber: number
  weekNumber: number
  breakfast: { name: string; portion: string; kcal: number; proteinG: number }
  lunch: { name: string; portion: string; kcal: number; proteinG: number }
  dinner: { name: string; portion: string; kcal: number; proteinG: number }
  snack: { name: string; portion: string; kcal: number; proteinG: number }
  totalKcal: number
  totalProteinG: number
  workoutFocus: string
  workoutDetail: string
  waterTargetGlasses: number
}

export type Plan30Response = {
  generatedAt: string
  summary: ReturnType<typeof makeMealPlan>
  waterGoalGlasses: number
  weeks: Array<{
    weekNumber: number
    title: string
    cue: string
    days: DayPlan30[]
  }>
  days: DayPlan30[]
  groceryList: Array<{ category: string; items: string[] }>
}

export function make30DayPlan(profile: PlanProfile): Plan30Response {
  const baseSummary = makeMealPlan(profile)
  const targetKcal = baseSummary.estimate?.targetKcal ?? 1900
  const waterGoalGlasses = profile.water_goal_glasses ?? 8
  const avoided = (profile.allergies ?? '')
    .split(/[,;]/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean)
  const preferred = (profile.preferred_foods ?? '')
    .split(/[,;]/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 1)

  const filterSlot = (slot: MealOption['slot']) => {
    const matches = expandedCatalog
      .filter((m) => m.slot === slot)
      .filter((m) => profile.diet_style !== 'vegan' || m.vegan)
      .filter(
        (m) =>
          !avoided.some((allergen) =>
            [allergen, ...(allergenTerms[allergen] ?? [])].some((term) => m.ingredients.toLowerCase().includes(term)),
          ),
      )
      .sort(
        (a, b) =>
          preferred.filter((item) => b.ingredients.toLowerCase().includes(item)).length -
          preferred.filter((item) => a.ingredients.toLowerCase().includes(item)).length,
      )
    return matches.length > 0 ? matches : expandedCatalog.filter((m) => m.slot === slot).slice(0, 1)
  }

  const slotTargets = [targetKcal * 0.25, targetKcal * 0.35, targetKcal * 0.29, targetKcal * 0.11]
  const pools = {
    Breakfast: filterSlot('Breakfast'),
    Lunch: filterSlot('Lunch'),
    Dinner: filterSlot('Dinner'),
    Snack: filterSlot('Snack'),
  }

  const splitWeek = buildWeekly5DaySplit({
    fitnessLevel: profile.fitness_level,
    trainingPlace: profile.training_place,
    sessionDurationMinutes: profile.session_duration_minutes,
  })

  const scaleMeal = (meal: MealOption, idx: number) => {
    const factor = Math.max(0.75, Math.min(1.4, slotTargets[idx] / meal.kcal))
    return {
      name: meal.name,
      portion: factor !== 1 ? `${meal.portion} (~${factor.toFixed(1)}×)` : meal.portion,
      kcal: Math.round(meal.kcal * factor),
      proteinG: Math.round(meal.protein * factor),
    }
  }

  const days: DayPlan30[] = Array.from({ length: 30 }, (_, index) => {
    const dayNumber = index + 1
    const weekNumber = Math.min(4, Math.floor(index / 7) + 1)
    const dayInWeek = index % 7 // 0..6 (Mon..Sun)

    // Offset pool cycling so daily combinations keep fresh variety across all 30 days
    const breakfast = scaleMeal(pools.Breakfast[index % pools.Breakfast.length], 0)
    const lunch = scaleMeal(pools.Lunch[(index + 1) % pools.Lunch.length], 1)
    const dinner = scaleMeal(pools.Dinner[(index + 2) % pools.Dinner.length], 2)
    const snack = scaleMeal(pools.Snack[(index + 1) % pools.Snack.length], 3)

    const splitDay = splitWeek[dayInWeek]
    const weekNote = weekNumber === 1 ? 'Base Tempo' : weekNumber === 2 ? '+1 Set' : weekNumber === 3 ? 'Progressive Peak' : 'Consolidation'
    const workoutFocus = splitDay.isRestDay ? splitDay.focus : `${splitDay.shortDay}: ${splitDay.focus} (${weekNote})`
    const workoutDetail = splitDay.exercises.slice(0, 3).map((e) => `${e.name} ${e.sets}×${e.reps}`).join(' · ')

    return {
      dayNumber,
      weekNumber,
      breakfast,
      lunch,
      dinner,
      snack,
      totalKcal: breakfast.kcal + lunch.kcal + dinner.kcal + snack.kcal,
      totalProteinG: breakfast.proteinG + lunch.proteinG + dinner.proteinG + snack.proteinG,
      workoutFocus,
      workoutDetail,
      waterTargetGlasses: waterGoalGlasses,
    }
  })

  const weeks = weekThemes.map((meta) => ({
    weekNumber: meta.week,
    title: meta.title,
    cue: meta.cue,
    days: days.filter((d) => d.weekNumber === meta.week),
  }))

  const hasTerm = (term: string) => avoided.some((a) => term.includes(a) || (allergenTerms[a] ?? []).some((t) => term.includes(t)))

  const proteinItems = [
    ...(profile.diet_style !== 'vegan' && !hasTerm('dairy') ? ['Plain Greek yogurt / Curd (1 kg)', 'Fresh Paneer (500 g)'] : []),
    ...(profile.diet_style !== 'vegan' && !hasTerm('egg') ? ['Pasture/Farm Eggs (12 pack)'] : []),
    ...(!hasTerm('soy') ? ['Firm Tofu (600 g)', 'Soy Chunks & Unsweetened Soy Milk'] : []),
    'Toor Dal, Moong Dal & Chickpeas / Rajma (2 kg mixed)',
    'Roasted Chana & Sprouts Pack (400 g)',
  ]

  const groceryList = [
    { category: 'Grains & Complex Carbs', items: ['Rolled Oats (1 kg)', 'Whole-Wheat Roti Flour / Brown Rice (2 kg)', 'Flattened Rice / Poha & Idli Batter'] },
    { category: 'Proteins & Legumes', items: proteinItems },
    { category: 'Produce & Fiber', items: ['Spinach, Bell Peppers, Broccoli & Carrots', 'Tomatoes, Cucumber, Green Peas & Mint', 'Bananas & Seasonal Berries / Apples'] },
    { category: 'Healthy Fats & Seeds', items: ['Chia & Pumpkin Seeds (250 g)', 'Cold-pressed Olive / Mustard Oil', ...(!hasTerm('peanut') ? ['Unsalted Peanuts / Almonds (250 g)'] : [])] },
  ]

  return {
    generatedAt: new Date().toISOString(),
    summary: baseSummary,
    waterGoalGlasses,
    weeks,
    days,
    groceryList,
  }
}

export function render30DayBookletPdf(
  plan30: Plan30Response,
  profile: PlanProfile & { goal?: string; weight_kg?: number | null; height_cm?: number | null; target_weight_kg?: number | null; training_days?: number; training_place?: string },
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'LETTER', margin: 40, bufferPages: true })
    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    const FOREST = '#1B4332'
    const SAGE = '#2D6A4F'
    const IVORY = '#F4F6F2'
    const SLATE = '#1E293B'
    const MUTED = '#475569'
    const BORDER = '#CBD5E1'

    const name = profile.display_name || 'WellnessLoop Member'
    const heightM = profile.height_cm ? profile.height_cm / 100 : 0
    const bmi = profile.weight_kg && heightM ? (profile.weight_kg / (heightM * heightM)).toFixed(1) : 'N/A'

    const drawHeaderBar = (title: string, subtitle: string) => {
      doc.rect(40, 34, 532, 46).fill(FOREST)
      doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(14).text(title, 54, 43)
      doc.fillColor('#D8F3DC').font('Helvetica').fontSize(9).text(subtitle, 54, 62)
      doc.y = 92
    }

    // PAGE 1: Cover & Personal Assessment
    doc.rect(0, 0, 612, 130).fill(FOREST)
    doc.fillColor('#A7F3D0').font('Helvetica-Bold').fontSize(9.5).text('WELLNESSLOOP PERSONALIZED EDITION', 44, 34)
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(22).text('30-Day Meal & Fitness Booklet', 44, 52)
    doc.fillColor('#E2E8F0').font('Helvetica').fontSize(10.5).text(`Prepared for ${name}  ·  Generated ${new Date().toISOString().slice(0, 10)}`, 44, 84)

    doc.y = 152
    doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(13).text('1. Metabolic & Goal Baseline', 44, doc.y)
    doc.moveDown(0.4)

    const est = plan30.summary.estimate
    const stats: Array<[string, string]> = [
      ['Primary Goal', String(profile.goal ?? 'build_habits').replace(/_/g, ' ')],
      ['Diet Preference & Avoidances', `${profile.diet_style} | Avoid: ${profile.allergies || 'None'}`],
      ['Current Weight / Target', `${profile.weight_kg ?? '—'} kg  ->  ${profile.target_weight_kg ?? '—'} kg   (BMI: ${bmi})`],
      ['Mifflin–St Jeor BMR / Maintenance', est ? `${est.restingKcal} kcal resting  ·  ${est.maintenanceKcal} kcal maintenance` : 'Complete age/height/weight in profile'],
      ['Daily Target Calories & Protein', `${est?.targetKcal ?? '~1900'} kcal/day  ·  ${plan30.summary.protein.targetG ?? 65} g protein/day`],
      ['Training Split & Hydration Goal', `${profile.training_days ?? 3} days/wk (${profile.training_place ?? 'home'})  ·  ${plan30.waterGoalGlasses} glasses (${plan30.waterGoalGlasses * 250} ml/day)`],
    ]

    let boxY = doc.y
    doc.rect(44, boxY, 524, stats.length * 24 + 14).fillAndStroke(IVORY, BORDER)
    stats.forEach(([k, v], idx) => {
      const ry = boxY + 10 + idx * 24
      doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(9.2).text(k, 56, ry, { width: 195 })
      doc.fillColor(SLATE).font('Helvetica').fontSize(9.2).text(v, 258, ry, { width: 295 })
    })

    doc.y = boxY + stats.length * 24 + 30
    doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(13).text('2. Four-Week Progressive Blueprint', 44, doc.y)
    doc.moveDown(0.5)
    plan30.weeks.forEach((wk) => {
      const y0 = doc.y
      doc.rect(44, y0, 524, 42).fillAndStroke('#FFFFFF', BORDER)
      doc.rect(44, y0, 5, 42).fill(SAGE)
      doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(10).text(wk.title, 58, y0 + 8)
      doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(wk.cue, 58, y0 + 23, { width: 495 })
      doc.y = y0 + 50
    })

    if (plan30.summary.protein.recommendedAddOn) {
      const add = plan30.summary.protein.recommendedAddOn
      doc.moveDown(0.4)
      doc.rect(44, doc.y, 524, 38).fillAndStroke('#ECFDF5', SAGE)
      doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(9.5).text(
        `Recommended Protein Boost: Add ${add.servings} × ${add.serving} ${add.name} (+${add.proteinG} g protein, +${add.kcal} kcal)`,
        56,
        doc.y + 13,
      )
      doc.y += 48
    }

    doc.fillColor(MUTED).font('Helvetica-Oblique').fontSize(8).text(
      `Disclaimer: ${plan30.summary.safetyNote} Calorie & macro estimates are educational planning guides and not medical nutrition therapy.`,
      44,
      690,
      { width: 524 },
    )

    // PAGE 2 & PAGE 3: Days 1-15 and Days 16-30 Matrix
    const renderDaySlice = (slice: DayPlan30[], pageTitle: string) => {
      doc.addPage()
      drawHeaderBar(pageTitle, 'Balanced daily meals scaled to your energy & allergy profile + matched workout focus')
      const cols = [36, 114, 118, 114, 72, 78] // total = 532
      let y = doc.y

      const headers = ['Day', 'Breakfast', 'Lunch', 'Dinner & Snack', 'Macros', 'Workout / H2O']
      doc.rect(40, y, 532, 20).fill(SAGE)
      let x = 40
      headers.forEach((h, i) => {
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8).text(h, x + 4, y + 6, { width: cols[i] - 6 })
        x += cols[i]
      })
      y += 20

      slice.forEach((d, idx) => {
        const rowH = 38
        doc.rect(40, y, 532, rowH).fillAndStroke(idx % 2 === 0 ? '#FFFFFF' : IVORY, BORDER)
        let cx = 40
        doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(8.2).text(`D${d.dayNumber}\nW${d.weekNumber}`, cx + 4, y + 6, { width: cols[0] - 6 })
        cx += cols[0]
        doc.fillColor(SLATE).font('Helvetica').fontSize(7.4).text(d.breakfast.name, cx + 4, y + 6, { width: cols[1] - 8 })
        cx += cols[1]
        doc.text(d.lunch.name, cx + 4, y + 6, { width: cols[2] - 8 })
        cx += cols[2]
        doc.text(`${d.dinner.name} + ${d.snack.name}`, cx + 4, y + 5, { width: cols[3] - 8 })
        cx += cols[3]
        doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(7.5).text(`${d.totalKcal} kcal\n${d.totalProteinG} g P`, cx + 4, y + 7, { width: cols[4] - 6 })
        cx += cols[4]
        doc.fillColor(MUTED).font('Helvetica').fontSize(7.2).text(`${d.workoutFocus.split('(')[0].trim()} · ${d.waterTargetGlasses}gl`, cx + 4, y + 6, { width: cols[5] - 8 })
        y += rowH
      })
    }

    renderDaySlice(plan30.days.slice(0, 15), '30-Day Meal & Movement Schedule (Days 1–15)')
    renderDaySlice(plan30.days.slice(15, 30), '30-Day Meal & Movement Schedule (Days 16–30)')

    // PAGE 4: Grocery Checklist & 30-Day Hydration/Habit Checkgrid
    doc.addPage()
    drawHeaderBar('Weekly Grocery Checklist & 30-Day Habit Tracker', 'Shop once per week & tick off daily water + movement wins')

    let gy = doc.y
    doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(12).text('Smart Grocery Checklist (Allergy-Filtered)', 40, gy)
    gy += 20
    plan30.groceryList.forEach((grp) => {
      doc.fillColor(SAGE).font('Helvetica-Bold').fontSize(9.5).text(grp.category, 44, gy)
      gy += 14
      grp.items.forEach((it) => {
        doc.fillColor(SLATE).font('Helvetica').fontSize(8.8).text(`[   ]  ${it}`, 54, gy)
        gy += 13
      })
      gy += 6
    })

    gy += 10
    doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(12).text('30-Day Printable Check-In Grid (Water, Movement & Plan)', 40, gy)
    gy += 18
    for (let d = 0; d < 30; d++) {
      const col = d % 5
      const row = Math.floor(d / 5)
      const cx = 40 + col * 107
      const cy = gy + row * 38
      doc.rect(cx, cy, 102, 33).fillAndStroke(IVORY, BORDER)
      doc.fillColor(FOREST).font('Helvetica-Bold').fontSize(8).text(`Day ${d + 1}`, cx + 6, cy + 5)
      doc.fillColor(MUTED).font('Helvetica').fontSize(7.2).text('[ ] H2O   [ ] Move\n[ ] Plan   Wt: ___', cx + 6, cy + 15)
    }

    const pages = doc.bufferedPageRange()
    for (let i = 0; i < pages.count; i++) {
      doc.switchToPage(i)
      doc.fillColor(MUTED).font('Helvetica').fontSize(8).text(
        `WellnessLoop 30-Day Personalized Booklet  ·  Page ${i + 1} of ${pages.count}`,
        40,
        754,
        { align: 'center', width: 532 },
      )
    }

    doc.end()
  })
}
