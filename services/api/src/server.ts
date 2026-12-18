import dotenv from 'dotenv'
import express, { type Request, type Response } from 'express'
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { z } from 'zod'
import { makeMealPlan } from './mealPlanner.js'
import { make30DayPlan, render30DayBookletPdf } from './booklet.js'
import { answerCoachWithGeminiRAG } from './coach.js'
import type { CoachTelemetry } from './rag.js'
import { createRateLimiter } from './rateLimit.js'
import { buildWeekly5DaySplit } from './workouts.js'
import { COMMON_FOODS, searchLocalFoods, searchOpenFoodFacts, type FoodRecord } from './foods.js'
import { intakeSchema, loginSchema, optionalNumber, registerSchema, type Intake } from './validation.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(__dirname, '../../..')
dotenv.config({ path: resolve(repoRoot, '.env') })
const { Pool } = pg
const app = express()
app.disable('x-powered-by')
app.set('trust proxy', 1)
const port = Number(process.env.PORT ?? 4000)
const plannerUrl = process.env.PLANNER_URL ?? 'http://127.0.0.1:8000'
const fdcApiKey = process.env.FDC_API_KEY ?? 'DEMO_KEY'
const fdcBaseUrl = 'https://api.nal.usda.gov/fdc/v1'
const mealDbBaseUrl = 'https://www.themealdb.com/api/json/v1/1'
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
    })
  : null
const SESSION_COOKIE = 'wl_session'
const SESSION_DAYS = 7
app.use(express.json({ limit: '32kb' }))
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
  next()
})

const authLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 15,
  message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  keyPrefix: 'auth',
})
const chatLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 25,
  message: 'You have sent many coach questions quickly. Please wait a few minutes.',
  keyPrefix: 'chat',
})
const lookupLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: 'Food and recipe searches are cooling down. Please retry in a few seconds.',
  keyPrefix: 'lookup',
})

type FitnessSummary = { averageSpeedKmh: number; paceMinutesPerKm: number } | null
type User = { id: number; email: string; name: string }
type MemoryUser = User & { passwordHash: string }
const localDrafts = new Map<number, Intake>()
const usersByEmail = new Map<string, MemoryUser>()
const usersById = new Map<number, MemoryUser>()
const sessions = new Map<string, number>()
const profileByUser = new Map<number, number>()
const localAssessments = new Map<number, FitnessSummary>()
const weightHistory = new Map<number, Array<{ date: string; weightKg: number }>>()
const dailyHistory = new Map<number, Array<{ date: string; waterGlasses: number; movementDone: boolean; planFollowed: boolean }>>()
type CoachMessage = { id: number | string; role: 'user' | 'assistant'; content: string; createdAt: string }
const localCoachMessages = new Map<number, CoachMessage[]>()
type HydrationPrefs = { waterGoalGlasses: number; waterReminderMinutes: number; notificationsEnabled: boolean }
const localHydrationPrefs = new Map<number, HydrationPrefs>()
type WorkoutLogEntry = { id: number | string; loggedOn: string; dayKey: string; exerciseName: string; setsCompleted: number; repsTarget: string; notes?: string | null; createdAt: string }
const localWorkoutLogs = new Map<number, WorkoutLogEntry[]>()
type FoodLogRecord = FoodRecord & { amountG: number; eatenOn: string; energyTotal: number; proteinTotal: number; carbohydrateTotal: number; fatTotal: number }
const foodSearchCache = new Map<string, { expires: number; items: FoodRecord[] }>()
const foodByIdCache = new Map<number, FoodRecord>(COMMON_FOODS.map((food) => [food.fdcId, food]))
const localFoodLogs = new Map<number, FoodLogRecord[]>()
const recipeSearchCache = new Map<string, { expires: number; items: unknown[] }>()
let nextLocalProfileId = 1
let nextLocalUserId = 1

function nutrientValue(nutrients: unknown, targets: string[]): number {
  if (!Array.isArray(nutrients)) return 0
  const found = nutrients.find((item: any) => {
    const name = String(item?.nutrientName ?? item?.nutrient?.name ?? '').toLowerCase()
    return targets.some((target) => name === target || name.includes(target))
  }) as any
  const value = Number(found?.value ?? found?.amount ?? 0)
  const unit = String(found?.unitName ?? found?.nutrient?.unitName ?? '').toLowerCase()
  return Number.isFinite(value) ? (targets.includes('energy') && unit === 'kj' ? value / 4.184 : value) : 0
}

function normalizeFood(food: any): FoodRecord | null {
  const fdcId = Number(food?.fdcId)
  const name = String(food?.description ?? '').trim()
  if (!Number.isInteger(fdcId) || !name) return null
  const normalized = {
    fdcId, name, dataType: String(food.dataType ?? 'USDA FoodData Central').slice(0, 40),
    energyKcal: nutrientValue(food.foodNutrients, ['energy']),
    proteinG: nutrientValue(food.foodNutrients, ['protein']),
    carbohydrateG: nutrientValue(food.foodNutrients, ['carbohydrate, by difference', 'carbohydrate']),
    fatG: nutrientValue(food.foodNutrients, ['total lipid (fat)', 'total lipid']),
  }
  foodByIdCache.set(fdcId, normalized)
  return normalized
}

async function getFdcFood(fdcId: number): Promise<FoodRecord | null> {
  const cached = foodByIdCache.get(fdcId)
  if (cached) return cached
  const response = await fetch(`${fdcBaseUrl}/food/${fdcId}?api_key=${encodeURIComponent(fdcApiKey)}`, { signal: AbortSignal.timeout(8000) })
  if (!response.ok) throw new Error(`USDA FoodData Central returned ${response.status}`)
  return normalizeFood(await response.json())
}

function derivePassword(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, 64, { N: 1 << 17, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error)
      else resolve(key as Buffer)
    })
  })
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await derivePassword(password, salt)
  return `scrypt$${salt.toString('base64url')}$${hash.toString('base64url')}`
}

async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algorithm, saltText, hashText] = stored.split('$')
  if (algorithm !== 'scrypt' || !saltText || !hashText) return false
  const expected = Buffer.from(hashText, 'base64url')
  const actual = await derivePassword(password, Buffer.from(saltText, 'base64url'))
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

function readSessionToken(req: Request): string | null {
  const value = req.headers.cookie?.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`))
  return value ? value.slice(SESSION_COOKIE.length + 1) : null
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

function isSecureCookie(req: Request): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https'
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = SESSION_DAYS * 24 * 60 * 60
  const secure = isSecureCookie(req) ? '; Secure' : ''
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`)
}

