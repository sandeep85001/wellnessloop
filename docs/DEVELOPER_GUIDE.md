# WellnessLoop — Complete Developer Blueprint & Step-by-Step Guide

> **Audience:** Written for any developer joining WellnessLoop for the first time. By reading this guide from top to bottom, you will understand the **mind map**, **technical flow map**, **tech stack and languages**, **every page and API connection**, **every database table**, and **step-by-step instructions** to run, debug, extend, and deploy the project.

---

## 1. System Mind Map & High-Level Blueprint

```mermaid
flowchart TD
    WL["WellnessLoop Full-Stack Platform"]
    WL --> FE["Frontend SPA (apps/web)<br/>React 19 · TypeScript 7 · Vite 8 · Three.js · CSS3"]
    WL --> BE["Core API Gateway (services/api)<br/>Node.js · Express 5 · TypeScript 5.9 · Zod 4"]
    WL --> PY["Activity Math Microservice (services/planner)<br/>Python 3.12 · FastAPI · Pydantic v2"]
    WL --> DB["PostgreSQL Database (db/migrations)<br/>SQL Migrations 001 to 008 + In-Memory Fallback"]
    WL --> EXT["External Data Sources<br/>Open Food Facts · USDA FDC · TheMealDB"]

    FE --> FE_L["Public Landing + Loop Simulator (App.tsx)"]
    FE --> FE_A["Sign Up / Sign In + 4-Step Onboarding (App.tsx)"]
    FE --> FE_3D["3D Anime Coach (HomeCoachStudio + Trainer3D)"]
    FE --> FE_UI["Liquid Glass System (glass.css + useGlassTilt.ts)"]

    BE --> BE_AUTH["scrypt Password Hash + SHA-256 Cookie Sessions"]
    BE --> BE_PLAN["Meal & Allergy Planner (mealPlanner.ts)"]
    BE --> BE_CHAT["Profile-Grounded AI Coach (coach.ts)"]
    BE --> BE_FOOD["3-Tier Hybrid Food Index (foods.ts)"]
    BE --> BE_VAL["Strict Zod Schemas (validation.ts)"]
```

---

## 2. Complete Technical Flow Map (End-to-End Request Lifecycle)

```mermaid
flowchart LR
    U["User Browser<br/>http://localhost:5173"] -->|1. Loads React SPA + 13 static /art/*.jpg| V["Vite Dev Server (:5173)<br/>Proxies /api/* -> :4000"]
    V -->|2. HTTP + wl_session cookie| E["Express API (:4000)<br/>services/api/src/server.ts"]
    E -->|3. Validates body/query| Z["Zod Schemas<br/>validation.ts"]
    E -->|4. Reads/verifies SHA-256 token| S["auth_sessions / users"]
    E -->|5. If walk distance & time sent| P["Python FastAPI (:8000)<br/>POST /activity/summary"]
    E -->|6. SQL Transaction / Queries| PG[("PostgreSQL (:5432)<br/>Tables: profiles, food_logs, etc.")]
    E -->|6b. If DATABASE_URL unset| MEM["In-Memory Maps<br/>(Zero-DB Demo Mode)"]
    E -->|7a. Uncommon food search| OFF["Open Food Facts + USDA FDC<br/>(Parallel 3.5s timeout)"]
    E -->|7b. Recipe gallery| MDB["TheMealDB API<br/>(30-min cache)"]
```

### How Data Flows Step-by-Step
1. **Browser Loads**: `index.html` loads `src/main.tsx`, which mounts `<App />`. `App.tsx` calls `GET /api/v1/auth/me` immediately inside a `useEffect` to check whether a valid `wl_session` `HttpOnly` cookie already exists.
2. **Vite Proxy**: In development (`apps/web/vite.config.ts`), any browser request starting with `/api` is transparently forwarded to `http://127.0.0.1:4000` so cookies stay same-origin without CORS headaches.
3. **Authentication Guard**: On protected endpoints, `currentUser(req)` extracts `wl_session` from `req.headers.cookie`, hashes it with **SHA-256**, and checks `auth_sessions` (`expires_at > NOW()`).
4. **Validation**: Every `POST` request passes through **Zod** (`validation.ts` or inline route schemas). Invalid ranges/types immediately return `400 Bad Request` with a user-friendly message.
5. **Business Logic & Microservice Call**:
   - `POST /api/v1/intakes` optionally calls Python FastAPI `POST /activity/summary` (`2.5s` timeout) to compute speed (`km/h`) and pace (`min/km`). If Python is offline, the intake still saves cleanly (`fitnessSummary: null`).
   - `GET /api/v1/plan` runs `makeMealPlan(profile)` (`mealPlanner.ts`) using normalized numeric fields.
   - `POST /api/v1/chat` runs `answerCoach(message, profile)` (`coach.ts`) and persists both the user and assistant messages in `coach_messages`.
   - `GET /api/v1/foods/search` checks the 10-minute cache → checks the 42-item instant `COMMON_FOODS` array (`foods.ts`, `<2 ms`) → queries **Open Food Facts** + **USDA FDC** in parallel (`3.5s` timeout) for specialty items.
