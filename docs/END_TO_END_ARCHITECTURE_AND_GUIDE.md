# WellnessLoop — Complete End-to-End Project & Architecture Document

**Version:** v2 (Production-Hardened, Single-Origin Deploy Ready)  
**Repository:** `sandeep85001/wellnessloop`  
**Stack:** React 19 · TypeScript · Vite 8 · Three.js · Node.js / Express 5 · PostgreSQL 16 · Python 3.12 / FastAPI · Gemini Interactions API + RAG · Docker / Render

---

## 1. Executive Summary & System Goals

WellnessLoop is a full-stack wellness, nutrition, hydration, and 3D kinesiology coaching platform designed to turn static health metrics into an actionable daily routine:
- Captures comprehensive user biometrics, dietary constraints, lifestyle recovery markers (`sleep_hours`, `stress_level`, `waist_cm`, `meals_per_day`, `cuisine_preference`, `fitness_level`, `session_duration_minutes`, `health_notes`), and physical movement baselines.
- Estimates adult daily resting and maintenance energy using Mifflin–St Jeor equations paired with strict safety boundaries and allergen-aware meal scaling.
- Generates a **30-Day Progressive Meal & Exercise Plan** across 4 structured weeks with a top-positioned weekly smart grocery checklist and multi-page A4 **PDF Booklet** export (`pdfkit`).
- Visualizes exercise form through an interactive **3D Biomechanics & Kinesiology Rig** (`Trainer3D.tsx`) mapped to a **5-Day Structured Training Split** (+2 active recovery days) with database-persisted **Sets × Reps** logging.
- Tracks daily intake via a **3-Tier Hybrid Food Log** (<2 ms local staples + Open Food Facts + USDA FoodData Central) and **TheMealDB** recipe discovery.
- Monitors daily **Hydration** using an animated wave vessel, Web Audio chime, and Service Worker notifications (`sw.js`).
- Powers a profile-grounded **AI Wellness Coach** combining deterministic **12-topic RAG retrieval**, live database telemetry, red-flag clinical safety guards, and **Gemini (`gemini-4-hydrogen`)** via `@google/genai` `interactions.create`.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    Browser["Browser SPA (React 19 + TypeScript + Three.js + sw.js)"]

    subgraph SingleOrigin["Single HTTPS Origin (Vite Dev Proxy / Nginx / Express Production Static)"]
        WebAssets["Static Assets (apps/web/dist) + /art/* Photography"]
        API["Express 5 API Gateway (services/api/src/server.ts :4000)"]
    end

    subgraph SecurityLayer["API Security Middleware"]
        Headers["Security Headers + x-powered-by disabled + 32kb JSON limit"]
        RateLimit["Fixed-Window IP Rate Limiter (rateLimit.ts)"]
        Auth["scrypt + SHA-256 HttpOnly Session Auth"]
        Zod["Zod 4 Strict Input Validation (validation.ts)"]
    end

    subgraph DomainEngines["Backend Domain Modules"]
        Meal30["mealPlanner.ts & booklet.ts (30-Day Plan + PDFKit)"]
        Split["workouts.ts (5-Day Split Engine)"]
        Foods["foods.ts (Local 42 Staples + Cache)"]
        CoachRAG["rag.ts & coach.ts (12-Topic RAG + Telemetry + Safety Triage)"]
    end

    subgraph ExternalAndData["Persistence & External Services"]
        PG["PostgreSQL 16 (Migrations 001–010 + Auto-Sync)\nFallback: In-Memory Maps"]
        PlannerPy["Python 3.12 FastAPI (:8000)\nSpeed & Pace Calculator"]
        Gemini["Google Gemini API (@google/genai interactions.create)"]
        ExtFoods["Open Food Facts + USDA FoodData Central + TheMealDB"]
    end

    Browser -->|Same-Origin HTTPS + Cookie| WebAssets
    Browser -->|/api/v1/*| API
    API --> SecurityLayer --> DomainEngines
    DomainEngines --> PG
    API -->|Optional 2.5s timeout| PlannerPy
    CoachRAG -->|12s Promise.race| Gemini
    Foods -->|Promise.allSettled 3.5s timeout| ExtFoods
```

---

## 3. Repository & Directory Blueprint

| Path | Role & Responsibility |
| :--- | :--- |
| [package.json](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/package.json) | Root orchestration scripts (`dev`, `build`, `build:web`, `start`), Node `>=22.0.0` engine spec, `--include=dev` production build safety |
| [render.yaml](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/render.yaml) | 1-click Render Blueprint defining free PostgreSQL DB (`wellnessloop-db`) and unified Node Web Service (`wellnessloop`) |
| [docker-compose.yml](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/docker-compose.yml) | Multi-container stack (`postgres`, `planner`, `api`, `web` Nginx proxy) with automatic migration volume mount |
| [Dockerfile.api](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/Dockerfile.api) / [Dockerfile.web](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/Dockerfile.web) | Container images for Express API and Vite → Nginx frontend |
| [apps/web/nginx.conf](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/nginx.conf) | Reverse proxy forwarding `/api/` to `api:4000`, SPA fallback, security headers (`X-Frame-Options`, `nosniff`, etc.) |
| `db/migrations/001`–`010` | Sequential SQL migrations from initial UUID profiles → numeric `BIGINT` keys → auth → nutrition/chat → hydration → lifestyle + workout logs |
| `services/api/src/` | Core Express server, domain logic, RAG/Gemini coach, PDF booklet generator, rate limiter, and Node `tsx --test` suite (28 unit tests) |
| `services/planner/app/main.py` | FastAPI microservice computing aerobic walking speed (`km/h`) and pace (`min/km`) |
| `apps/web/src/` | React 19 UI screens, 3D Three.js biomechanical rig, hydration wave panel, health profile editor, and Mineral Ivory / Sage stylesheet |

---

## 4. End-to-End Frontend Architecture (`apps/web/src/`)

| File | Primary Responsibility |
| :--- | :--- |
| [App.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/App.tsx) | Root state machine switching cleanly between `home`, `auth`, `onboarding`, and `dashboard` (`meal-plan`, `food-log`, `move-habits`, `progress`, `health-profile`, `coach`), managing auth bootstrap (`/api/v1/auth/me`), scroll-to-top, and shared site footers |
| [HomeCoachStudio.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/HomeCoachStudio.tsx) | Lazy-loaded chunk (`HomeCoachStudio`) rendering the 5-day structured split selector (`Mon`–`Sun`), exercise cards with Sets × Reps & rest timers removed, live `+1 Complete Set` database persistence (`/api/v1/workouts/log`), height/weight header telemetry, and `Trainer3D` controls |
| [Trainer3D.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/Trainer3D.tsx) | Custom procedural Three.js skeletal & muscular rig supporting 6 animated exercises (`pushup`, `squat`, `curl`, `pulldown`, `bench`, `kettlebell`), 3 visual rigs (`kai`, `hana`, `ren`), 3 environments (`gym`, `home`, `nature`), target-muscle illumination, and dark-glass corner contrast badges |
| [PlanBookletView.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/PlanBookletView.tsx) | Renders daily scaled meals, Week 1–4 tabs for the 30-day schedule, top-positioned weekly allergy-filtered grocery checklist drawer, TheMealDB recipe explorer, single-sheet print hiding in 30-day view, and direct `/api/v1/plan/booklet.pdf` download |
| [WaterHydrationPanel.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/WaterHydrationPanel.tsx) | Animated hydration progress panel with reminder interval selection (`0, 30, 45, 60, 90, 120` min), Web Audio gentle 528→792 Hz chime (`playGentleChime`), Service Worker notification registration (`apps/web/public/sw.js`), and persistent settings (`PUT /api/v1/hydration/settings`) |
| [HealthProfileEditor.tsx](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/HealthProfileEditor.tsx) | Integrated Dashboard tab replacing external redirects; computes live BMI and Waist-to-Height Ratio, validates via [profileValidation.ts](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/profileValidation.ts), and submits updates cleanly to `POST /api/v1/intakes` |
| [glass.css](file:///c:/Users/SANDDEP/Documents/Codex/2026-12-14/se/wellnessloop/apps/web/src/glass.css) | Unified Mineral Ivory + Sage Emerald visual tokens, accessible button alignment, single-SVG `<select>` chevrons, responsive `.step-list` pills, and cohesive footer styling |

---

## 5. Backend API Surface & Domain Flows (`services/api/src/server.ts`)

### Complete HTTP Endpoint Reference

| Endpoint | Method | Auth | Limiter | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `/api/v1/health` | `GET` | Public | — | Render/Docker readiness check (`{ status: 'ok', service: 'wellnessloop-api' }`) |
| `/api/v1/auth/register` | `POST` | Public | `authLimiter` (15 / 10m) | Creates user with salted `scrypt` password hash and issues `HttpOnly` cookie |
| `/api/v1/auth/login` | `POST` | Public | `authLimiter` (15 / 10m) | Verifies password with `timingSafeEqual` and creates session row in `auth_sessions` |
| `/api/v1/auth/me` | `GET` | Session | — | Restores `{ user, hasProfile }` from `wl_session` cookie |
| `/api/v1/auth/logout` | `POST` | Cookie | — | Deletes `token_hash` from `auth_sessions` and expires `wl_session` |
| `/api/v1/intakes` | `POST` | Session | — | Validates comprehensive health intake, calls Python FastAPI for walk pace, upserts `profiles`, `fitness_assessments`, `weight_entries` |
| `/api/v1/dashboard` | `GET` | Session | — | Loads user profile + latest fitness assessment via SQL `LEFT JOIN LATERAL` |
| `/api/v1/plan` | `GET` | Session | — | Generates daily Mifflin–St Jeor meal plan (`makeMealPlan`) |
| `/api/v1/plan/30-day` | `GET` | Session | — | Generates 4-week progressive meal, workout & grocery plan (`make30DayPlan`) |
| `/api/v1/plan/booklet.pdf` | `GET` | Session | — | Streams multi-page A4 `WellnessLoop_30Day_Booklet.pdf` (`render30DayBookletPdf`) |
| `/api/v1/workouts/weekly-split` | `GET` | Session | — | Returns 7-day / 5-day structured split customized by fitness level, location & duration |
| `/api/v1/workouts/logs` | `GET` | Session | — | Lists past 14 days of completed workout sets (regex-validated `date` parameter) |
| `/api/v1/workouts/log` | `POST` | Session | — | Persists completed exercise sets/reps into `workout_logs` |
| `/api/v1/hydration/settings` | `GET`/`PUT` | Session | — | Reads/updates `water_goal_glasses`, `water_reminder_minutes`, and `notifications_enabled` |
| `/api/v1/foods/search` | `GET` | Public | `lookupLimiter` (60 / 1m) | 3-tier cached food lookup (Local Quick Reference → Open Food Facts + USDA FDC) |
| `/api/v1/food-log` | `GET`/`POST` | Session | — | Fetches daily logged foods & macro sums; logs gram-scaled entries |
| `/api/v1/recipes/discover` & `/:mealId` | `GET` | Public | `lookupLimiter` (60 / 1m) | Cached TheMealDB search, category filtering, and detailed recipe lookup |
| `/api/v1/progress` | `GET` | Session | — | Fetches up to 90 weight entries & 30 daily check-ins |
| `/api/v1/progress/weight` & `/checkin` | `POST` | Session | — | Upserts daily weight and daily habit telemetry (`water_glasses`, `movement_done`, `plan_followed`) |
| `/api/v1/chat/history` & `/api/v1/chat` | `GET`/`POST` | Session | `chatLimiter` (25 / 10m) | Persists messages in `coach_messages`; invokes Gemini + RAG + telemetry coach |

---

## 6. Database Schema & Migration Evolution (`db/migrations/`)

1. **`001_profiles_and_fitness.sql`**: Created `profiles` (initially UUID primary key) and `fitness_assessments`.
2. **`002_numeric_profile_ids.sql`**: Transactional in-place schema upgrade converting `profiles.id` from `UUID` to `BIGINT` (`legacy_uuid` preserved) while re-wiring `fitness_assessments` foreign keys without losing existing rows.
3. **`003_allow_new_numeric_profiles.sql`**: Relaxes `NOT NULL` constraint on `legacy_uuid`.
4. **`004_authentication.sql`**: Adds `users` (case-insensitive unique index on `LOWER(email)`) and `auth_sessions` (`token_hash` CHAR(64) unique + `expires_at`), binding one profile per user via partial unique index `WHERE user_id IS NOT NULL`.
5. **`005_plans_and_progress.sql`**: Adds `formula_sex`, `preferred_foods`, `activity_level`, plus `weight_entries` and `daily_checkins` tables (both with unique `(profile_id, date)` constraints enabling atomic `ON CONFLICT DO UPDATE` upserts).
6. **`006_food_logs.sql`**: Adds `food_logs` storing gram-scaled calories and macros per profile per date.
7. **`007_nutrition_goals.sql`**: Adds `target_weight_kg` (30–300 kg) and `protein_target_g` (20–250 g).
8. **`008_coach_chat.sql`**: Adds `coach_messages` (`user_id`, optional `profile_id`, `role`, `content` 1–4000 chars).
9. **`009_hydration_and_plans.sql`**: Adds `water_goal_glasses` (4–20), `water_reminder_minutes` (`0,30,45,60,90,120`), and `notifications_enabled`.
10. **`010_comprehensive_profile_and_workouts.sql`**: Adds `fitness_level`, `sleep_hours`, `stress_level`, `waist_cm`, `meals_per_day`, `cuisine_preference`, `session_duration_minutes`, `health_notes`, and the `workout_logs` table.
11. **Runtime Auto-Bootstrap (`ensureSchemaMigrations` in `server.ts`)**: Checks `to_regclass('public.users')`; on a blank cloud Postgres instance, automatically executes `001`–`010` sequentially in sorted order and runs `ADD COLUMN IF NOT EXISTS` guards so deployments work without manual pgAdmin execution. If `DATABASE_URL` is absent, all endpoints transparently fall back to typed in-memory `Map` stores.

---

## 7. Security, Privacy & Reliability Engineering

- **Password Storage**: Uses Node's `crypto.scrypt` (`N = 1 << 17 = 131,072`, `r = 8`, `p = 1`, `maxmem = 256 MiB`) with 16-byte random salt per password and constant-time comparison (`timingSafeEqual`).
- **Session Cookies**: `32-byte` `randomBytes` token sent to the browser as `wl_session` (`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=7d`, and `Secure` when `req.secure` or `X-Forwarded-Proto === 'https'` with `app.set('trust proxy', 1)`). Only its SHA-256 hex digest is persisted in PostgreSQL.
- **IDOR Prevention**: Every user-owned route ignores any client-supplied user/profile ID and resolves ownership solely through `currentUser(req)`.
- **Abuse & Quota Protection**: `createRateLimiter` enforces fixed-window per-IP quotas across auth (`15 / 10m`), Gemini AI chat (`25 / 10m`), and food/recipe search (`60 / 1m`), returning HTTP `429` + `Retry-After` and pruning expired buckets above `5,000` keys.
- **Transport & Header Hardening**: Disables `x-powered-by`, enforces `32kb` JSON body limits, and injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy: same-origin` across both Express and Nginx (`apps/web/nginx.conf`).

---

## 8. Scientific Formulas, AI RAG Pipeline & Resilience Boundaries

- **Mifflin–St Jeor Energy Estimate (`mealPlanner.ts`)**: Applied only when `age` is `19–78`, `height_cm`, `weight_kg`, and `formula_sex` are all provided:
  $$\text{Resting kcal} = 10 \cdot w_{\text{kg}} + 6.25 \cdot h_{\text{cm}} - 5 \cdot \text{age} + (+5\text{ male} \mid -161\text{ female})$$
  Multiplied by activity factors (`1.2`, `1.375`, `1.55`, `1.725`). For `support_weight_goal`, applies a gentle 10% deficit capped at `500 kcal`.
- **Serving Scaling & Protein Add-On**: Dish portions clamp scaling multipliers between `0.75×` and `1.35×` against meal-slot target fractions (`25% / 35% / 30% / 10%`). If estimated protein falls short of `protein_target_g` (defaulting to `0.8 g/kg`), the planner selects the lowest-calorie allergen-compliant add-on that closes the gap.
- **Hybrid RAG + Gemini Coach (`rag.ts` & `coach.ts`)**:
  1. **Pre-LLM Clinical Gate**: `isRedFlagSymptom` catches urgent symptoms (`chest pain`, `faint`, `cannot breathe`) before any AI call and immediately tells the member to stop exercising and seek emergency help.
  2. **Deterministic Knowledge Retrieval (`retrieveKnowledge`)**: Tokenizes queries and scores 12 domain knowledge chunks (`tags +4`, `topic +2.5`, `body +1`), returning top-3 evidence chunks.
  3. **Live Telemetry Injection (`buildTelemetrySnapshot`)**: Combines profile metrics, waist-to-height ratio, BMR/maintenance estimates, today's `food_logs` macros, 7-day hydration averages, weight trajectory, and recent conversation history (`slice(-6)`).
  4. **Gemini 4 Invocation**: Calls `ai.interactions.create({ model: 'gemini-4-hydrogen', temperature: 0.4, max_output_tokens: 650, store: false })` raced against a `12,000 ms` timeout; if `GEMINI_API_KEY` is missing, timed out, or errors, seamlessly appends live telemetry and evidence passages onto deterministic rules (`mode: 'rag-fallback'`).

---

## 9. Testing & Deployment Lifecycle

- **Automated Verification**: `services/api` executes **28 tests** (`tsx --test` across `mealPlanner`, `validation`, `coach`, `booklet`, `workouts`, `rateLimit`) covering allergen exclusion, calorie deficit caps, Zod validation errors, RAG telemetry injection, PDF binary magic/generation, 5-day split generation, and `429` rate limiting.
- **Single-Origin Cloud Deployment (`render.yaml`)**: In production (`NODE_ENV=production`, `SERVE_STATIC=true`), `package.json` runs `npm install --include=dev` on both workspaces so `tsc`, `vite`, and `tsx` remain available, builds `apps/web/dist`, and boots `server.ts` to serve both API routes and SPA assets from one HTTPS origin (eliminating cross-site `SameSite` cookie friction).