function clearSessionCookie(req: Request, res: Response): void {
  const secure = isSecureCookie(req) ? '; Secure' : ''
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`)
}

async function issueSession(userId: number, req: Request, res: Response): Promise<void> {
  const token = randomBytes(32).toString('hex')
  const tokenHash = hashSessionToken(token)
  if (pool) {
    await pool.query(
      `INSERT INTO auth_sessions (user_id, token_hash, expires_at) VALUES ($1,$2,NOW() + INTERVAL '7 days')`,
      [userId, tokenHash],
    )
  } else sessions.set(tokenHash, userId)
  setSessionCookie(req, res, token)
}

function normalizeProfileRow(row: Record<string, any>) {
  const numericFields = [
    'id', 'age_years', 'height_cm', 'weight_kg', 'target_weight_kg', 'protein_target_g',
    'training_days', 'walk_distance_km', 'walk_duration_minutes', 'average_speed_kmh',
    'pace_minutes_per_km', 'push_up_count', 'sit_to_stand_count', 'stress_level', 'waist_cm',
    'meals_per_day', 'session_duration_minutes',
  ] as const
  const normalized = { ...row }
  for (const field of numericFields) {
    if (field in row) {
      const value = row[field]
      normalized[field] = value === null || value === undefined ? null : Number(value)
    }
  }
  return normalized
}

async function currentUser(req: Request): Promise<User | null> {
  const token = readSessionToken(req)
  if (!token) return null
  const tokenHash = hashSessionToken(token)
  if (pool) {
    const result = await pool.query<{ id: string; email: string; display_name: string | null }>(
      `SELECT u.id, u.email, u.display_name
         FROM auth_sessions s JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1 AND s.expires_at > NOW()`,
      [tokenHash],
    )
    const row = result.rows[0]
    return row ? { id: Number(row.id), email: row.email, name: row.display_name ?? '' } : null
  }
  const userId = sessions.get(tokenHash)
  const user = userId ? usersById.get(userId) : undefined
  return user ? { id: user.id, email: user.email, name: user.name } : null
}

async function hasProfile(userId: number): Promise<boolean> {
  if (pool) {
    const result = await pool.query<{ exists: boolean }>('SELECT EXISTS(SELECT 1 FROM profiles WHERE user_id = $1) AS exists', [userId])
    return result.rows[0]?.exists ?? false
  }
  return profileByUser.has(userId)
}

app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', service: 'wellnessloop-api' }))

app.get('/api/v1/foods/search', lookupLimiter, async (req, res) => {
  const query = String(req.query.query ?? '').trim().slice(0, 60)
  if (query.length < 2) return res.json({ items: [], source: 'Quick Reference + Open Food Facts + USDA' })
  const cacheKey = query.toLowerCase()
  const cached = foodSearchCache.get(cacheKey)
  if (cached && cached.expires > Date.now()) return res.json({ items: cached.items, source: 'Cached Food Index' })

  const localMatches = searchLocalFoods(query)
  if (localMatches.length >= 2) {
    foodSearchCache.set(cacheKey, { expires: Date.now() + 10 * 60 * 1000, items: localMatches })
    return res.json({ items: localMatches, source: 'Quick Reference Index' })
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 3500)
  try {
    const [offResult, usdaResult] = await Promise.allSettled([
      searchOpenFoodFacts(query, controller.signal),
      fetch(`${fdcBaseUrl}/foods/search?api_key=${encodeURIComponent(fdcApiKey)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, dataType: ['Foundation', 'SR Legacy', 'Survey (FNDDS)'], pageSize: 6 }),
        signal: controller.signal,
      }).then(async (response) => {
        if (!response.ok) throw new Error(`USDA returned ${response.status}`)
        const payload = (await response.json()) as { foods?: any[] }
        return (payload.foods ?? []).map(normalizeFood).filter((food): food is FoodRecord => Boolean(food && food.energyKcal > 0))
      }),
    ])

    const offItems = offResult.status === 'fulfilled' ? offResult.value : []
    const usdaItems = usdaResult.status === 'fulfilled' ? usdaResult.value : []
    const seen = new Set<number>()
    const merged: FoodRecord[] = []
    for (const item of [...localMatches, ...usdaItems, ...offItems]) {
      if (seen.has(item.fdcId)) continue
      seen.add(item.fdcId)
      foodByIdCache.set(item.fdcId, item)
      merged.push(item)
      if (merged.length >= 10) break
    }

    if (merged.length > 0 || (offResult.status === 'fulfilled' || usdaResult.status === 'fulfilled')) {
      foodSearchCache.set(cacheKey, { expires: Date.now() + 10 * 60 * 1000, items: merged })
      return res.json({
        items: merged,
        source: 'Quick Reference + Open Food Facts + USDA FoodData Central',
        attribution: 'USDA FoodData Central & Open Food Facts contributors.',
      })
    }
    return res.status(502).json({ message: 'External food databases are unreachable right now. Try common foods like banana, oats, rice, egg, or paneer.' })
  } finally {
    clearTimeout(timer)
  }
})

app.get('/api/v1/recipes/discover', lookupLimiter, async (req, res) => {
  const query = String(req.query.query ?? '').trim().slice(0, 50)
  const ingredient = String(req.query.ingredient ?? '').trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40)
  const requestedDiet = String(req.query.dietStyle ?? '')
  const dietStyle = ['vegetarian', 'vegan', 'pescatarian'].includes(requestedDiet) ? requestedDiet : 'vegetarian'
  const dietCategory = dietStyle === 'pescatarian' ? 'Seafood' : 'Vegetarian'
  const cacheKey = `${query.toLowerCase()}|${ingredient}|${dietStyle}`
  const cached = recipeSearchCache.get(cacheKey)
  if (cached && cached.expires > Date.now()) return res.json({ items: cached.items, source: 'TheMealDB' })
  try {
    const endpoint = query
      ? `${mealDbBaseUrl}/search.php?s=${encodeURIComponent(query)}`
      : ingredient
        ? `${mealDbBaseUrl}/filter.php?i=${encodeURIComponent(ingredient.replace(/\s+/g, '_'))}`
        : `${mealDbBaseUrl}/filter.php?c=${encodeURIComponent(dietCategory)}`
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) return res.status(502).json({ message: 'The recipe service is unavailable right now.' })
    const payload = await response.json() as { meals: Array<Record<string, string>> | null }
    const items = (payload.meals ?? []).slice(0, 12).map((meal) => ({ id: meal.idMeal, name: meal.strMeal, imageUrl: meal.strMealThumb, category: meal.strCategory ?? dietCategory, area: meal.strArea ?? '' }))
    recipeSearchCache.set(cacheKey, { expires: Date.now() + 30 * 60 * 1000, items })
    return res.json({ items, source: 'TheMealDB', attributionUrl: 'https://www.themealdb.com/' })
  } catch (error) {
    console.error('Recipe search failed', error)
    return res.status(502).json({ message: 'Could not reach the recipe service.' })
  }
})