6. **Database or In-Memory Fallback**: If `DATABASE_URL` is configured, Express executes parameterized SQL queries (`$1, $2...`) via `pg.Pool`. If `DATABASE_URL` is omitted/empty, Express uses in-memory `Map` stores with identical normalized response shapes.

---

## 3. Tech Stack & Languages Explained

| Layer | Technologies | Languages | Why It Was Chosen |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | React `19.3.1`, Vite `8.4.3`, `oxlint` `1.97.0` | **TypeScript (`~7.0.2`), TSX, CSS3, HTML5** | Fast HMR builds with Vite, strict compile-time safety with TypeScript, zero-runtime-overhead CSS3 liquid glass (`glass.css`) + `requestAnimationFrame` pointer tilt (`useGlassTilt.ts`). |
| **3D Graphics** | Three.js `0.187.0` | **TypeScript + WebGL** | Lightweight programmatic 3D anime characters (`MeshToonMaterial` + inverted-hull `BackSide` ink outlines) with zero heavy external `.glb` model downloads. |
| **Core Backend** | Node.js, Express `5.1.0`, Zod `4.1.12`, `pg` `8.16.3`, `tsx` | **TypeScript (`^5.9.3`)** | Shares domain types cleanly with the frontend, built-in `node:crypto` (`scrypt` + `SHA-256`) avoids native C++ bcrypt build issues, Zod validates every input safely. |
| **Activity Service** | FastAPI `>=0.115`, Uvicorn `>=0.34`, Pydantic | **Python `3.12`** | Clean, self-documenting arithmetic microservice (`/activity/summary`) demonstrating polyglot Node ↔ Python service communication. |
| **Database** | PostgreSQL (`001`–`008` migrations) | **SQL / PL/pgSQL** | Relational integrity (`FOREIGN KEY`, `CHECK`, `UNIQUE`), sequence-backed `BIGINT` IDs, and atomic multi-table transactions. |

---

## 4. Repository Blueprint (Folder by Folder)

```text
wellnessloop/
├── package.json                  # Root orchestration scripts ("npm run dev" runs API + Web)
├── .env.example                  # Template for DATABASE_URL, PLANNER_URL, PORT, FDC_API_KEY
├── README.md                     # Quick-start overview and doc links
├── docs/
│   ├── USER_MANUAL.md            # Complete user manual + formulas + client demo script
│   ├── DEVELOPER_GUIDE.md        # This complete developer blueprint
│   ├── WellnessLoop_User_Manual.docx
│   └── WellnessLoop_Developer_Guide.docx
├── db/migrations/                # 001 through 008 ordered PostgreSQL schema migrations
├── apps/web/                     # React + Vite + Three.js frontend
│   ├── index.html                # HTML shell & page metadata
│   ├── vite.config.ts            # Vite config + /api proxy to http://127.0.0.1:4000
│   ├── public/
│   │   ├── wellness-character.svg
│   │   └── art/*.jpg             # 13 custom editorial food & fitness images
│   └── src/
│       ├── main.tsx              # React entry point
│       ├── App.tsx               # Routing state, Auth, Onboarding, Dashboard, FoodLog, Recipes, Coach, Progress
│       ├── HomeCoachStudio.tsx   # Lazy-loaded 3D Coach Studio controls (Kai/Hana/Ren, 3 scenes, 6 exercises)
│       ├── Trainer3D.tsx         # Three.js WebGL cel-shaded anime character + animated equipment rig
│       ├── useGlassTilt.ts       # RAF-throttled pointer tilt & specular highlight hook
│       ├── App.css               # Base layout, typography, responsive rules, A4 print CSS
│       └── glass.css             # Gen-Z Cobalt/Cyan/Lavender Liquid Glass layer + loaders
└── services/
    ├── api/src/
    │   ├── server.ts             # Express 5 REST server, auth, DB/in-memory persistence, external proxies
    │   ├── validation.ts         # Zod input validation schemas (register, login, intake)
    │   ├── mealPlanner.ts        # Mifflin-St Jeor math, allergy filter, meal scaling, protein top-up
    │   ├── foods.ts              # 42-item Quick Reference Index + Open Food Facts client
    │   ├── coach.ts              # Profile-grounded AI coach intent & safety engine
    │   └── *.test.ts             # 22 unit tests using node:test
    └── planner/app/main.py       # Python FastAPI service (/health, /activity/summary)
```

