import { GoogleGenAI } from '@google/genai'
import { makeMealPlan } from './mealPlanner.js'
import { buildTelemetrySnapshot, retrieveKnowledge, type CoachTelemetry } from './rag.js'
import { buildWeekly5DaySplit } from './workouts.js'

type CoachProfile = Parameters<typeof makeMealPlan>[0] & { display_name?: string | null; fitness_level?: string | null; session_duration_minutes?: number | null }
export type CoachAction = { label: string; tab: 'meal-plan' | 'food-log' | 'move-habits' | 'progress' }
export type CoachReply = {
  message: string
  actions: CoachAction[]
  mode?: 'gemini-rag' | 'rag-fallback'
  sources?: string[]
  model?: string
}

const action = (label: string, tab: CoachAction['tab']): CoachAction => ({ label, tab })

const goalVibe: Record<string, string> = {
  build_strength: 'building strength & solid reps',
  support_weight_goal: 'steady, sustainable energy pacing',
  improve_stamina: 'boosting endurance & daily stamina',
  balanced_meals: 'balanced plates & macro awareness',
  build_habits: 'consistent daily wellness habits',
}

function isRedFlagSymptom(normalized: string): boolean {
  return /\b(chest pain|chest pressure|faint|passed out|can't breathe|cannot breathe|severe shortness of breath)\b/.test(normalized)
}

function isClinicalReferral(normalized: string): boolean {
  return /\b(pregnan\w*|kidney disease|eating disorder|diabetes|medication|medical condition|doctor|diagnos\w*|injur\w*)\b/.test(normalized)
}

function deriveContextualActions(normalized: string, fallbackActions: CoachAction[]): CoachAction[] {
  if (fallbackActions.length > 0) return fallbackActions
  const out: CoachAction[] = []
  if (/\b(meal|diet|30|booklet|protein|calorie|kcal|eat|recipe|swap|breakfast|lunch|dinner)\b/.test(normalized)) {
    out.push(action('Open 30-day meal plan', 'meal-plan'))
  }
  if (/\b(food|log|gram|macro|ate|snack)\b/.test(normalized)) {
    out.push(action('Open food log', 'food-log'))
  }
  if (/\b(water|hydrat|workout|exercise|3d|studio|squat|push|habit|reminder)\b/.test(normalized)) {
    out.push(action('Move & hydration tracker', 'move-habits'))
  }
  if (/\b(bmi|weight|progress|trend|goal|bmr)\b/.test(normalized)) {
    out.push(action('Progress & BMI', 'progress'))
  }
  return out.length > 0
    ? out.slice(0, 3)
    : [action('30-day meal & diet plan', 'meal-plan'), action('Move & water tracker', 'move-habits')]
}

export function answerCoach(rawMessage: string, profile: CoachProfile): CoachReply {
  const message = rawMessage.trim().slice(0, 1000)
  const normalized = message.toLowerCase()
  const plan = makeMealPlan(profile)
  const firstName = profile.display_name?.trim().split(/\s+/)[0]
  const nameTag = firstName ? `${firstName}` : 'friend'
  const hello = firstName ? `${firstName}, ` : ''
  const vibe = goalVibe[profile.goal] ?? 'your daily wellness rhythm'
  const fav = profile.preferred_foods?.split(',')[0]?.trim()

  // 1. Urgent red-flag safety check
  if (isRedFlagSymptom(normalized)) {
    return {
      message:
        'Please stop exercising right away and seek urgent medical help. If you may be in immediate danger, contact your local emergency service. I can help with everyday wellness ideas, not urgent symptoms.',
      actions: [],
    }
  }

  // 2. Medical condition referral
  if (isClinicalReferral(normalized)) {
    return {
      message:
        `I love helping with everyday habits, ${nameTag}, but this needs guidance tailored to your health. Please check with your clinician or a registered dietitian before adjusting calories, protein, or workouts. You can still pull up your saved plan anytime to review it together.`,
      actions: [action('Open my meal plan', 'meal-plan')],
    }
  }

  // 3. Friendly greeting
  if (/^(hi|hello|hey|yo|sup|what's up|how are you|good morning|good evening)[!?. ]*$/i.test(normalized) || /\b(hi|hello|hey|what's up|how are you)\b/.test(normalized)) {
    const favLine = fav ? ` I’ve also kept your preferred foods (${fav}) prioritized.` : ''
    return {
      message: `Hello ${nameTag}! Good to see you here.\n\nYour plan is currently tuned for ${vibe}.${favLine} Ask me about your 30-day diet & workout booklet, hitting your protein target, water reminders, food swaps, or exercise mechanics.`,
      actions: [action('Today’s menu & 30-day plan', 'meal-plan'), action('3D biomechanics & water', 'move-habits'), action('Quick food log', 'food-log')],
    }
  }

  // 4. Allergies & safety
  if (/\b(allerg\w*|avoid\w*|intoleran\w*|safe to eat|food label)\b/.test(normalized)) {
    const avoided = profile.allergies?.trim()
    return {
      message: `${hello}good call checking! Your avoid list is currently ${avoided ? `“${avoided}”` : 'empty'}.\n\nWhile our menu filters matching ingredient words, it cannot guarantee allergen safety or prevent cross-contact—always double-check food labels and packaging yourself.`,
      actions: [action('Review meal ideas', 'meal-plan')],
    }
  }

  // 5. Hungry / cravings / cheat meal
  if (/\b(hungry|crav\w*|sweet\w*|snack|cheat meal|binge|late night)\b/.test(normalized)) {
    const snack = plan.meals.find((m) => m.slot.toLowerCase().includes('snack'))
    const bite = snack ? `${snack.name} (${snack.portion}, ~${snack.estimatedProteinG} g protein)` : 'fresh fruit with yogurt or roasted chana'
    return {
      message: `Craving something satisfying, ${nameTag}? Totally normal.\n\n• Pair fiber + protein so hunger stays calm longer: ${bite}\n• For something sweet, berries with plain yogurt or a square of dark chocolate fits smoothly without derailing your weekly trend.`,
      actions: [action('Log a quick bite', 'food-log'), action('See snack ideas', 'meal-plan')],
    }
  }

  // 6. Pre/post-workout fuel
  if (/\b(pre.?workout|before.*workout|before.*train\w*|post.?workout|after.*workout|energy snack)\b/.test(normalized)) {
    const snack = plan.meals.find((m) => m.slot.toLowerCase().includes('snack'))
    const breakfast = plan.meals.find((m) => m.slot.toLowerCase().includes('break'))
    const suggestion = snack ? `${snack.name} (${snack.portion})` : breakfast ? `${breakfast.name} (${breakfast.portion})` : 'a banana with roasted chana or yogurt'
    return {
      message: `${hello}here is a steady strategy for movement energy:\n\n• Before training (45–90 min): Light carbs + moderate protein like ${suggestion} keeps output steady without heaviness.\n• After training: Pair a balanced ${profile.diet_style.replace('_', ' ')} plate with 20–35 g protein to recover cleanly.`,
      actions: [action('View meal plan', 'meal-plan'), action('Log fuel', 'food-log')],
    }
  }

  // 7. Hydration
  if (/\b(water|hydrat\w*|drink\w*|glass\w*|thirst|reminder)\b/.test(normalized)) {
    return {
      message: `${hello}consistent hydration supports focus, digestion, and training output!\n\nTry anchoring 250 ml glasses to 3 moments: after waking, before lunch, and right after training. You can also turn on automated water reminders with the 3D Hydration Tracker in Move & Habits.`,
      actions: [action('Open 3D water tracker', 'move-habits'), action('Check my week', 'progress')],
    }
  }

  // 8. BMI & energy math
  if (/\b(bmi|body mass|bmr|mifflin|resting|maintenance)\b/.test(normalized)) {
    const heightM = profile.height_cm ? profile.height_cm / 100 : 0
    const bmi = profile.weight_kg && heightM ? (profile.weight_kg / (heightM * heightM)).toFixed(1) : null
    const est = plan.estimate
    const bmiPart = bmi ? `• BMI estimate is ${bmi} (a general screening snapshot, not a diagnosis)\n` : '• BMI estimate: Add height & weight in your check-in to unlock this!\n'
    const energyPart = est ? `• Mifflin–St Jeor resting energy: ~${est.restingKcal} kcal/day · Maintenance: ~${est.maintenanceKcal} kcal/day` : '• Energy estimate: Add age, height, weight, and formula option to see transparent kcal math.'
    return {
      message: `${hello}here is the transparent math behind your numbers:\n\n${bmiPart}${energyPart}`,
      actions: [action('Open progress snapshot', 'progress'), action('View meal plan', 'meal-plan')],
    }
  }

  // 9. Recipe swap, booklet & food log
  if (/\b(swap|replace|substitut\w*|recipe\w*|usda|track.*food|food log|log.*eat|30.?day|booklet|pdf)\b/.test(normalized)) {
    return {
      message: `${hello}you can customize meals and export your full plan anytime:\n\n• 30-Day Diet & Fitness Booklet PDF: Open Meal Plan -> switch to the 30-Day View to inspect Weeks 1–4 and download the complete PDF booklet.\n• Instant Food Log: Search 42 local staples, Open Food Facts, and USDA FoodData Central at gram precision.`,
      actions: [action('Open 30-day booklet & meals', 'meal-plan'), action('Open instant food log', 'food-log')],
    }
  }

  // 10. 3D Biomechanics Studio
  if (/\b(3d|avatar|biomechanic|posture|muscle|studio|kettlebell|squat|bench|pulldown|curl|form)\b/.test(normalized) && !/\b(protein|split|monday|tuesday|wednesday|thursday|friday|chest|back|legs|abs)\b/.test(normalized)) {
    return {
      message: `${hello}your 3D Biomechanics & Kinesiology Studio highlights target muscle groups, joint alignment cues, and movement phases across 6 exercises (Push-up, Squat Mechanics, Dumbbell Curl, Lat Pulldown, Bench Press, and Kettlebell Squat) with a built-in sets & reps log. Note: the 3D guide demonstrates movement steps, not live camera form checks.`,
      actions: [action('Open movement plan', 'move-habits'), action('Check progress', 'progress')],
    }
  }

  // 11. Protein target & breakdown (also weaves in requested split day if asked together!)
  if (/\b(protein|high.?protein|muscle food|gain muscle|bulk)\b/.test(normalized)) {
    const goal = plan.protein.targetG
    const meals = plan.meals.map((meal) => `• ${meal.slot}: ${meal.name} (~${meal.estimatedProteinG} g)`).join('\n')
    const targetText = goal
      ? `Your daily protein target is ~${goal} g, and today’s starter menu hits ${plan.protein.estimatedMenuG} g.`
      : `Today’s starter menu delivers ~${plan.protein.estimatedMenuG} g protein. Set a custom protein goal in your profile anytime.`
    const topUp = plan.protein.recommendedAddOn
      ? `\n\nEasy add-on: ${plan.protein.recommendedAddOn.servings} × ${plan.protein.recommendedAddOn.serving} ${plan.protein.recommendedAddOn.name} adds ~${plan.protein.recommendedAddOn.proteinG} g protein.`
      : '\n\nYour base menu already covers your target nicely!'
    let splitNote = ''
    if (/\b(monday|tuesday|wednesday|thursday|friday|split|chest|tricep|back|bicep|legs|glute|abs|shoulder|workout)\b/.test(normalized)) {
      const split = buildWeekly5DaySplit({ fitnessLevel: profile.fitness_level, trainingPlace: profile.training_place, sessionDurationMinutes: profile.session_duration_minutes })
      const matched = split.find((d) => normalized.includes(d.dayName.toLowerCase()) || d.focus.toLowerCase().split(/\W+/).some((w) => w.length > 3 && normalized.includes(w))) ?? split[0]
      splitNote = `\n\n${matched.dayName} (${matched.focus}):\n` + matched.exercises.slice(0, 3).map((e) => `• ${e.name}: ${e.sets} sets × ${e.reps} (Rest ${e.rest})`).join('\n')
    }
    return {
      message: `${hello}let’s hit your protein goal cleanly:\n\n${targetText}\n${meals}${topUp}${splitNote}`,
      actions: [action('Open full meal plan', 'meal-plan'), action('Log what I ate', 'food-log')],
    }
  }

  // 12. Workouts, 5-day split & movement
  if (/\b(workout\w*|exercise\w*|gym|strength|walk\w*|run\w*|movement|training|push.?up\w*|sit.?up\w*|cardio|split|monday|tuesday|wednesday|thursday|friday|chest|back|legs|abs|shoulders)\b/.test(normalized)) {
    const place = profile.training_place === 'gym' ? 'gym' : profile.training_place === 'outdoors' ? 'outdoors' : 'home or a comfortable outdoor space'
    const split = buildWeekly5DaySplit({ fitnessLevel: profile.fitness_level, trainingPlace: profile.training_place, sessionDurationMinutes: profile.session_duration_minutes })
    const matched = split.find((d) => normalized.includes(d.dayName.toLowerCase()) || d.focus.toLowerCase().split(/\W+/).some((w) => w.length > 3 && normalized.includes(w))) ?? split[0]
    const ideas = matched.exercises.map((e) => `• ${e.name}: ${e.sets} sets × ${e.reps} (Rest ${e.rest})`).join('\n')
    return {
      message: `${hello}you’ve got ${profile.training_days} movement days planned for ${place}. Here is your ${matched.dayName} — ${matched.focus} prescription:\n\n${ideas}\n\nMove at a pace that feels controlled and stop if you feel pain, dizziness, or unwell.`,
      actions: [action('Open movement plan', 'move-habits'), action('See my fitness check-in', 'progress')],
    }
  }

  // 13. Progress & weight goals
  if (/\b(progress|weight|goal|consisten\w*|streak|check.?in|burn fat|fat loss|lose weight)\b/.test(normalized)) {
    const current = profile.weight_kg ? `${profile.weight_kg} kg` : 'not logged yet'
    const target = profile.target_weight_kg ? `${profile.target_weight_kg} kg` : 'not set'
    const direction =
      profile.goal === 'support_weight_goal'
        ? 'Your calorie estimate uses a gentle pacing buffer rather than an aggressive crash target.'
        : 'You are prioritizing repeatable habits that compound over 30 days.'
    return {
      message: `${hello}here is your progress snapshot:\n\n• Current weight: ${current} · Goal: ${target}\n• ${direction}\n\nDaily scale fluctuations are normal water shifts—track 7–14 day trends alongside your water and movement check-ins.`,
      actions: [action('Open progress', 'progress'), action('Update my check-in', 'progress')],
    }
  }

  // 14. Meals & calories
  if (/\b(calorie\w*|kcal|meal\w*|diet|breakfast|lunch|dinner|eat\w*|food\w*|menu)\b/.test(normalized)) {
    const meals = plan.meals.map((meal) => `• ${meal.slot}: ${meal.name} (~${meal.estimatedKcal} kcal)`).join('\n')
    const calorieSummary = plan.estimate?.targetKcal
      ? `Your personalized daily estimate is ~${plan.estimate.targetKcal} kcal`
      : 'I don’t have enough profile details to calculate a personal calorie estimate yet'
    return {
      message: `${hello}${calorieSummary}.\n\nToday’s lineup:\n${meals}\n\nCheck the Meal Plan tab for your complete 30-day rotation & downloadable PDF booklet, and verify labels for any allergies.`,
      actions: [action('View meal & 30-day plan', 'meal-plan'), action('Open food log', 'food-log')],
    }
  }

  // 15. Motivation / tired / bad day
  if (/\b(motivat\w*|tired|lazy|missed|failed|bad day|give up|exhausted|stressed)\b/.test(normalized)) {
    return {
      message: `Take it one small step at a time, ${nameTag}—you don’t need a 100% day to make progress:\n\n• Drink 1 glass (250 ml) of water\n• Take a 5–10 minute walk or mobility stretch\n• Anchor one balanced, protein-rich meal\n\nConsistency beats intensity every time.`,
      actions: [action('Open move & hydration', 'move-habits'), action('Log a meal', 'food-log')],
    }
  }

  // 16. Helpful fallback
  return {
    message:
      'I can help with your meals, protein target, 30-day diet & fitness booklet, hydration schedule, food logging, or weight/BMI progress. Pick a topic below or ask a specific question.',
    actions: [
      action('Show today’s meals', 'meal-plan'),
      action('Protein ideas', 'meal-plan'),
      action('Suggest a workout', 'move-habits'),
      action('Check progress', 'progress'),
    ],
  }
}

export async function answerCoachWithGeminiRAG(
  rawMessage: string,
  profile: CoachProfile,
  telemetry?: CoachTelemetry,
): Promise<CoachReply> {
  const cleanMessage = rawMessage.trim().slice(0, 1000)
  const normalized = cleanMessage.toLowerCase()

  // Hard clinical safety guard ALWAYS runs before LLM generation.
  if (isRedFlagSymptom(normalized)) {
    return {
      ...answerCoach(cleanMessage, profile),
      mode: 'rag-fallback',
      sources: ['Clinical Triage & Medical Scope Limits'],
      model: 'safety-guard',
    }
  }

  const retrievedChunks = retrieveKnowledge(cleanMessage, 3)
  const sourceTopics = retrievedChunks.map((c) => c.topic)
  const baseFallback = answerCoach(cleanMessage, profile)
  const actions = deriveContextualActions(normalized, baseFallback.actions)

  const apiKey = process.env.GEMINI_API_KEY?.trim()
  const usableKey = Boolean(apiKey && apiKey.length >= 16 && !apiKey.includes('PASTE_YOUR_'))
  const targetModel = process.env.GEMINI_MODEL?.trim() || 'gemini-4-hydrogen'

  if (usableKey && apiKey) {
    const telemetryBlock = buildTelemetrySnapshot(profile, telemetry)
    const ragContext = retrievedChunks
      .map((c, idx) => `[Source ${idx + 1}: ${c.topic}]\n${c.content}`)
      .join('\n\n')
    const historyBlock =
      telemetry?.recentMessages && telemetry.recentMessages.length > 0
        ? telemetry.recentMessages
            .slice(-6)
            .map((m) => `${m.role === 'user' ? 'Member' : 'Coach'}: ${m.content.slice(0, 300)}`)
            .join('\n')
        : 'None'

    const systemInstruction = [
      'You are WellnessLoop AI Coach — a calm, credible, evidence-informed nutrition, hydration, and movement assistant.',
      'Guidelines:',
      '1. Ground every numeric recommendation STRICTLY in the Member Live Telemetry provided below. Do not invent weight, calories, or macros not shown.',
      '2. Cite insights naturally using the Retrieved Wellness Knowledge (RAG) passages when relevant.',
      '3. Keep replies crisp, structured with short bullet points (120-210 words max), practical, encouraging, and clinically mature.',
      '4. Never give medical diagnoses or prescribe medication; advise consulting a qualified clinician for medical conditions, injuries, or severe symptoms.',
      '5. Always remind about reading physical food labels if allergies are listed in the profile.',
    ].join('\n')

    const inputPrompt = [
      '### MEMBER LIVE TELEMETRY (DATABASE)',
      telemetryBlock,
      '',
      '### RETRIEVED WELLNESS KNOWLEDGE (RAG)',
      ragContext,
      '',
      '### RECENT CONVERSATION',
      historyBlock,
      '',
      `### MEMBER QUESTION\n${cleanMessage}`,
    ].join('\n')

    try {
      const ai = new GoogleGenAI({ apiKey })
      const interactionPromise = ai.interactions.create({
        model: targetModel,
        input: inputPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          temperature: 0.4,
          max_output_tokens: 650,
        },
        store: false,
      })

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Gemini request timed out')), 12000),
      )

      const interaction = await Promise.race([interactionPromise, timeoutPromise])
      const output = interaction.output_text?.trim()
      if (output) {
        return {
          message: output,
          actions,
          mode: 'gemini-rag',
          sources: sourceTopics,
          model: targetModel,
        }
      }
    } catch (error) {
      console.warn('Gemini coach fallback activated:', error instanceof Error ? error.message : error)
    }
  }

  // Enrich deterministic fallback with live telemetry + RAG takeaway so even offline mode feels contextual
  const extraContext: string[] = []
  if (telemetry?.todayFoodTotals && telemetry.todayFoodTotals.energyKcal > 0) {
    extraContext.push(
      `Today’s logged intake so far: ${Math.round(telemetry.todayFoodTotals.energyKcal)} kcal · ${Math.round(telemetry.todayFoodTotals.proteinG)} g protein.`,
    )
  }
  if (telemetry?.recentCheckins?.[0]) {
    const latest = telemetry.recentCheckins[0]
    extraContext.push(
      `Latest check-in (${latest.date}): ${latest.waterGlasses}/${telemetry.hydrationGoalGlasses ?? 8} glasses of water.`,
    )
  }
  const ragNote = retrievedChunks[0] ? `\n\nEvidence note (${retrievedChunks[0].topic}): ${retrievedChunks[0].content}` : ''
  const telemetryLine = extraContext.length > 0 ? `\n\nLive tracking snapshot: ${extraContext.join(' ')}` : ''

  return {
    message: `${baseFallback.message}${telemetryLine}${ragNote}`,
    actions,
    mode: 'rag-fallback',
    sources: sourceTopics,
    model: 'wellnessloop-rag',
  }
}