app.get('/api/v1/recipes/:mealId', lookupLimiter, async (req, res) => {
  const mealId = String(req.params.mealId)
  if (!/^\d{4,12}$/.test(mealId)) return res.status(400).json({ message: 'That recipe ID is not valid.' })
  try {
    const response = await fetch(`${mealDbBaseUrl}/lookup.php?i=${mealId}`, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) return res.status(502).json({ message: 'The recipe service is unavailable right now.' })
    const payload = await response.json() as { meals: Array<Record<string, string>> | null }
    const meal = payload.meals?.[0]
    if (!meal) return res.status(404).json({ message: 'Recipe not found.' })
    const ingredients = Array.from({ length: 20 }, (_, index) => ({ name: meal[`strIngredient${index + 1}`]?.trim(), measure: meal[`strMeasure${index + 1}`]?.trim() }))
      .filter((item) => item.name)
    return res.json({ id: meal.idMeal, name: meal.strMeal, imageUrl: meal.strMealThumb, category: meal.strCategory, area: meal.strArea, instructions: meal.strInstructions, ingredients, sourceUrl: meal.strSource, attributionUrl: 'https://www.themealdb.com/' })
  } catch (error) {
    console.error('Recipe detail lookup failed', error)
    return res.status(502).json({ message: 'Could not load this recipe.' })
  }
})

app.post('/api/v1/auth/register', authLimiter, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Please check your account details.' })
  const email = parsed.data.email.toLowerCase()
  try {
    const passwordHash = await hashPassword(parsed.data.password)
    let user: User
    if (pool) {
      const result = await pool.query<{ id: string; email: string; display_name: string }>(
        'INSERT INTO users (email, display_name, password_hash) VALUES ($1,$2,$3) RETURNING id, email, display_name',
        [email, parsed.data.name, passwordHash],
      )
      const row = result.rows[0]
      user = { id: Number(row.id), email: row.email, name: row.display_name }
    } else {
      if (usersByEmail.has(email)) return res.status(409).json({ message: 'An account with this email already exists.' })
      user = { id: nextLocalUserId++, email, name: parsed.data.name }
      const memoryUser = { ...user, passwordHash }
      usersByEmail.set(email, memoryUser)
      usersById.set(user.id, memoryUser)
    }
    await issueSession(user.id, req, res)
    return res.status(201).json({ user, hasProfile: false })
  } catch (error) {
    if ((error as { code?: string }).code === '23505') return res.status(409).json({ message: 'An account with this email already exists.' })
    console.error('Could not create account', error)
    return res.status(503).json({ message: 'We could not create your account right now. Check the API and database, then try again.' })
  }
})

app.post('/api/v1/auth/login', authLimiter, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password.' })
  const email = parsed.data.email.toLowerCase()
  try {
    let user: User | null = null
    let passwordHash: string | undefined
    if (pool) {
      const result = await pool.query<{ id: string; email: string; display_name: string | null; password_hash: string }>(
        'SELECT id, email, display_name, password_hash FROM users WHERE LOWER(email) = $1', [email],
      )
      const row = result.rows[0]
      if (row) { user = { id: Number(row.id), email: row.email, name: row.display_name ?? '' }; passwordHash = row.password_hash }
    } else {
      const row = usersByEmail.get(email)
      if (row) { user = { id: row.id, email: row.email, name: row.name }; passwordHash = row.passwordHash }
    }
    if (!user || !passwordHash || !(await verifyPassword(parsed.data.password, passwordHash))) {
      return res.status(401).json({ message: 'Email or password does not match.' })
    }
    await issueSession(user.id, req, res)
    return res.json({ user, hasProfile: await hasProfile(user.id) })
  } catch (error) {
    console.error('Could not sign in', error)
    return res.status(503).json({ message: 'We could not sign you in right now. Check the API and database, then try again.' })
  }
})

app.get('/api/v1/auth/me', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to continue.' })
    return res.json({ user, hasProfile: await hasProfile(user.id) })
  } catch (error) {
    console.error('Could not load current session', error)
    return res.status(503).json({ message: 'The account service is temporarily unavailable.' })
  }
})

app.post('/api/v1/auth/logout', async (req, res) => {
  const token = readSessionToken(req)
  if (token) {
    const tokenHash = hashSessionToken(token)
    if (pool) await pool.query('DELETE FROM auth_sessions WHERE token_hash = $1', [tokenHash]).catch(() => undefined)
    else sessions.delete(tokenHash)
  }
  clearSessionCookie(req, res)
  return res.status(204).end()
})

app.get('/api/v1/dashboard', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to continue.' })
    if (pool) {
      let row: Record<string, any> | undefined
      try {
        const result = await pool.query(
          `SELECT p.id, p.display_name, p.age_years, p.height_cm, p.weight_kg, p.target_weight_kg, p.protein_target_g, p.formula_sex, p.activity_level, p.goal, p.diet_style, p.allergies, p.preferred_foods, p.training_place, p.training_days,
                  p.fitness_level, p.sleep_hours, p.stress_level, p.waist_cm, p.meals_per_day, p.cuisine_preference, p.session_duration_minutes, p.health_notes,
                  a.walk_distance_km, a.walk_duration_minutes, a.average_speed_kmh, a.pace_minutes_per_km,
                  a.push_up_count, a.sit_to_stand_count
             FROM profiles p
             LEFT JOIN LATERAL (
               SELECT * FROM fitness_assessments WHERE profile_id = p.id ORDER BY recorded_at DESC LIMIT 1
             ) a ON TRUE
            WHERE p.user_id = $1`, [user.id],
        )
        row = result.rows[0]
      } catch {
        const fallback = await pool.query(
          `SELECT p.id, p.display_name, p.age_years, p.height_cm, p.weight_kg, p.target_weight_kg, p.protein_target_g, p.formula_sex, p.activity_level, p.goal, p.diet_style, p.allergies, p.preferred_foods, p.training_place, p.training_days,
                  a.walk_distance_km, a.walk_duration_minutes, a.average_speed_kmh, a.pace_minutes_per_km,
                  a.push_up_count, a.sit_to_stand_count
             FROM profiles p
             LEFT JOIN LATERAL (
               SELECT * FROM fitness_assessments WHERE profile_id = p.id ORDER BY recorded_at DESC LIMIT 1
             ) a ON TRUE
            WHERE p.user_id = $1`, [user.id],
        )
        row = fallback.rows[0]
      }
      if (!row) return res.status(404).json({ message: 'Complete your profile to see your home screen.' })
      return res.json({ user, profile: normalizeProfileRow(row) })
    }
    const profileId = profileByUser.get(user.id)
    const intake = profileId ? localDrafts.get(profileId) : undefined
    if (!profileId || !intake) return res.status(404).json({ message: 'Complete your profile to see your home screen.' })
    const summary = localAssessments.get(profileId) ?? null
    return res.json({
      user,
      profile: {
        id: profileId,
        display_name: intake.name || null,
        age_years: intake.age ?? null,
        height_cm: intake.heightCm ?? null,
        weight_kg: intake.weightKg ?? null,
        target_weight_kg: intake.targetWeightKg ?? null,
        protein_target_g: intake.proteinTargetG ?? null,
        formula_sex: intake.formulaSex ?? null,
        activity_level: intake.activityLevel,
        goal: intake.goal,
        diet_style: intake.dietStyle,
        allergies: intake.allergies || null,
        preferred_foods: intake.preferredFoods || null,
        training_place: intake.trainingPlace,
        training_days: intake.trainingDays,
        fitness_level: intake.fitnessLevel ?? 'beginner',
        sleep_hours: intake.sleepHours ?? '7_to_8',
        stress_level: intake.stressLevel ?? 5,
        waist_cm: intake.waistCm ?? null,
        meals_per_day: intake.mealsPerDay ?? 4,
        cuisine_preference: intake.cuisinePreference ?? 'balanced',
        session_duration_minutes: intake.sessionDurationMinutes ?? 45,
        health_notes: intake.healthNotes || null,
        walk_distance_km: intake.walkDistanceKm ?? null,
        walk_duration_minutes: intake.walkDurationMinutes ?? null,
        average_speed_kmh: summary?.averageSpeedKmh ?? null,
        pace_minutes_per_km: summary?.paceMinutesPerKm ?? null,
        push_up_count: intake.pushUps ?? null,
        sit_to_stand_count: intake.sitToStands ?? null,
      },
    })
  } catch (error) {
    console.error('Could not load dashboard', error)
    return res.status(503).json({ message: 'The dashboard is temporarily unavailable.' })
  }
})