---

## 5. Step-by-Step Walkthrough for a New Developer

### Step A: First-Time Local Setup (Zero to Running)
1. **Install Prerequisites**: Install **Node.js 24 LTS**, **Python 3.12+**, and **PostgreSQL** (with pgAdmin).
2. **Install JS Dependencies**:
   - From `wellnessloop/`: `npm install`
   - From `wellnessloop/apps/web/`: `npm install`
   - From `wellnessloop/services/api/`: `npm install`
3. **Create & Initialize PostgreSQL**:
   - Open pgAdmin and create a database named `wellnessloop`.
   - Execute `db/migrations/001_profiles_and_fitness.sql` through `008_coach_chat.sql` **in exact numeric order**.
4. **Configure `.env`**:
   - Copy `.env.example` to `.env`.
   - Set `DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/wellnessloop` (or leave `DATABASE_URL` blank to test in zero-DB in-memory mode).
   - Optionally add your free USDA `FDC_API_KEY` (defaults to `DEMO_KEY`).
5. **Setup Python Planner**:
   ```powershell
   py -3.12 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r services/planner/requirements.txt
   python -m uvicorn app.main:app --app-dir services/planner --reload --port 8000
   ```
6. **Start Express API + Vite Frontend**:
   In a second terminal at `wellnessloop/`:
   ```powershell
   npm run dev
   ```
   Open `http://localhost:5173`.

---

### Step B: How Each Page Works (Code & API Connection)

1. **Boot & Session Restore (`App` in `apps/web/src/App.tsx`)**:
   - `ready` starts `false`, showing `<LiquidLoader />`.
   - `useEffect` calls `GET /api/v1/auth/me`.
   - `200` with `hasProfile: true` → calls `loadDashboard()` (`GET /api/v1/dashboard`) and opens `'dashboard'`.
   - `200` with `hasProfile: false` → opens `'onboarding'`.
   - `401` (or offline) → opens `'landing'`.

2. **Public Landing Home Page (`screen === 'landing'`)**:
   - Renders pure client-side React + `glass.css` + static images from `public/art/`.
   - **Auto-Cycling Spotlight**: A `useEffect` advances `activePillar` every `5.5s` until the user manually clicks a pillar (`pillarLocked = true`).
   - **Daily Loop Simulator (`#simulator`)**: Local React state (`simGoal`, `simDiet`, `simDays`) calculates preview dish imagery, protein guide, and 3D track descriptions instantly with zero API calls.

3. **Sign Up & Sign In (`screen === 'signup' | 'signin'`)**:
   - `handleAuthSubmit` posts to `/api/v1/auth/register` or `/api/v1/auth/login`.
   - Server hashes password with `scrypt` (`N=131072, r=8, p=1` + 16-byte random salt) and sets `wl_session` cookie (`HttpOnly; SameSite=Lax; Max-Age=604800`).

4. **4-Step Onboarding (`screen === 'onboarding'`)**:
   - Clicking **Continue** runs `validateCurrentStep()` locally before advancing `step` (`0 → 1 → 2 → 3`).
   - On Step 3 submit, `handleIntakeSubmit` posts to `POST /api/v1/intakes`, shows the completion modal (`result`), and clicking **Continue to my home** reloads `/api/v1/dashboard`.

5. **Dashboard Overview & 3D Anime Coach (`tab === 'overview'`)**:
   - Top-right **User Avatar Picker** reads/writes `wl_user_avatar` in `localStorage`.
   - `HomeCoachStudio` is **code-split** with `React.lazy(() => import('./HomeCoachStudio'))` so Three.js (~570 kB) only downloads when entering the dashboard.
   - Inside `Trainer3D.tsx`:
     - Creates a 3-band `DataTexture` (`[92, 188, 255]`) with `NearestFilter` for `MeshToonMaterial` anime shading.
     - `addOutlined()` wraps every body part, hair spike, ponytail, sneaker, and gym prop with a child `BackSide` dark ink mesh scaled by `1.04–1.08` so anime outlines animate locked to the rig.
     - `rebuildEquipment()` swaps equipment sets (parallettes, 4-post power rack, dumbbell rack, cable tower with dynamic moving weight stack, competition bench, kettlebell stand) and binds handheld barbells/dumbbells/bars directly to hand coordinates (`haL`, `haR`) each animation frame.

