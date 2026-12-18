# WellnessLoop

A full-stack wellness planning, nutrition tracking, hydration reminder, and 3D kinesiology coaching web application. WellnessLoop combines evidence-based nutrition and biometric estimation with a **3D Biomechanics & 5-Day Split Trainer**, **30-Day Meal & Workout Booklet with PDF export**, **3D Hydration Wave Vessel & Browser Reminders**, **integrated Health Profile tracking**, and a **Gemini + RAG AI Wellness Coach** inside a calm Mineral Ivory & Sage Emerald UI.

## Documentation

- **[Complete User Manual (Markdown)](docs/USER_MANUAL.md)** · **[Word Edition (.docx)](docs/WellnessLoop_User_Manual.docx)** — Full walkthrough of every screen, client demo script, visual flow diagrams, and exact formulas (Mifflin–St Jeor BMR, meal scaling, protein top-ups, BMI, speed/pace, and consistency tracking).
- **[Developer Blueprint & Step-by-Step Guide (Markdown)](docs/DEVELOPER_GUIDE.md)** · **[Word Edition (.docx)](docs/WellnessLoop_Developer_Guide.docx)** — New-developer onboarding guide with visual System Mind Map, End-to-End Technical Flow Map, Page-to-API Map, PostgreSQL ER Diagram, tech stack & languages by page, internal/external API contracts, and deployment checklist.

## Stack

- **Frontend (`apps/web`)**: React 19, TypeScript, Vite, Three.js (`Trainer3D` articulated biomechanical rig), CSS3 Mineral Ivory & Sage theme
- **Backend API (`services/api`)**: Node.js, Express 5, TypeScript, Zod 4, `pg`, `pdfkit`, `@google/genai`, `scrypt` + SHA-256 `HttpOnly` sessions
- **Activity Service (`services/planner`)**: Python 3.12, FastAPI, Uvicorn, Pydantic
- **Database (`db/migrations`)**: PostgreSQL (`001_profiles_and_fitness.sql` through `010_comprehensive_profile_and_workouts.sql`) with automatic startup schema sync and in-memory fallback for zero-DB local demos
- **Food & Recipe APIs**: Local Quick Reference Index + Open Food Facts + USDA FoodData Central + TheMealDB

## Local setup

1. Install Node.js 24 LTS, Python 3.12+, and PostgreSQL with pgAdmin.
2. From this repository root, install JavaScript dependencies: `npm install`.
3. Create a Python environment and install planner dependencies:

   ```powershell
   py -3.12 -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r services/planner/requirements.txt
   ```

4. Create a local database named `wellnessloop` in pgAdmin (API startup also runs idempotent `001`–`010` schema sync automatically, or apply `db/migrations/001_*.sql`–`010_*.sql` in numeric order).
5. Copy `.env.example` to `.env`, then set `DATABASE_URL`, `GEMINI_API_KEY`, and your free USDA `FDC_API_KEY`. Never commit `.env`.
6. Start the Python service in one terminal:

   ```powershell
   .\.venv\Scripts\Activate.ps1
   python -m uvicorn app.main:app --app-dir services/planner --reload --port 8000
   ```

7. Start the React and Express services from another terminal:

   ```powershell
   npm run dev
   ```

The Vite development server proxies `/api` requests to Express (`http://127.0.0.1:4000`). If `DATABASE_URL` is unset, Express runs in memory for local UI exploration and demos.

## Production & Domain Deployment (Docker Compose)

1. Ensure `.env` has production values for `DATABASE_URL` (or compose Postgres defaults), `GEMINI_API_KEY`, `SESSION_SECRET`, and `PORT=4000`.
2. Build and start the full stack (`postgres`, `api`, and `web` Nginx reverse proxy):

   ```bash
   docker compose up --build -d
   ```

3. Point your custom domain DNS `A`/`CNAME` record to your server's public IP and place TLS termination (Caddy, Nginx + Certbot, or Cloudflare Tunnel) in front of port `80` (`apps/web/nginx.conf` proxies `/api/*` to the API container).

## Key Features

- **Streamlined Home & Interactive Loop Simulator**: Editorial wellness overview featuring curated nature and modern gym studio photography plus an interactive Daily Loop Simulator.
- **Auth & Integrated Health Profile**: Email/password sign-up/sign-in with `scrypt` hashing, revocable `HttpOnly` sessions, 4-step intake, and an integrated Health Profile tab capturing biometrics (waist, BMI, waist-to-height ratio), sleep, stress, cuisine preference, meals/day, and session duration.
- **3D Biomechanics Lab & 5-Day Split (`Trainer3D`)**: Anatomical 3D kinesiology mannequin with glowing target muscle activation, full Mon–Fri structured training split + Sat/Sun active recovery, Sets × Reps prescription, and persistent `+1 Complete Set` database logging.
- **30-Day Meal Plan & PDF Booklet**: Mifflin–St Jeor energy estimate, top prep-before-week grocery checklist toggle, Week 1–4 schedules, protein top-ups, TheMealDB discovery, and multi-page A4 PDF Booklet download (`/api/v1/plan/booklet.pdf`).
- **3D Water Hydration & Reminders**: Animated 3D wave vessel (`WaterHydrationPanel`), intake logging, custom reminder intervals, and Service Worker browser notifications (`apps/web/public/sw.js`).
- **RAG-Grounded Gemini Coach & Hybrid Food Log**: Profile-grounded Gemini Interactions API + 12-topic Wellness RAG fallback, plus fast local food search merged with Open Food Facts and USDA FoodData Central.