async function loadUserPlanProfile(user: User) {
  if (pool) {
    let row: Record<string, any> | undefined
    try {
      const result = await pool.query(
        `SELECT id, display_name, age_years, height_cm, weight_kg, target_weight_kg, protein_target_g, formula_sex, activity_level, goal, diet_style, allergies, preferred_foods, training_days, training_place, water_goal_glasses, water_reminder_minutes, notifications_enabled, fitness_level, sleep_hours, stress_level, waist_cm, meals_per_day, cuisine_preference, session_duration_minutes, health_notes
           FROM profiles WHERE user_id = $1`, [user.id],
      )
      row = result.rows[0]
    } catch {
      const fallback = await pool.query(
        `SELECT id, display_name, age_years, height_cm, weight_kg, target_weight_kg, protein_target_g, formula_sex, activity_level, goal, diet_style, allergies, preferred_foods, training_days, training_place
           FROM profiles WHERE user_id = $1`, [user.id],
      )
      row = fallback.rows[0]
    }
    return row ? normalizeProfileRow(row) as Parameters<typeof makeMealPlan>[0] & { id: number; display_name: string | null; water_goal_glasses?: number; water_reminder_minutes?: number; notifications_enabled?: boolean; fitness_level?: string | null; sleep_hours?: string | null; stress_level?: number | null; waist_cm?: number | null; meals_per_day?: number | null; cuisine_preference?: string | null; session_duration_minutes?: number | null; health_notes?: string | null } : null
  }
  const profileId = profileByUser.get(user.id)
  const intake = profileId ? localDrafts.get(profileId) : undefined
  if (!profileId || !intake) return null
  const prefs = localHydrationPrefs.get(user.id)
  return {
    id: profileId,
    display_name: intake.name || user.name || null,
    age_years: intake.age ?? null,
    height_cm: intake.heightCm ?? null,
    weight_kg: intake.weightKg ?? null,
    target_weight_kg: intake.targetWeightKg ?? null,
    protein_target_g: intake.proteinTargetG ?? null,
    formula_sex: intake.formulaSex ?? null,
    activity_level: intake.activityLevel,
    goal: intake.goal,
    diet_style: intake.dietStyle,
    allergies: intake.allergies,
    preferred_foods: intake.preferredFoods,
    training_days: intake.trainingDays,
    training_place: intake.trainingPlace,
    fitness_level: intake.fitnessLevel ?? 'beginner',
    sleep_hours: intake.sleepHours ?? '7_to_8',
    stress_level: intake.stressLevel ?? 5,
    waist_cm: intake.waistCm ?? null,
    meals_per_day: intake.mealsPerDay ?? 4,
    cuisine_preference: intake.cuisinePreference ?? 'balanced',
    session_duration_minutes: intake.sessionDurationMinutes ?? 45,
    health_notes: intake.healthNotes || null,
    water_goal_glasses: prefs?.waterGoalGlasses ?? 8,
    water_reminder_minutes: prefs?.waterReminderMinutes ?? 60,
    notifications_enabled: prefs?.notificationsEnabled ?? false,
  }
}

app.get('/api/v1/plan', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view your plan.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile before generating a meal idea plan.' })
    return res.json(makeMealPlan(profile))
  } catch (error) {
    console.error('Could not build meal plan', error)
    return res.status(503).json({ message: 'The meal ideas are temporarily unavailable.' })
  }
})

app.get('/api/v1/plan/30-day', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view your 30-day plan.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile before generating your 30-day plan.' })
    return res.json(make30DayPlan(profile))
  } catch (error) {
    console.error('Could not build 30-day plan', error)
    return res.status(503).json({ message: 'The 30-day planner is temporarily unavailable.' })
  }
})

app.get('/api/v1/plan/booklet.pdf', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to download your 30-day booklet PDF.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile before downloading your 30-day booklet.' })
    const plan30 = make30DayPlan(profile)
    const pdfBuffer = await render30DayBookletPdf(plan30, profile)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', 'attachment; filename="WellnessLoop_30Day_Booklet.pdf"')
    return res.send(pdfBuffer)
  } catch (error) {
    console.error('Could not generate 30-day PDF booklet', error)
    return res.status(503).json({ message: 'Could not generate your 30-day PDF booklet right now.' })
  }
})

app.get('/api/v1/hydration/settings', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view hydration preferences.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile first.' })
    const saved = localHydrationPrefs.get(user.id)
    return res.json({
      waterGoalGlasses: Number(profile.water_goal_glasses ?? saved?.waterGoalGlasses ?? 8),
      waterReminderMinutes: Number(profile.water_reminder_minutes ?? saved?.waterReminderMinutes ?? 60),
      notificationsEnabled: Boolean(profile.notifications_enabled ?? saved?.notificationsEnabled ?? false),
    })
  } catch (error) {
    console.error('Could not load hydration settings', error)
    return res.status(503).json({ message: 'Hydration settings are temporarily unavailable.' })
  }
})

app.put('/api/v1/hydration/settings', async (req, res) => {
  const parsed = z.object({
    waterGoalGlasses: z.coerce.number().int().min(4).max(20),
    waterReminderMinutes: z.coerce.number().int().refine((n) => [0, 30, 45, 60, 90, 120].includes(n), 'Choose a valid reminder interval.'),
    notificationsEnabled: z.boolean(),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Invalid hydration settings.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to update hydration preferences.' })
    localHydrationPrefs.set(user.id, parsed.data)
    if (pool) {
      await pool.query(
        'UPDATE profiles SET water_goal_glasses = $1, water_reminder_minutes = $2, notifications_enabled = $3 WHERE user_id = $4',
        [parsed.data.waterGoalGlasses, parsed.data.waterReminderMinutes, parsed.data.notificationsEnabled, user.id],
      ).catch(() => undefined)
    }
    return res.json(parsed.data)
  } catch (error) {
    console.error('Could not save hydration settings', error)
    return res.status(503).json({ message: 'Could not save hydration settings.' })
  }
})

app.get('/api/v1/chat/history', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to open your coach.' })
    if (pool) {
      const result = await pool.query<{ id: string; role: 'user' | 'assistant'; content: string; created_at: Date }>(
        'SELECT id, role, content, created_at FROM coach_messages WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 50', [user.id],
      )
      return res.json({ messages: result.rows.reverse().map((row) => ({ id: row.id, role: row.role, content: row.content, createdAt: row.created_at.toISOString() })) })
    }
    return res.json({ messages: (localCoachMessages.get(user.id) ?? []).slice(-50) })
  } catch (error) {
    console.error('Could not load coach history', error)
    return res.status(503).json({ message: 'Your coach history is temporarily unavailable.' })
  }
})