6. **Meal Plan & Recipes (`tab === 'meal-plan'`)**:
   - On first entry to `'meal-plan'` or `'food-log'`, `DashboardScreen` fetches `GET /api/v1/plan` once (`planLoaded` guard prevents duplicate fetches).
   - `mealArt(meal.id, meal.slot)` maps each dish ID in `mealCatalog` to its dedicated photo in `/art/*.jpg`.
   - `<RecipeGallery />` debounces search queries (`500 ms`) and calls `GET /api/v1/recipes/discover`, and clicking any card fetches `GET /api/v1/recipes/:mealId` for ingredients & cooking method.
   - `<PrintableMealSheet />` renders hidden on screen and expands cleanly via `@media print` into an A4 PDF sheet.

7. **Food Log (`tab === 'food-log'`, `FoodLogPage`)**:
   - On mount, loads `GET /api/v1/food-log?date=YYYY-MM-DD`.
   - Typing `2+` chars triggers a `180 ms` debounced `GET /api/v1/foods/search?query=...`.
   - Selecting an item reveals the gram calculator (`1–5000 g`), and submitting `POST /api/v1/food-log` saves the scaled nutrients and refreshes today's totals.

8. **Move & Habits + Progress (`tab === 'move-habits' | 'progress'`)**:
   - `GET /api/v1/progress` returns deduplicated `weights` and `checkins` (camelCase in both DB and memory modes).
   - `POST /api/v1/progress/weight` upserts today's weight in `weight_entries` AND updates `profiles.weight_kg` so BMI and meal plans stay synchronized.
   - `POST /api/v1/progress/checkin` upserts today's water glasses (`0–30`), movement flag, and plan-followed flag in `daily_checkins`.

9. **AI Wellness Coach (`tab === 'coach'`, `CoachChat`)**:
   - Loads `GET /api/v1/chat/history` (last 50 rows).
   - Submitting a message calls `POST /api/v1/chat`. Express runs `answerCoach(message, profile)` (`coach.ts`), stores both `user` and `assistant` messages in a single `BEGIN`/`COMMIT` transaction, and returns `{ reply, actions, createdAt }`.

---

### Step C: How to Add a New Feature (Developer Recipe)
Example — adding a **Sleep Hours** field to Daily Check-In:
1. **Database**: Add `009_sleep_hours.sql` in `db/migrations/` (`ALTER TABLE daily_checkins ADD COLUMN sleep_hours NUMERIC(3,1) CHECK (sleep_hours BETWEEN 0 AND 24)`).
2. **Backend Validation**: Update the `z.object(...)` in `POST /api/v1/progress/checkin` (`services/api/src/server.ts`) and add a unit test in `validation.test.ts`.
3. **Backend SQL & Memory**: Update the `INSERT/ON CONFLICT` and `SELECT` alias in `server.ts` (`/api/v1/progress` and `/api/v1/progress/checkin`).
4. **Frontend UI**: Add the field to `ProgressData` and `saveCheckin()` in `apps/web/src/App.tsx`.
5. **Verify**: Run `tsc --noEmit`, `npm test` in `services/api`, and `npm run lint && npm run build` in `apps/web`.

---

## 6. Complete API Reference

### Internal Express Endpoints (`services/api/src/server.ts`, `:4000`)

| Endpoint | Method | Auth | Request | Success Response |
| :--- | :--- | :---: | :--- | :--- |
| `/api/v1/health` | `GET` | No | — | `200` `{ status: "ok", service: "wellnessloop-api" }` |
| `/api/v1/auth/register` | `POST` | No | `{ name, email, password }` | `201` `{ user, hasProfile: false }` + `wl_session` cookie |
| `/api/v1/auth/login` | `POST` | No | `{ email, password }` | `200` `{ user, hasProfile }` + `wl_session` cookie |
| `/api/v1/auth/me` | `GET` | Yes | Cookie | `200` `{ user, hasProfile }` |
| `/api/v1/auth/logout` | `POST` | Opt | Cookie | `204` (revokes session + clears cookie) |
| `/api/v1/intakes` | `POST` | Yes | `intakeSchema` | `201` `{ profile, fitnessSummary, planStatus }` |
| `/api/v1/dashboard` | `GET` | Yes | Cookie | `200` `{ user, profile }` (19 normalized fields) |
| `/api/v1/plan` | `GET` | Yes | Cookie | `200` `{ estimate, weightGoal, protein, meals, movementDays, ... }` |
| `/api/v1/foods/search` | `GET` | No | `?query=...` | `200` `{ items: FoodRecord[], source }` |
| `/api/v1/food-log` | `GET` | Yes | `?date=YYYY-MM-DD` | `200` `{ date, entries, totals, source }` |
| `/api/v1/food-log` | `POST` | Yes | `{ fdcId, amountG, eatenOn? }` | `201` `{ entry, source }` |
| `/api/v1/recipes/discover` | `GET` | No | `?query=&ingredient=&dietStyle=` | `200` `{ items, source, attributionUrl }` |
| `/api/v1/recipes/:mealId` | `GET` | No | 4–12 digit ID | `200` `RecipeDetail` |
| `/api/v1/progress` | `GET` | Yes | Cookie | `200` `{ weights, checkins }` |
| `/api/v1/progress/weight` | `POST` | Yes | `{ weightKg, date? }` | `201` `{ date, weightKg }` |
| `/api/v1/progress/checkin` | `POST` | Yes | `{ date?, waterGlasses, movementDone, planFollowed }` | `201` `{ date, waterGlasses, movementDone, planFollowed }` |
| `/api/v1/chat/history` | `GET` | Yes | Cookie | `200` `{ messages }` |
| `/api/v1/chat` | `POST` | Yes | `{ message }` | `201` `{ reply, actions, createdAt }` |