app.post('/api/v1/chat', chatLimiter, async (req, res) => {
  const parsed = z.object({ message: z.string().trim().min(1).max(1000) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Enter a message between 1 and 1,000 characters.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to chat with your coach.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your wellness profile before chatting with the coach.' })
    const profileId = Number(profile.id)

    const today = new Date().toISOString().slice(0, 10)
    const telemetry: CoachTelemetry = { hydrationGoalGlasses: profile.water_goal_glasses ?? 8 }
    if (pool) {
      const [weightsRes, checkinsRes, foodRes, msgRes] = await Promise.all([
        pool.query('SELECT measured_on::text AS date, weight_kg FROM weight_entries WHERE profile_id = $1 ORDER BY measured_on ASC LIMIT 30', [profileId]).catch(() => ({ rows: [] as any[] })),
        pool.query('SELECT checkin_date::text AS date, water_glasses AS "waterGlasses", movement_done AS "movementDone", plan_followed AS "planFollowed" FROM daily_checkins WHERE profile_id = $1 ORDER BY checkin_date DESC LIMIT 7', [profileId]).catch(() => ({ rows: [] as any[] })),
        pool.query('SELECT food_name AS name, amount_g AS "amountG", energy_kcal AS "energyTotal", protein_g AS "proteinTotal", carbohydrate_g, fat_g FROM food_logs WHERE profile_id = $1 AND eaten_on = $2 ORDER BY created_at DESC LIMIT 10', [profileId, today]).catch(() => ({ rows: [] as any[] })),
        pool.query('SELECT role, content FROM coach_messages WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 6', [user.id]).catch(() => ({ rows: [] as any[] })),
      ])
      telemetry.recentWeights = weightsRes.rows.map((r) => ({ date: r.date, weightKg: Number(r.weight_kg) }))
      telemetry.recentCheckins = checkinsRes.rows.map((r) => ({ date: r.date, waterGlasses: Number(r.waterGlasses), movementDone: Boolean(r.movementDone), planFollowed: Boolean(r.planFollowed) }))
      telemetry.todayFoodItems = foodRes.rows.map((r) => ({ name: r.name, amountG: Number(r.amountG), energyTotal: Number(r.energyTotal), proteinTotal: Number(r.proteinTotal) }))
      telemetry.todayFoodTotals = foodRes.rows.reduce(
        (acc, r) => ({
          energyKcal: acc.energyKcal + Number(r.energyTotal),
          proteinG: acc.proteinG + Number(r.proteinTotal),
          carbohydrateG: acc.carbohydrateG + Number(r.carbohydrate_g),
          fatG: acc.fatG + Number(r.fat_g),
        }),
        { energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 },
      )
      telemetry.recentMessages = msgRes.rows.reverse()
    } else {
      telemetry.recentWeights = weightHistory.get(user.id) ?? []
      telemetry.recentCheckins = (dailyHistory.get(user.id) ?? []).slice(0, 7)
      const todaysFood = (localFoodLogs.get(user.id) ?? []).filter((f) => f.eatenOn === today)
      telemetry.todayFoodItems = todaysFood.map((f) => ({ name: f.name, amountG: f.amountG, energyTotal: f.energyTotal, proteinTotal: f.proteinTotal }))
      telemetry.todayFoodTotals = todaysFood.reduce(
        (acc, f) => ({
          energyKcal: acc.energyKcal + f.energyTotal,
          proteinG: acc.proteinG + f.proteinTotal,
          carbohydrateG: acc.carbohydrateG + f.carbohydrateTotal,
          fatG: acc.fatG + f.fatTotal,
        }),
        { energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 },
      )
      telemetry.recentMessages = (localCoachMessages.get(user.id) ?? []).slice(-6).map((m) => ({ role: m.role, content: m.content }))
    }

    const reply = await answerCoachWithGeminiRAG(parsed.data.message, profile, telemetry)
    const createdAt = new Date().toISOString()
    if (pool) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('INSERT INTO coach_messages(user_id, profile_id, role, content) VALUES ($1,$2,$3,$4),($1,$2,$5,$6)', [user.id, profileId, 'user', parsed.data.message, 'assistant', reply.message])
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally { client.release() }
    } else {
      const history = localCoachMessages.get(user.id) ?? []
      history.push({ id: `local-${Date.now()}-user`, role: 'user', content: parsed.data.message, createdAt }, { id: `local-${Date.now()}-assistant`, role: 'assistant', content: reply.message, createdAt })
      localCoachMessages.set(user.id, history.slice(-100))
    }
    return res.status(201).json({ reply: reply.message, actions: reply.actions, mode: reply.mode, sources: reply.sources, model: reply.model, createdAt })
  } catch (error) {
    console.error('Could not save coach conversation', error)
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    return res.status(503).json({ message: ['42P01', '42703'].includes(code) ? 'Coach chat storage is missing. Apply migrations 001–009 in pgAdmin, then restart the API.' : 'The coach could not reply or save this message. Check the API terminal and PostgreSQL connection.' })
  }
})

app.get('/api/v1/progress', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view progress.' })
    if (pool) {
      const profileResult = await pool.query<{ id: string }>('SELECT id FROM profiles WHERE user_id = $1', [user.id])
      const profileId = profileResult.rows[0]?.id
      if (!profileId) return res.status(404).json({ message: 'Complete your profile before tracking progress.' })
      const [weights, checkins] = await Promise.all([
        pool.query('SELECT measured_on::text AS date, weight_kg FROM weight_entries WHERE profile_id = $1 ORDER BY measured_on DESC LIMIT 90', [profileId]),
        pool.query('SELECT checkin_date::text AS date, water_glasses AS "waterGlasses", movement_done AS "movementDone", plan_followed AS "planFollowed" FROM daily_checkins WHERE profile_id = $1 ORDER BY checkin_date DESC LIMIT 30', [profileId]),
      ])
      return res.json({
        weights: weights.rows.map((row) => ({ date: row.date, weightKg: Number(row.weight_kg) })).reverse(),
        checkins: checkins.rows.map((row) => ({ date: row.date, waterGlasses: Number(row.waterGlasses), movementDone: Boolean(row.movementDone), planFollowed: Boolean(row.planFollowed) })),
      })
    }
    return res.json({ weights: weightHistory.get(user.id) ?? [], checkins: dailyHistory.get(user.id) ?? [] })
  } catch (error) {
    console.error('Could not load progress', error)
    return res.status(503).json({ message: 'Progress history is temporarily unavailable.' })
  }
})

app.post('/api/v1/progress/weight', async (req, res) => {
  const parsed = z.object({ weightKg: optionalNumber(30, 300), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(req.body)
  if (!parsed.success || parsed.data.weightKg === undefined) return res.status(400).json({ message: 'Enter a weight between 30 and 300 kg.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to save progress.' })
    const date = parsed.data.date ?? new Date().toISOString().slice(0, 10)
    if (pool) {
      const profileResult = await pool.query<{ id: string }>('SELECT id FROM profiles WHERE user_id = $1', [user.id])
      const profileId = profileResult.rows[0]?.id
      if (!profileId) return res.status(404).json({ message: 'Complete your profile first.' })
      await pool.query(`INSERT INTO weight_entries(profile_id, weight_kg, measured_on) VALUES ($1,$2,$3)
        ON CONFLICT(profile_id, measured_on) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`, [profileId, parsed.data.weightKg, date])
      await pool.query('UPDATE profiles SET weight_kg = $1 WHERE id = $2', [parsed.data.weightKg, profileId])
    } else {
      const rows = weightHistory.get(user.id) ?? []
      const next = rows.filter((row) => row.date !== date)
      next.push({ date, weightKg: parsed.data.weightKg })
      weightHistory.set(user.id, next.sort((a, b) => a.date.localeCompare(b.date)).slice(-90))
      const profileId = profileByUser.get(user.id)
      const intake = profileId ? localDrafts.get(profileId) : undefined
      if (intake) intake.weightKg = parsed.data.weightKg
    }
    return res.status(201).json({ date, weightKg: parsed.data.weightKg })
  } catch (error) {
    console.error('Could not save weight entry', error)
    return res.status(503).json({ message: 'Could not save this progress entry.' })
  }
})

app.post('/api/v1/progress/checkin', async (req, res) => {
  const parsed = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), waterGlasses: z.coerce.number().int().min(0).max(30), movementDone: z.boolean(), planFollowed: z.boolean() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Check your daily progress values and try again.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to save a daily check-in.' })
    const date = parsed.data.date ?? new Date().toISOString().slice(0, 10)
    if (pool) {
      const profileResult = await pool.query<{ id: string }>('SELECT id FROM profiles WHERE user_id = $1', [user.id])
      const profileId = profileResult.rows[0]?.id
      if (!profileId) return res.status(404).json({ message: 'Complete your profile first.' })
      await pool.query(`INSERT INTO daily_checkins(profile_id, checkin_date, water_glasses, movement_done, plan_followed)
        VALUES ($1,$2,$3,$4,$5) ON CONFLICT(profile_id, checkin_date) DO UPDATE SET
        water_glasses=EXCLUDED.water_glasses, movement_done=EXCLUDED.movement_done, plan_followed=EXCLUDED.plan_followed`, [profileId, date, parsed.data.waterGlasses, parsed.data.movementDone, parsed.data.planFollowed])
    } else {
      const rows = dailyHistory.get(user.id) ?? []
      const next = rows.filter((row) => row.date !== date)
      next.unshift({ date, waterGlasses: parsed.data.waterGlasses, movementDone: parsed.data.movementDone, planFollowed: parsed.data.planFollowed })
      dailyHistory.set(user.id, next.slice(0, 30))
    }
    return res.status(201).json({ date, ...parsed.data })
  } catch (error) {
    console.error('Could not save daily check-in', error)
    return res.status(503).json({ message: 'Could not save today’s check-in.' })
  }
})

app.get('/api/v1/food-log', async (req, res) => {
  const date = String(req.query.date ?? new Date().toISOString().slice(0, 10))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: 'Choose a valid food-log date.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to see your food log.' })
    let entries: FoodLogRecord[]
    if (pool) {
      const profileResult = await pool.query<{ id: string }>('SELECT id FROM profiles WHERE user_id = $1', [user.id])
      const profileId = profileResult.rows[0]?.id
      if (!profileId) return res.status(404).json({ message: 'Complete your profile first.' })
      const result = await pool.query(`SELECT id, fdc_id, food_name, data_type, amount_g, energy_kcal, protein_g, carbohydrate_g, fat_g, eaten_on::text AS eaten_on
        FROM food_logs WHERE profile_id = $1 AND eaten_on = $2 ORDER BY created_at DESC`, [profileId, date])
      entries = result.rows.map((row) => ({ id: Number(row.id), fdcId: Number(row.fdc_id), name: row.food_name, dataType: row.data_type ?? '', amountG: Number(row.amount_g), energyTotal: Number(row.energy_kcal), proteinTotal: Number(row.protein_g), carbohydrateTotal: Number(row.carbohydrate_g), fatTotal: Number(row.fat_g), eatenOn: row.eaten_on, energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 }))
    } else entries = (localFoodLogs.get(user.id) ?? []).filter((item) => item.eatenOn === date)
    const totals = entries.reduce((acc, item) => ({ energyKcal: acc.energyKcal + item.energyTotal, proteinG: acc.proteinG + item.proteinTotal, carbohydrateG: acc.carbohydrateG + item.carbohydrateTotal, fatG: acc.fatG + item.fatTotal }), { energyKcal: 0, proteinG: 0, carbohydrateG: 0, fatG: 0 })
    return res.json({ date, entries, totals, source: 'USDA FoodData Central' })
  } catch (error) {
    console.error('Could not load food log', error)
    return res.status(503).json({ message: 'Could not load the food log.' })
  }
})