### Python Planner Endpoints (`services/planner/app/main.py`, `:8000`)
- `GET /health` → `{ "status": "ok", "service": "wellnessloop-planner" }`
- `POST /activity/summary` (`{ distance_km, duration_minutes }`) → `{ averageSpeedKmh, paceMinutesPerKm }`

### External APIs
- **Open Food Facts** (`world.openfoodfacts.org/cgi/search.pl`) — Free global/branded food lookup (no key required).
- **USDA FoodData Central** (`api.nal.usda.gov/fdc/v1`) — Authoritative nutrition search & `/food/:fdcId` lookup (`FDC_API_KEY`).
- **TheMealDB** (`www.themealdb.com/api/json/v1/1`) — Recipe photography, ingredients, and instructions.

---

## 7. Database Schema & Migrations (`001`–`008`)

```mermaid
erDiagram
    users ||--o{ auth_sessions : "has"
    users ||--o| profiles : "owns"
    profiles ||--o{ fitness_assessments : "records"
    profiles ||--o{ weight_entries : "tracks"
    profiles ||--o{ daily_checkins : "logs"
    profiles ||--o{ food_logs : "eats"
    users ||--o{ coach_messages : "chats"
    profiles ||--o{ coach_messages : "contextualizes"
```

1. `001_profiles_and_fitness.sql` — `profiles` & `fitness_assessments` tables with domain `CHECK` constraints.
2. `002_numeric_profile_ids.sql` — Sequence-backed `BIGINT` IDs on `profiles`.
3. `003_allow_new_numeric_profiles.sql` — Sequence default on `profiles.id`.
4. `004_authentication.sql` — `users` & `auth_sessions` (`token_hash CHAR(64)`), unique `profiles.user_id`.
5. `005_plans_and_progress.sql` — `formula_sex`, `preferred_foods`, `activity_level`, `weight_entries`, `daily_checkins`.
6. `006_food_logs.sql` — `food_logs` (`fdc_id`, `amount_g`, scaled macros).
7. `007_nutrition_goals.sql` — `target_weight_kg` & `protein_target_g`.
8. `008_coach_chat.sql` — `coach_messages` persistence.

---

## 8. Troubleshooting & Production Deployment

### Common New-Developer Issues
- **`503` on auth/intake**: Ensure PostgreSQL is running and migrations `001`–`008` were applied in order, OR unset `DATABASE_URL` in `.env` to run in in-memory mode.
- **`fitnessSummary: null` after onboarding**: Check that the Python FastAPI planner (`uvicorn`) is running on port `8000` (`PLANNER_URL`).
- **`pg` `NUMERIC` values returning as strings**: Always wrap DB profile rows with `normalizeProfileRow()` in `server.ts`.

### Production Domain Deployment Checklist
1. Apply `001`–`008` migrations to production PostgreSQL and set `DATABASE_URL`.
2. Build `apps/web/dist` (`npm run build:web`), serve statically behind HTTPS (Nginx/Caddy/Cloudflare), and reverse-proxy `/api/*` to Express (`PORT=4000`). Express has `trust proxy = 1` enabled so `Secure` session cookies activate automatically over HTTPS.
3. Run `uvicorn` (`services/planner`) internally on `127.0.0.1:8000`.
4. Replace `DEMO_KEY` with a personal `FDC_API_KEY` and add `express-rate-limit` on `/api/v1/auth/*` and `/api/v1/chat`.