app.post('/api/v1/food-log', async (req, res) => {
  const parsed = z.object({ fdcId: z.coerce.number().int().positive(), amountG: z.coerce.number().finite().min(1).max(5000), eatenOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Select a USDA food and enter an amount between 1 and 5,000 grams.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to save a food log entry.' })
    const food = await getFdcFood(parsed.data.fdcId)
    if (!food || food.energyKcal <= 0) return res.status(422).json({ message: 'That USDA food record has no usable energy data.' })
    const amountG = parsed.data.amountG
    const factor = amountG / 100
    const eatenOn = parsed.data.eatenOn ?? new Date().toISOString().slice(0, 10)
    const entry = { ...food, amountG, eatenOn, energyTotal: Number((food.energyKcal * factor).toFixed(1)), proteinTotal: Number((food.proteinG * factor).toFixed(1)), carbohydrateTotal: Number((food.carbohydrateG * factor).toFixed(1)), fatTotal: Number((food.fatG * factor).toFixed(1)) }
    if (pool) {
      const profileResult = await pool.query<{ id: string }>('SELECT id FROM profiles WHERE user_id = $1', [user.id])
      const profileId = profileResult.rows[0]?.id
      if (!profileId) return res.status(404).json({ message: 'Complete your profile first.' })
      await pool.query(`INSERT INTO food_logs(profile_id, fdc_id, food_name, data_type, amount_g, energy_kcal, protein_g, carbohydrate_g, fat_g, eaten_on)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [profileId, food.fdcId, food.name, food.dataType, amountG, entry.energyTotal, entry.proteinTotal, entry.carbohydrateTotal, entry.fatTotal, eatenOn])
    } else {
      const rows = localFoodLogs.get(user.id) ?? []
      rows.unshift(entry)
      localFoodLogs.set(user.id, rows.slice(0, 500))
    }
    return res.status(201).json({ entry, source: 'USDA FoodData Central' })
  } catch (error) {
    console.error('Could not save food log', error)
    return res.status(502).json({ message: 'Could not verify that food with USDA right now. Search again when the service is available.' })
  }
})

app.post('/api/v1/intakes', async (req, res) => {
  const parsed = intakeSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Please review the submitted fields.' })
  const intake = parsed.data
  let fitnessSummary: FitnessSummary = null
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Create an account or sign in before saving your plan details.' })
    if (intake.walkDistanceKm && intake.walkDurationMinutes) {
      try {
        const response = await fetch(`${plannerUrl}/activity/summary`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ distance_km: intake.walkDistanceKm, duration_minutes: intake.walkDurationMinutes }),
          signal: AbortSignal.timeout(2500),
        })
        if (response.ok) fitnessSummary = await response.json() as FitnessSummary
      } catch { /* Intake can still be saved if the optional Python summary is offline. */ }
    }

    let profileId: number
    if (pool) {
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        const savedProfile = await client.query<{ id: string }>(
          `INSERT INTO profiles (user_id, display_name, age_years, height_cm, weight_kg, target_weight_kg, protein_target_g, formula_sex, activity_level, goal, diet_style, allergies, preferred_foods, training_place, training_days)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
           ON CONFLICT (user_id) WHERE user_id IS NOT NULL DO UPDATE SET
             display_name = EXCLUDED.display_name, age_years = EXCLUDED.age_years, height_cm = EXCLUDED.height_cm,
             weight_kg = EXCLUDED.weight_kg, target_weight_kg = EXCLUDED.target_weight_kg, protein_target_g = EXCLUDED.protein_target_g,
             formula_sex = EXCLUDED.formula_sex, activity_level = EXCLUDED.activity_level,
             goal = EXCLUDED.goal, diet_style = EXCLUDED.diet_style,
             allergies = EXCLUDED.allergies, preferred_foods = EXCLUDED.preferred_foods,
             training_place = EXCLUDED.training_place, training_days = EXCLUDED.training_days
           RETURNING id`,
          [user.id, intake.name || null, intake.age ?? null, intake.heightCm ?? null, intake.weightKg ?? null, intake.targetWeightKg ?? null, intake.proteinTargetG ?? null, intake.formulaSex ?? null, intake.activityLevel, intake.goal, intake.dietStyle, intake.allergies || null, intake.preferredFoods || null, intake.trainingPlace, intake.trainingDays],
        )
        profileId = Number(savedProfile.rows[0].id)
        await client.query(
          `INSERT INTO fitness_assessments (profile_id, walk_distance_km, walk_duration_minutes, push_up_count, sit_to_stand_count, average_speed_kmh, pace_minutes_per_km)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            profileId,
            intake.walkDistanceKm ?? null,
            intake.walkDurationMinutes ?? null,
            intake.pushUps ?? null,
            intake.sitToStands ?? null,
            fitnessSummary?.averageSpeedKmh !== undefined && fitnessSummary?.averageSpeedKmh !== null ? Math.min(9999.99, fitnessSummary.averageSpeedKmh) : null,
            fitnessSummary?.paceMinutesPerKm !== undefined && fitnessSummary?.paceMinutesPerKm !== null ? Math.min(99999.99, fitnessSummary.paceMinutesPerKm) : null,
          ],
        )
        if (intake.weightKg) await client.query(
          `INSERT INTO weight_entries (profile_id, weight_kg, measured_on) VALUES ($1,$2,CURRENT_DATE)
           ON CONFLICT (profile_id, measured_on) DO UPDATE SET weight_kg = EXCLUDED.weight_kg`, [profileId, intake.weightKg],
        )
        await client.query('COMMIT')
        // Run outside transaction so an un-migrated schema never aborts the main commit
        await client.query(
          `UPDATE profiles SET fitness_level=$1, sleep_hours=$2, stress_level=$3, waist_cm=$4, meals_per_day=$5, cuisine_preference=$6, session_duration_minutes=$7, health_notes=$8 WHERE id=$9`,
          [intake.fitnessLevel, intake.sleepHours, intake.stressLevel, intake.waistCm ?? null, intake.mealsPerDay, intake.cuisinePreference, intake.sessionDurationMinutes, intake.healthNotes || null, profileId],
        ).catch(() => undefined)
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      } finally { client.release() }
    } else {
      profileId = profileByUser.get(user.id) ?? nextLocalProfileId++
      profileByUser.set(user.id, profileId)
      localDrafts.set(profileId, intake)
      localAssessments.set(profileId, fitnessSummary)
      if (intake.weightKg) {
        const rows = weightHistory.get(user.id) ?? []
        const date = new Date().toISOString().slice(0, 10)
        const next = rows.filter((row) => row.date !== date)
        next.push({ date, weightKg: intake.weightKg })
        weightHistory.set(user.id, next.sort((a, b) => a.date.localeCompare(b.date)).slice(-90))
      }
    }
    return res.status(201).json({ profile: { id: profileId, name: intake.name, goal: intake.goal }, fitnessSummary, planStatus: 'not_generated' })
  } catch (error) {
    console.error('Could not save wellness intake', error)
    const databaseErrorCode = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    const message = ['42703', '42P01'].includes(databaseErrorCode)
      ? 'The database schema is missing a WellnessLoop column or table. Stop the API, apply migrations 001–008 in order in pgAdmin, then restart it.'
      : ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(databaseErrorCode)
        ? 'The API cannot reach PostgreSQL. Start the PostgreSQL service and verify the host, port, and database in your local .env file.'
        : databaseErrorCode === '28P01'
          ? 'PostgreSQL rejected the configured username or password. Update the local .env credentials and restart the API.'
          : databaseErrorCode === '3D000'
            ? 'The configured PostgreSQL database does not exist. Create the database in pgAdmin or correct its name in .env.'
            : 'The intake could not be saved. Check the API terminal for the PostgreSQL error, then confirm migrations 001–008 are applied.'
    return res.status(503).json({ message })
  }
})

app.get('/api/v1/workouts/weekly-split', async (req, res) => {
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view your weekly split.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile first.' })
    const days = buildWeekly5DaySplit({
      fitnessLevel: profile.fitness_level,
      trainingPlace: profile.training_place,
      sessionDurationMinutes: profile.session_duration_minutes,
    })
    return res.json({ days, fitnessLevel: profile.fitness_level ?? 'beginner', trainingPlace: profile.training_place })
  } catch (error) {
    console.error('Could not build weekly split', error)
    return res.status(503).json({ message: 'Weekly workout split is temporarily unavailable.' })
  }
})

app.get('/api/v1/workouts/logs', async (req, res) => {
  const date = String(req.query.date ?? new Date().toISOString().slice(0, 10))
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ message: 'Choose a valid workout-log date.' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to view workout logs.' })
    if (pool) {
      const profile = await loadUserPlanProfile(user)
      if (!profile) return res.status(404).json({ message: 'Complete your profile first.' })
      const result = await pool.query(
        `SELECT id, logged_on::text AS "loggedOn", day_key AS "dayKey", exercise_name AS "exerciseName", sets_completed AS "setsCompleted", reps_target AS "repsTarget", notes, created_at AS "createdAt"
           FROM workout_logs WHERE profile_id = $1 AND logged_on >= ($2::date - INTERVAL '14 days') ORDER BY created_at DESC LIMIT 50`,
        [profile.id, date],
      ).catch(() => ({ rows: [] as WorkoutLogEntry[] }))
      return res.json({ logs: result.rows })
    }
    return res.json({ logs: localWorkoutLogs.get(user.id) ?? [] })
  } catch (error) {
    console.error('Could not load workout logs', error)
    return res.status(503).json({ message: 'Workout logs are temporarily unavailable.' })
  }
})

app.post('/api/v1/workouts/log', async (req, res) => {
  const parsed = z.object({
    dayKey: z.enum(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']),
    exerciseName: z.string().trim().min(1).max(120),
    setsCompleted: z.coerce.number().int().min(1).max(20),
    repsTarget: z.string().trim().min(1).max(40),
    loggedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    notes: z.string().trim().max(240).optional(),
  }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: 'Check exercise name and set count (1–20).' })
  try {
    const user = await currentUser(req)
    if (!user) return res.status(401).json({ message: 'Sign in to log completed sets.' })
    const profile = await loadUserPlanProfile(user)
    if (!profile) return res.status(404).json({ message: 'Complete your profile first.' })
    const loggedOn = parsed.data.loggedOn ?? new Date().toISOString().slice(0, 10)
    const entry: WorkoutLogEntry = {
      id: `wl-${Date.now()}`,
      loggedOn,
      dayKey: parsed.data.dayKey,
      exerciseName: parsed.data.exerciseName,
      setsCompleted: parsed.data.setsCompleted,
      repsTarget: parsed.data.repsTarget,
      notes: parsed.data.notes ?? null,
      createdAt: new Date().toISOString(),
    }
    if (pool) {
      const inserted = await pool.query<{ id: string }>(
        `INSERT INTO workout_logs (user_id, profile_id, logged_on, day_key, exercise_name, sets_completed, reps_target, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
        [user.id, profile.id, loggedOn, parsed.data.dayKey, parsed.data.exerciseName, parsed.data.setsCompleted, parsed.data.repsTarget, parsed.data.notes ?? null],
      ).catch(() => null)
      if (inserted?.rows[0]?.id) entry.id = Number(inserted.rows[0].id)
    }
    const existing = localWorkoutLogs.get(user.id) ?? []
    existing.unshift(entry)
    localWorkoutLogs.set(user.id, existing.slice(0, 100))
    return res.status(201).json({ entry })
  } catch (error) {
    console.error('Could not save workout set log', error)
    return res.status(503).json({ message: 'Could not save this workout log.' })
  }
})

const webDistDir = resolve(repoRoot, 'apps/web/dist')
const webIndexPath = resolve(webDistDir, 'index.html')
if ((process.env.SERVE_STATIC === 'true' || process.env.NODE_ENV === 'production') && existsSync(webIndexPath)) {
  app.use(express.static(webDistDir, { index: false }))
  app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => res.sendFile(webIndexPath))
}

async function ensureSchemaMigrations() {
  if (!pool) return
  try {
    const check = await pool.query<{ exists: string | null }>(`SELECT to_regclass('public.users') AS exists`)
    if (!check.rows[0]?.exists) {
      const migrationsDir = resolve(repoRoot, 'db/migrations')
      if (existsSync(migrationsDir)) {
        const files = readdirSync(migrationsDir).filter((file) => /^\d+_.*\.sql$/i.test(file)).sort()
        for (const file of files) {
          const sql = readFileSync(resolve(migrationsDir, file), 'utf8')
          await pool.query(sql)
        }
      }
    }
    await pool.query(`
      ALTER TABLE profiles
        ADD COLUMN IF NOT EXISTS water_goal_glasses INTEGER NOT NULL DEFAULT 8 CHECK (water_goal_glasses BETWEEN 4 AND 20),
        ADD COLUMN IF NOT EXISTS water_reminder_minutes INTEGER NOT NULL DEFAULT 60 CHECK (water_reminder_minutes IN (0, 30, 45, 60, 90, 120)),
        ADD COLUMN IF NOT EXISTS notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS fitness_level TEXT NOT NULL DEFAULT 'beginner' CHECK (fitness_level IN ('beginner', 'intermediate', 'advanced')),
        ADD COLUMN IF NOT EXISTS sleep_hours TEXT NOT NULL DEFAULT '7_to_8' CHECK (sleep_hours IN ('under_6', '6_to_7', '7_to_8', 'over_8')),
        ADD COLUMN IF NOT EXISTS stress_level SMALLINT NOT NULL DEFAULT 5 CHECK (stress_level BETWEEN 1 AND 10),
        ADD COLUMN IF NOT EXISTS waist_cm NUMERIC(5,1) CHECK (waist_cm IS NULL OR (waist_cm BETWEEN 45 AND 200)),
        ADD COLUMN IF NOT EXISTS meals_per_day SMALLINT NOT NULL DEFAULT 4 CHECK (meals_per_day BETWEEN 3 AND 5),
        ADD COLUMN IF NOT EXISTS cuisine_preference TEXT NOT NULL DEFAULT 'balanced' CHECK (cuisine_preference IN ('balanced', 'indian', 'mediterranean', 'high_protein')),
        ADD COLUMN IF NOT EXISTS session_duration_minutes SMALLINT NOT NULL DEFAULT 45 CHECK (session_duration_minutes BETWEEN 15 AND 120),
        ADD COLUMN IF NOT EXISTS health_notes TEXT;
      CREATE TABLE IF NOT EXISTS workout_logs (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
        profile_id BIGINT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        logged_on DATE NOT NULL DEFAULT CURRENT_DATE,
        day_key TEXT NOT NULL,
        exercise_name TEXT NOT NULL,
        sets_completed INTEGER NOT NULL CHECK (sets_completed BETWEEN 1 AND 20),
        reps_target TEXT NOT NULL,
        notes TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS idx_workout_logs_profile_date ON workout_logs(profile_id, logged_on DESC);
    `)
  } catch (err) {
    console.warn('Auto-migration note (ensure 001-010 applied):', err instanceof Error ? err.message : err)
  }
}

void ensureSchemaMigrations().finally(() => {
  app.listen(port, () => console.log(`WellnessLoop API ready on http://127.0.0.1:${port}`))
})
