# WellnessLoop — 100 Mid-to-Advanced Technical Interview & Architecture Q&A

A curated 100-question technical deep-dive covering architecture, security, PostgreSQL schema engineering, nutrition formulas, AI RAG & Gemini Interactions, 3D WebGL biomechanics, frontend UX engineering, and cloud deployment in WellnessLoop.

---

## Section 1: System Architecture & Polyglot Service Boundaries (Q1–Q10)

**Q1. Why does WellnessLoop split activity pacing into a separate Python FastAPI service (`services/planner`) alongside Node.js/Express (`services/api`)?**  
Demonstrates clean polyglot separation of concerns: Express handles I/O-heavy REST routing, cookie auth, SQL transactions, and third-party API aggregation, while FastAPI (`services/planner/app/main.py`) isolates numeric/scientific exercise-math endpoints behind Pydantic strict field bounds (`distance_km > 0 <= 100`, `duration_minutes > 0 <= 1440`) that can scale independently or expand into heavier NumPy/SciPy workloads.

**Q2. How does `POST /api/v1/intakes` remain resilient if the Python FastAPI planner service is down?**  
In `services/api/src/server.ts`, the fetch to `${plannerUrl}/activity/summary` runs inside a `try/catch` guarded by `AbortSignal.timeout(2500)`. If the planner service times out or is offline, `fitnessSummary` stays `null` and the user's intake still persists cleanly in PostgreSQL.

**Q3. Why is single-origin serving (`SERVE_STATIC=true` in Express or Nginx `/api/` proxy) preferred over hosting React and Express on separate subdomains?**  
Session auth uses `HttpOnly; SameSite=Lax` cookies (`wl_session`). Hosting frontend and backend on one origin avoids third-party cookie blocking in modern browsers, removes CORS preflight overhead on every mutation, and keeps `SameSite=Lax` CSRF protection intact automatically.

**Q4. How does the codebase run with zero PostgreSQL setup for instant local demos without duplicating route handlers?**  
`server.ts` branches cleanly on `if (pool)` at the data-access boundary, falling back to typed in-memory `Map` stores (`usersByEmail`, `sessions`, `profileByUser`, `localDrafts`, `localFoodLogs`, `localCoachMessages`, `localWorkoutLogs`) while sharing identical Zod validation, planning, and RAG logic.

**Q5. Why does `server.ts` compute `repoRoot = resolve(__dirname, '../../..')` via `import.meta.url` instead of using `process.cwd()`?**  
Depending on whether a developer starts Express via `npm --prefix services/api run dev`, `npm run start`, Docker, or a workflow runner, `process.cwd()` changes. Resolving relative to `fileURLToPath(import.meta.url)` deterministically locates `.env`, `db/migrations/`, and `apps/web/dist/`.

**Q6. What happens to `HomeCoachStudio` in the Vite production bundle and why?**  
Vite splits `HomeCoachStudio` into a separate ~571 kB chunk (housing Three.js and the biomechanical rig helpers) while keeping the main application entry bundle around ~340 kB, preventing heavy 3D WebGL geometry code from blocking initial landing-page render.

**Q7. Why are nutrition and energy estimates computed on the server (`mealPlanner.ts`) rather than trusted from frontend payloads?**  
Moving calculation to the backend ensures a single authoritative source of truth reused across `/api/v1/plan`, `/api/v1/plan/30-day`, `/api/v1/plan/booklet.pdf`, and `buildTelemetrySnapshot()` for AI RAG prompts—preventing drift between screen display, PDF exports, and LLM numbers.

**Q8. How does Vite handle `/api` calls in local development versus production?**  
During development (`apps/web/vite.config.ts`), `server.proxy['/api']` forwards requests to `http://127.0.0.1:4000`. In Docker production, `apps/web/nginx.conf` proxies `location /api/` to `http://api:4000`. In single-container Render production, Express serves `apps/web/dist` directly for non-`/api/*` paths.

**Q9. What is the role of Express `app.set('trust proxy', 1)`?**  
Behind Render's edge load balancer or Nginx, Node receives plain HTTP internally while TLS terminates at the proxy. Setting `trust proxy` lets Express trust the first `X-Forwarded-For` / `X-Forwarded-Proto` hop so `req.ip` reflects real client IPs for rate limiting and `isSecureCookie()` accurately detects HTTPS.

**Q10. Why does the root `package.json` avoid workspace hoisting surprises in Render?**  
Each service maintains its own explicit `package-lock.json`, and `package.json` orchestrates `npm install --include=dev --prefix services/api && npm install --include=dev --prefix apps/web && npm run build:web`, ensuring deterministic dependency resolution in CI/CD environments even when `NODE_ENV=production` is pre-populated.

---

## Section 2: Authentication, Cryptography & Session Security (Q11–Q20)

**Q11. Why does WellnessLoop choose Node's native `crypto.scrypt` with `N = 1 << 17` instead of fast hashes or default bcrypt cost?**  
`scrypt` is memory-hard (`N=131072, r=8, p=1`, requiring significant RAM per hash), making GPU/ASIC brute-force attacks dramatically more expensive while removing third-party C++ native addon build failures across Windows/Alpine containers.

**Q12. Why must `maxmem: 256 * 1024 * 1024` be passed to `scryptCallback` when `N = 1 << 17`?**  
OpenSSL computes memory roughly as `128 * N * r` bytes (`128 * 131072 * 8 = 128 MiB`), which exceeds Node's default 32 MiB OpenSSL scrypt limit and throws an error unless `maxmem` is explicitly raised.

**Q13. How does `verifyPassword` protect against timing side-channel attacks?**  
It checks buffer byte-length parity first and then runs `crypto.timingSafeEqual(expected, actual)` so response latency does not leak prefix byte matches.

**Q14. Why are session tokens hashed with SHA-256 before inserting into `auth_sessions`?**  
The browser holds the raw 64-hex-character `randomBytes(32)` token in an `HttpOnly` cookie, whereas PostgreSQL stores only `SHA-256(token)`. Even if a database read leak or SQL dump occurred, attackers could not hijack active sessions using the stored hashes.

**Q15. Why is `SHA-256` appropriate for session tokens here even though it is forbidden for passwords?**  
A 256-bit cryptographically random session token has $2^{256}$ entropy (immune to dictionary or brute-force attacks), so fast one-way hashing is safe on every API request without adding 100ms `scrypt` latency per route call.

**Q16. How does `setSessionCookie` automatically adapt between `http://localhost` and `https://yourdomain.com`?**  
`isSecureCookie(req)` checks `req.secure || req.headers['x-forwarded-proto'] === 'https'`. Locally over HTTP it omits `; Secure` so cookies work on localhost, while over HTTPS behind Render/Nginx it enforces `; Secure` automatically.

**Q17. What happens on `POST /api/v1/auth/logout` for revocability?**  
Unlike stateless JWTs (which cannot be invalidated server-side before expiry without blocklists), WellnessLoop hashes the incoming cookie token, deletes the row from `auth_sessions`, and sets `Max-Age=0` on the response cookie.

**Q18. How does email case-insensitivity prevent duplicate accounts like `User@Mail.com` and `user@mail.com`?**  
Both application code (`email.toLowerCase()`) and the PostgreSQL schema (`CREATE UNIQUE INDEX users_email_lower_unique ON public.users (LOWER(email))` in migration `004`) enforce case-insensitive uniqueness, translating Postgres error code `23505` into HTTP `409 Conflict`.

**Q19. Why is `auth_sessions.expires_at` checked directly inside the SQL `JOIN` query in `currentUser()`?**  
Querying `WHERE s.token_hash = $1 AND s.expires_at > NOW()` lets PostgreSQL enforce expiration atomically using server clock truth, preventing stale sessions from authenticating even before periodic cleanup runs.

**Q20. What prevents `wl_session` from being exfiltrated via XSS payloads?**  
Setting the `HttpOnly` flag prevents `document.cookie` JavaScript access, `SameSite=Lax` mitigates cross-site form POST CSRF, and React auto-escapes rendered strings.

---

## Section 3: Security Hardening, Rate Limiting & API Defense (Q21–Q30)

**Q21. Why does `server.ts` attach different rate-limit budgets to `authLimiter`, `chatLimiter`, and `lookupLimiter`?**  
- Auth (`15 / 10 min`): Stops credential stuffing without locking out mistyped passwords.  
- Chat (`25 / 10 min`): Protects metered Gemini API credits from automated spam while permitting rich back-and-forth coaching.  
- Food/recipe lookups (`60 / 1 min`): Accommodates live search typing while throttling upstream USDA/Open Food Facts scraping.

**Q22. How does `rateLimit.ts` prevent an unbounded memory leak under sustained multi-IP traffic?**  
Before checking/inserting keys, if `buckets.size > 5000`, it iterates the `Map` and evicts expired buckets (`bucket.resetAt <= now`), capping long-running process RAM without external Redis dependencies.

**Q23. How does HTTP `429` from `createRateLimiter` help well-behaved clients recover?**  
It computes `Retry-After = Math.max(1, Math.ceil((existing.resetAt - now) / 1000))` and sets the standard `Retry-After` response header alongside a clear JSON message.

**Q24. How is IDOR (Insecure Direct Object Reference) prevented across user data endpoints?**  
Routes like `/api/v1/dashboard`, `/api/v1/plan/booklet.pdf`, `/api/v1/workouts/log`, `/api/v1/food-log`, and `/api/v1/chat` never accept `:userId` or `:profileId` from URL parameters or request bodies; identity derives strictly from `await currentUser(req)`.

**Q25. Why is `express.json({ limit: '32kb' })` configured explicitly?**  
Small JSON caps block payload-flooding denial-of-service attempts where attackers send multi-megabyte JSON trees to exhaust V8 event-loop parsing memory.

**Q26. What specific attack vectors do the Express & Nginx security headers mitigate?**  
- `X-Frame-Options: DENY`: Prevents clickjacking embeds.  
- `X-Content-Type-Options: nosniff`: Blocks MIME-confusion script execution.  
- `Cross-Origin-Opener-Policy: same-origin`: Isolates the browsing context against Spectre-style cross-origin leaks.  
- `Permissions-Policy`: Explicitly disables unneeded hardware APIs (`camera=(), microphone=(), geolocation=()`).

**Q27. Why was regex validation added to `GET /api/v1/workouts/logs?date=`?**  
Postgres casts `$2::date` cleanly inside parameterized queries, so malformed strings (`?date=not-a-date`) don't inject SQL—but they trigger Postgres `22007` invalid-date exceptions. Validating `/^\d{4}-\d{2}-\d{2}$/` upfront turns bad client queries into clean HTTP `400` responses instead of silent fallback logs.

**Q28. How does Zod `optionalNumber(min, max)` safely handle empty HTML `<input>` values?**  
Empty HTML inputs serialize as `""` rather than `undefined`. `Number("")` in JavaScript evaluates to `0`, which would falsely fail `.min(30)` on weight fields! `z.preprocess` intercepts `''`, `undefined`, and `null` and maps them to `undefined` before numeric bounds run.

**Q29. How does `intakeSchema` enforce dependent multi-field business validation?**  
Via a root `.refine(...)` rule checking `hasDistance === hasDuration`: if a user enters walk distance without duration (or vice versa), it attaches the validation error directly to `path: ['walkDistanceKm']` because pace (`min/km`) requires both positive metrics.

**Q30. What is the mandatory security remediation whenever `.env` is accidentally committed to Git history?**  
Overwriting the branch (`git push --force-with-lease`) removes `.env` from the current branch pointer, **but** any secrets previously visible on a remote host (`GEMINI_API_KEY`, DB credentials) must be immediately revoked and regenerated at the provider (Google AI Studio / DB host).

---

## Section 4: PostgreSQL Schema Evolution & Data Integrity (Q31–Q40)

**Q31. How did migration `002_numeric_profile_ids.sql` migrate primary keys from `UUID` to `BIGINT` without breaking existing records?**  
Inside a single transaction, it created `profile_number BIGINT` backed by a new sequence, backfilled `fitness_assessments.profile_number` via `UPDATE ... FROM profiles`, dropped the UUID foreign key/PK constraints, renamed `id -> legacy_uuid` and `profile_number -> id`, and re-established `BIGINT` primary/foreign keys.

**Q32. How does `004_authentication.sql` guarantee one wellness profile per user while preserving pre-auth legacy rows?**  
It uses a **partial unique index**: `CREATE UNIQUE INDEX profiles_one_per_user_unique ON public.profiles(user_id) WHERE user_id IS NOT NULL`, enforcing 1:1 user-to-profile mapping for registered accounts while allowing legacy `NULL` rows.

**Q33. Why does `/api/v1/dashboard` use `LEFT JOIN LATERAL (... ORDER BY recorded_at DESC LIMIT 1) a ON TRUE`?**  
Compared to aggregate subqueries or `DISTINCT ON`, a correlated `LATERAL` subquery leverages the composite index `(profile_id, recorded_at DESC)` to fetch the exact newest fitness assessment row for that user in a single index lookup, returning `NULL` assessment columns if none exist yet.

**Q34. What caused the PostgreSQL `25P02` aborted-transaction pitfall during intake saves, and how was it solved?**  
In PostgreSQL, any failed query inside `BEGIN ... COMMIT` marks the entire transaction aborted (`25P02`), causing all later queries (even ignored ones) to fail. Moving optional newer-column `UPDATE profiles SET fitness_level=...` *after* `await client.query('COMMIT')` ensures a partially migrated schema never rolls back core profile & assessment saves.

**Q35. How does `weight_entries` and `daily_checkins` prevent duplicate rows when a user saves multiple times in one day?**  
Both tables define composite `UNIQUE (profile_id, date_column)` constraints so `INSERT ... ON CONFLICT (...) DO UPDATE SET ...` atomically replaces today's reading idempotently without client-side read-before-write races.

**Q36. Why do `workout_logs` insert `user_id` alongside `profile_id` while querying by `profile_id`?**  
`profile_id` anchors domain ownership across all logs (`food_logs`, `weight_entries`, `workout_logs`), while `user_id REFERENCES users(id) ON DELETE CASCADE` gives clean user-scoped cascade deletion and fast per-user admin audits.

**Q37. How does `normalizeProfileRow` prevent subtle JavaScript type bugs from PostgreSQL `BIGINT` and `NUMERIC` drivers?**  
Node's `pg` driver returns `BIGINT` (`int8`) and `NUMERIC(p,s)` columns as strings (`"72.50"`) to avoid precision loss. Passing rows through `normalizeProfileRow()` converts numeric fields back to native JS `number | null` before serialization and formula math.

**Q38. How does `ensureSchemaMigrations()` boot seamlessly on an empty cloud Postgres (e.g. Render) vs. an upgraded local DB?**  
It checks `SELECT to_regclass('public.users')`. When `null` (blank DB), it reads and runs `db/migrations/001_*.sql`–`010_*.sql` in lexical order. Regardless, it then executes idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` and `CREATE TABLE IF NOT EXISTS` statements for v2 columns.

**Q39. Why are database connection errors classified into explicit Postgres error codes (`42703`, `42P01`, `28P01`, `3D000`, `ECONNREFUSED`)?**  
Surfacing actionable, sanitized diagnostics (missing schema column vs wrong `.env` password vs DB missing vs service stopped) helps operators debug infrastructure immediately without leaking raw stack traces or SQL strings to clients.

**Q40. What transaction boundary protects multi-row AI Coach persistence (`POST /api/v1/chat`)?**  
Both the member prompt and assistant reply are inserted in a single multi-value `INSERT` inside `BEGIN ... COMMIT` (with `ROLLBACK` on error), ensuring a conversation never stores an orphaned user question without its paired assistant response.

---

## Section 5: Nutrition Algorithms, Allergen Logic & PDF Booklet (Q41–Q50)

**Q41. Why does `makeMealPlan()` refuse to calculate a Mifflin–St Jeor target when age is outside 19–78 or `formulaSex` is missing?**  
The original Mifflin–St Jeor regression equations were validated specifically for adults aged 19–78 using binary clinical constants (`+5` vs `-161`). Returning `estimate: null` rather than fabricating guesses upholds transparency and safety boundaries.

**Q42. How is calorie deficit severity controlled for `support_weight_goal`?**  
It applies `maintenanceKcal - Math.min(500, maintenanceKcal * 0.1)`, ensuring larger bodies do not receive overly aggressive deficits exceeding 500 kcal/day while smaller bodies stick safely around a gentle 10% reduction.

**Q43. Why are dish portion multipliers clamped between `0.75` and `1.35` in `mealPlanner.ts`?**  
Unbounded linear scaling against slot budgets (`25% / 35% / 30% / 10%`) could produce absurd servings (e.g. `0.2` idlis or `4` cups of poha). Clamping keeps portions culinary-realistic and relies on protein add-ons to fill remaining gaps.

**Q44. How does the `allergenTerms` dictionary expand simple user inputs like `"dairy"` or `"soy"`?**  
When a user enters `"dairy"`, `allergenTerms` maps it to `['milk', 'yogurt', 'paneer', 'cheese', 'curd']` and scans lowercase `ingredients` before meal selection and protein add-on ranking—preventing `"paneer roti"` from slipping past a `"dairy"` filter.

**Q45. How are `preferred_foods` factored into meal selection without breaking diet style or allergy constraints?**  
Hard constraints (`diet_style === 'vegan'` and allergen exclusion) filter first; only surviving candidates are sorted descending by matching `preferred_foods` keyword count, so preferences never override safety/ethical exclusions.

**Q46. What optimization criterion chooses the `recommendedAddOn` protein booster?**  
When `proteinGapG > 0`, compliant protein add-ons calculate `servings = Math.ceil(proteinGapG / food.proteinG)` and sort ascending by `servings * food.kcal`, recommending the most protein-dense, lowest-calorie option that satisfies the user's diet and allergens.

**Q47. Why does `booklet.ts` combine an expanded 17-item catalog + 4 themed weeks instead of repeating 1 day × 30?**  
Users abandoning a repetitive static plan is a primary dropout driver. `make30DayPlan` rotates slot options using `(dayIndex + weekNumber)` modulo offsets, scales portions toward target kcal, pairs daily workout focus/rest days cleanly, and assigns progressive weekly cues (`Foundation → Aerobic Base → Progressive Strength → Consolidation`).

**Q48. How does `make30DayPlan` synchronize the 5-day training split into the 30-day calendar?**  
Every day index computes `splitIndex = d % 7` against `buildWeekly5DaySplit()`, automatically mapping Days 1–5 (Mon–Fri) to structured strength workouts and Days 6–7 (Sat–Sun) to active recovery across all 4 weeks.

**Q49. Why does `render30DayBookletPdf` buffer `PDFDocument` chunks into a `Promise<Buffer>` before `res.send(pdfBuffer)`?**  
Streaming directly into `res` before finishing `doc.end()` makes async error handling harder once headers flush. Accumulating `data` chunks into a `Buffer` guarantees clean error fallback (`503 JSON`) if PDF rendering fails mid-stream, and sets accurate `Content-Type: application/pdf` + attachment headers.

**Q50. Why did we move the 30-Day Weekly Grocery Checklist (`PlanBookletView.tsx`) above the Week 1–4 schedule and hide Single-Sheet Print in 30-day mode?**  
Users buy groceries *before* cooking a week's meals, so placing the prep toggle at the top mirrors real kitchen workflow, while hiding the 1-day A4 print button in 30-day mode prevents confusion with the full multi-page PDF booklet download.

---

## Section 6: Hybrid Food Search, Caching & Upstream Resilience (Q51–Q60)

**Q51. How does `GET /api/v1/foods/search` achieve sub-2ms latency for common staple foods?**  
Tier 1 runs `searchLocalFoods(query)` over 42 curated USDA-referenced staples (`COMMON_FOODS` in `foods.ts`) using token matching and prefix scoring (`3 / 2 / 1`). If at least 2 matches hit locally, it caches and returns immediately without touching external networks.

**Q52. Why does Tier 2 query Open Food Facts and USDA FoodData Central with `Promise.allSettled` + a 3.5-second `AbortController`?**  
Using `Promise.allSettled` (instead of `Promise.all`) ensures one slow or failing external food API doesn't fail the entire search, while a shared 3.5-second `AbortSignal` caps worst-case request latency and cleans up sockets immediately.

**Q53. How does `server.ts` normalize USDA FoodData Central kilojoule (`kJ`) energy entries?**  
`nutrientValue()` checks `unitName.toLowerCase()`: if energy arrives in kilojoules (`kj`), it divides by `4.184` so mixed Foundation/Branded/OFF entries align consistently on `kcal / 100g`.

**Q54. How are duplicate items avoided when merging Local, USDA, and Open Food Facts search results?**  
`foods.ts` assigns deterministic 900xxx IDs to local staples, parses numeric OFF barcodes cleanly, and `server.ts` merges `[...localMatches, ...usdaItems, ...offItems]` through a `Set<number>` keyed on `fdcId`, capping at 10 results while populating `foodByIdCache`.

**Q55. Why does `POST /api/v1/food-log` re-lookup `getFdcFood(fdcId)` on the server instead of trusting client calorie/macro fields?**  
Accepting only `{ fdcId, amountG, eatenOn }` prevents forged nutrition values and ensures gram-factor scaling (`amountG / 100`) uses verified cache/USDA nutrition data (`proteinG`, `carbohydrateG`, `fatG`).

**Q56. How do the two TTL caches (`foodSearchCache` 10 min, `recipeSearchCache` 30 min) protect upstream rate limits?**  
Repeated keystrokes, identical recipe filter switches, and demo walkthrough clicks hit RAM caches directly, reducing external USDA/TheMealDB traffic dramatically and eliminating UI stutter.

**Q57. How does `/api/v1/recipes/:mealId` prevent SSRF or parameter injection into TheMealDB URLs?**  
`mealId` must strictly match `/^\d{4,12}$/` before constructing the upstream lookup URL, rejecting non-numeric path traversals or arbitrary query parameters with HTTP `400`.

**Q58. How does `/api/v1/recipes/discover` sanitize free-form ingredient filters before calling TheMealDB?**  
It lowercases, strips anything outside `[a-z0-9 _-]`, truncates to 40 characters, URL-encodes spaces as underscores (`filter.php?i=...`), and restricts `dietStyle` to an explicit allowlist (`vegetarian | vegan | pescatarian`).

**Q59. Why does `foods.ts` attach a custom `User-Agent` header on Open Food Facts requests?**  
Open Food Facts policy requests descriptive `User-Agent` headers (`WellnessLoop/1.0`) to distinguish legitimate educational/app traffic from anonymous scrapers that may be rate-blocked.

**Q60. How does `food-log` convert per-100g food nutrients into daily macro totals cleanly?**  
Upon `POST /api/v1/food-log`, `factor = amountG / 100` stores pre-scaled `energy_kcal`, `protein_g`, `carbohydrate_g`, and `fat_g` per logged entry row so `GET /api/v1/food-log` only sums saved rows in SQL/memory without needing repeated external food lookups.

---

## Section 7: AI Coach, RAG Retrieval & Gemini Integration (Q61–Q70)

**Q61. Why does WellnessLoop pair Gemini with an explicit Retrieval-Augmented Generation (`rag.ts`) layer instead of sending plain user questions directly to the LLM?**  
Prompting an LLM alone risks generic advice, hallucinated calorie math, or forgetting user preferences. Retrieving top-3 curated domain passages (`WELLNESS_KNOWLEDGE_BASE`) alongside deterministic `buildTelemetrySnapshot()` anchors every LLM reply in exact app formulas, allergies, and live DB logs.

**Q62. Explain the scoring heuristic inside `retrieveKnowledge(query, topK)` in `rag.ts`.**  
The query is tokenized into lowercase alphanumeric terms (`length >= 2`) and scored per chunk: exact/substring tag match `+4`, topic match `+2.5`, body word match `+1`. Top-`k` positive chunks return; if zero keywords match (e.g. greeting/ambiguous query), it gracefully defaults to foundational energy, hydration, and 30-day structure chunks.

**Q63. Why are red-flag safety checks (`isRedFlagSymptom`) executed *before* checking `GEMINI_API_KEY` or calling the LLM?**  
Clinical urgency (`chest pain`, `faint`, `cannot breathe`, `severe shortness of breath`) cannot tolerate network latency, LLM hallucinations, or soft phrasing. Short-circuiting deterministically before generation guarantees immediate medical triage advice with zero exercise actions.

**Q64. What live telemetry does `POST /api/v1/chat` aggregate in parallel before calling `answerCoachWithGeminiRAG`?**  
`Promise.all` fetches up to 30 weight entries, 7 days of habit check-ins (for 7-day water average), today's logged food items & macro totals (`food_logs`), and the last 6 conversation turns (`coach_messages`) simultaneously.

**Q65. Why does `answerCoachWithGeminiRAG` race `ai.interactions.create` against a 12-second `Promise.race` timeout?**  
External LLM calls can hang under network congestion. A hard 12-second race guarantees the HTTP request never exceeds proxy timeouts (Render/Nginx) and falls back smoothly to `rag-fallback` without leaving the chat UI frozen.

**Q66. Why is `store: false` passed in `ai.interactions.create` alongside a modest `temperature: 0.4`?**  
`store: false` keeps member health context transient on Gemini's stateless inference path while WellnessLoop controls multi-turn history persistence locally in PostgreSQL (`coach_messages`); `temperature: 0.4` balances warm natural tone with faithful numerical adherence.

**Q67. How do `system_instruction` and `inputPrompt` separate rules from mutable user data?**  
`system_instruction` locks behavioral boundaries (cite RAG passages, stay 120–210 words, never fabricate numbers, remind label checks for allergies), whereas `inputPrompt` injects structured sections (`MEMBER LIVE TELEMETRY`, `RETRIEVED WELLNESS KNOWLEDGE`, `RECENT CONVERSATION`, `MEMBER QUESTION`).

**Q68. How does offline/missing-key fallback (`rag-fallback`) still deliver personalized value?**  
Even without a valid `GEMINI_API_KEY`, `coach.ts` computes deterministic regex-matched replies grounded in `makeMealPlan(profile)` + `buildWeekly5DaySplit()` and appends today's logged calories/protein, latest water check-in, and the top retrieved RAG evidence passage (`mode: 'rag-fallback'`).

**Q69. What happens when a user sends a multi-intent prompt like `"show my workout split and protein target"`?**  
Deterministic routing evaluates intent combinations (`wantsSplit && wantsProtein`) and renders both today's structured split day/sets/reps and the personalized protein gram gap + allergen-safe add-on together.

**Q70. How do `deriveContextualActions` turn plain-text AI answers into clickable in-app navigation buttons?**  
Inspecting keywords in the user's question (`meal/booklet/protein`, `food/macro`, `water/workout/3d`, `bmi/weight`) attaches up to 3 typed `CoachAction` pills (`{ label, tab }`) so the user can jump straight from coach advice into the relevant Dashboard tab in one click.

---

## Section 8: 3D WebGL Biomechanics Rig & 5-Day Training Split (Q71–Q80)

**Q71. Why was the earlier cartoon/anime trainer replaced with a biomechanical/kinesiology mannequin in `Trainer3D.tsx`?**  
Client feedback flagged the cel-shaded toy character as insufficiently credible for serious fitness guidance. Replacing it with an articulated proportional anatomical rig highlighting active muscle groups (`muscleActive` emissive color per exercise) aligns visual presentation with clinical biomechanics.

**Q72. How does `buildWeekly5DaySplit` personalize workout volume without duplicating separate plans per location?**  
One declarative structure maps Mon–Fri splits (**Chest & Triceps**, **Back & Biceps**, **Legs & Glutes**, **Abs/Core & Shoulders**, **Arms & Conditioning**) + Sat/Sun active recovery, parameterizing `sets` by `fitnessLevel` (`beginner` vs `intermediate/advanced`), `demoId` / exercise variants by `trainingPlace` (`gym` vs `home`), and including `homeAlternative` on every movement.

**Q73. How do completed sets persist and hydrate across refreshes?**  
Clicking `+1 Complete Set` posts `{ dayKey, exerciseName, setsCompleted, repsTarget }` to `POST /api/v1/workouts/log` (`workout_logs` table), and mounting `HomeCoachStudio` fetches `/api/v1/workouts/logs` covering the past 14 days so progress counters survive reloads.

**Q74. Why were Height/Weight telemetry and dark gradient chips refactored out of the 3D `<canvas>` corners?**  
HTML text overlaid directly over variable Three.js stage backgrounds caused low contrast and unreadable numeric overlaps. Moving biometrics to the header bar and wrapping canvas corner chips in dark translucent badges ensures >4.5:1 contrast across `kai`, `hana` (light daylight), and `ren` themes.

**Q75. How does `Trainer3D.tsx` keep Three.js GPU memory clean across React tab switches?**  
Because `HomeCoachStudio` unmounts when switching tabs, `Trainer3D`'s `useEffect` cleanup function must cancel `requestAnimationFrame`, remove resize listeners, traverse scene geometries/materials to call `.dispose()`, and dispose `WebGLRenderer` to prevent WebGL context exhaustion.

**Q76. How does exercise switching (`pushup`, `squat`, `curl`, `pulldown`, `bench`, `kettlebell`) sync stage props with skeletal kinematics?**  
Changing the selected exercise updates both the procedural joint rotation keyframes in the animation loop (elbow/shoulder/hip/knee angles via phase sine functions) and equipment visibility/highlight targets (e.g., bench + barbell vs lat cable bar vs dumbbell vs kettlebell).

**Q77. Why was the workout countdown timer removed in v2?**  
User workflow testing showed that keeping users pinned to a live countdown timer interfered with browsing exercises across Monday–Friday splits and tracking actual sets. Focusing purely on **Sets × Reps**, rest guidance, and `+1 Complete Set` tracking better matches real gym/home logging.

**Q78. Why should Three.js components receive props cleanly rather than fetching user profiles internally?**  
`Trainer3D` accepts lightweight primitives (`exercise`, `environment`, `avatar`), keeping the 3D renderer pure, instantaneously reactive on exercise clicks, and decoupled from network state or auth cookies.

**Q79. What are the 3 visual studio themes (`STUDIO_THEMES`) in `Trainer3D.tsx` and why include `Mineral Daylight` (`hana`) alongside dark labs?**  
Offering `kai` (`CLINICAL EMERALD LAB`), `hana` (`MINERAL DAYLIGHT RIG` matching the light Mineral Ivory app theme), and `ren` (`NOCTURNE KINESIOLOGY`) supports bright ambient rooms as well as high-contrast dark studio demos.

**Q80. How can the ~571 kB `HomeCoachStudio` Vite bundle size warning be reduced further in future scaling?**  
By importing named Three.js tree-shakeable modules (`Scene`, `PerspectiveCamera`, `WebGLRenderer`, etc.) or deferring `import('./HomeCoachStudio')` dynamically until the `move-habits` tab is actually clicked.

---

## Section 9: Hydration Notifications, Health Profile & CSS Engineering (Q81–Q90)

**Q81. How does `WaterHydrationPanel.tsx` alert users on reminder intervals even when backgrounded?**  
When enabled, it stores interval preferences (`waterGoalGlasses`, `waterReminderMinutes`, `notificationsEnabled`) via `PUT /api/v1/hydration/settings`, requests `Notification.requestPermission()`, registers the Service Worker (`apps/web/public/sw.js`) for reliable system notifications, and plays a gentle non-intrusive 528→792 Hz Web Audio oscillator chime (`playGentleChime`) when active.

**Q82. Why does `playGentleChime()` wrap `AudioContext` inside a silent `try/catch`?**  
Browsers enforce strict autoplay policies blocking `AudioContext` creation until a user gesture has occurred on the page; swallowing blocked audio errors avoids uncaught promise rejections while letting visual UI and notifications still fire.

**Q83. How does `HealthProfileEditor.tsx` compute real-time metabolic screening feedback before saving?**  
While editing `heightCm`, `weightKg`, and `waistCm`, it derives live BMI ($\text{kg}/\text{m}^2$) and **Waist-to-Height Ratio** ($\text{waist}_{\text{cm}} / \text{height}_{\text{cm}}$) immediately on screen and validates field bounds via `validateDraftFields(draft)` before posting to `POST /api/v1/intakes`.

**Q84. Why was the standalone onboarding/check-in redirect replaced by an integrated `Health Profile` Dashboard tab?**  
Jumping an authenticated user out of the Dashboard shell back to an onboarding screen broke navigation continuity and visual consistency. An inline tab keeps the header, footer, and Dashboard navigation intact while sharing the exact same `intakeSchema` persistence path.

**Q85. What caused duplicate arrows on `<select>` elements across browsers and how was it fixed in `glass.css`?**  
Rendering a custom background SVG chevron without resetting native browser chrome (`appearance: none; -webkit-appearance: none; -moz-appearance: none; background-repeat: no-repeat`) showed both OS native dropdown arrows and custom SVGs. Disabling native appearance + unifying background-position fixes alignment cleanly across Windows/macOS.

**Q86. Why did switching tabs at long page scroll heights feel jarring until scroll-to-top was added?**  
Long views like the 30-day booklet leave `window.scrollY` deep down the document; switching to a shorter tab (`Health Profile` or `Coach`) kept the viewport stranded at the bottom footer. Triggering `window.scrollTo({ top: 0, behavior: 'instant' })` on both `screen` and `tab` state transitions guarantees clean top-of-page arrival.

**Q87. Why do `<a>` elements styled as `.btn-primary` or `.btn-secondary` require explicit `display: inline-flex; align-items: center; justify-content: center; text-decoration: none`?**  
Browser user-agent stylesheets treat `<a>` as `display: inline` with underline decoration by default, causing padding misalignment and unwanted underlines next to native `<button>` elements. Explicit flex alignment unifies link CTAs and button CTAs pixel-for-pixel.

**Q88. How did responsive flex wrapping fix `.step-list` header pills on mobile/tablet widths?**  
Fixed horizontal rows overflowed or clipped step numbers below ~760px width. Allowing `flex-wrap: wrap` with balanced `gap` and compact padding lets onboarding step badges flow into two clean centered rows on narrow viewports.

**Q89. Why was excessive frosted blur/rainbow glow toned down to Mineral Ivory & Sage Emerald?**  
Heavy stacked `backdrop-filter: blur()` layers across large DOM cards caused GPU repaint lag during typing/scrolling (especially inside interactive meal selection) and felt visually noisy in client review. Lightweight subtle translucency + calm `#f6f8f5` / `#1b4332` palette improves both FPS and professional trust.

**Q90. How do `apps/web/public/art/*.jpg` local editorial assets improve reliability over remote image URLs?**  
Serving curated meal, nature, and modern gym photography locally from Vite's static `public/art/` directory guarantees zero hotlink failures, zero mixed-content blocks, deterministic aspect-ratio cropping (`aspect-ratio` + `object-fit: cover`), and instant CDN/Nginx caching.

---

## Section 10: DevOps, Docker, Render Blueprint & Production Ops (Q91–Q100)

**Q91. What subtle Render build failure happens when `NODE_ENV=production` is declared in `render.yaml`, and how does `package.json` solve it?**  
Render injects environment variables (including `NODE_ENV=production`) *during* the build step. Standard `npm install` skips `devDependencies` (`vite`, `typescript`, `@vitejs/plugin-react`, `tsx`), causing `tsc -b && vite build` and `npm start` (`tsx`) to fail! Passing `--include=dev` on subpackage installs in `package.json` ensures build tools and `tsx` always install cleanly.

**Q92. Why does `render.yaml` define `healthCheckPath: /api/v1/health`?**  
Render performs zero-downtime blue/green cutovers only after HTTP `200` succeeds on `healthCheckPath`. Returning `{ status: 'ok' }` from `/api/v1/health` without touching external APIs ensures fast, reliable readiness probing.

**Q93. Why does `pool` in `server.ts` conditionally set `ssl: { rejectUnauthorized: false }` via `DATABASE_SSL === 'true'`?**  
Local Docker Compose Postgres runs over an internal private container network without TLS, whereas managed cloud Postgres providers (Render, Supabase, Neon) mandate SSL/TLS connections (`DATABASE_SSL=true` in `render.yaml`).

**Q94. How does `docker-compose.yml` ensure the API does not crash racing PostgreSQL startup?**  
The `postgres` service defines a `pg_isready` `healthcheck`, and the `api` service sets `depends_on: postgres: condition: service_healthy`, holding Node startup until PostgreSQL accepts TCP connections and initializes `./db/migrations`.

**Q95. Explain what happens to `/api/...` traffic in `apps/web/nginx.conf`.**  
Nginx matches `location /api/` with `proxy_pass http://api:4000`, preserves `Host`, `X-Real-IP`, `X-Forwarded-For`, and `X-Forwarded-Proto` headers (essential for `rateLimit` and `Secure` cookies), while `location /` falls back via `try_files $uri $uri/ /index.html` so SPA refreshes never return Nginx 404.

**Q96. How does temporary Cloudflare Tunnel sharing (`cloudflared tunnel --url http://127.0.0.1:4000`) work without touching router port-forwarding?**  
`cloudflared` opens an outbound encrypted tunnel from localhost port `4000` to Cloudflare's edge and generates an ephemeral `https://*.trycloudflare.com` hostname. Combined with `$env:SERVE_STATIC="true"`, friends can test the full app globally over HTTPS while your local machine stays on.

**Q97. Why must `.gitignore` always exclude `.env`, `node_modules/`, `.venv/`, and `apps/web/dist/` before pushing to GitHub?**  
`.env` holds private API/DB secrets, `node_modules`/`.venv` inflate repos to tens of thousands of OS-specific binaries (breaking cross-OS Linux Docker/Render installs), and `dist/` should always be freshly compiled from source during deployment.

**Q98. If a developer accidentally commits `.env` and `node_modules/` onto a branch (`git reset` scenario), how do you restore tracked source files *without* deleting `.env` or local `node_modules` from disk?**  
Do **not** run `git reset --hard <old_commit>` directly if `.env` is tracked in `HEAD` (Git would erase `.env` from disk!). Instead run `git reset --mixed <clean_commit>` (keeps working tree files intact as untracked) followed by `git checkout -- .` (restores tracked source files + `.gitignore`), then verify `git status --short` is clean before `git push --force-with-lease`.

**Q99. What happens if two Render services are deployed separately (`Static Site` + `Web Service`) instead of one `SERVE_STATIC=true` Web Service?**  
A static site on `a.onrender.com` calling an API on `b.onrender.com` becomes cross-site: `Set-Cookie: wl_session; SameSite=Lax` from `fetch()` would be ignored or stripped by strict browser third-party cookie rules unless CORS allowlists and `SameSite=None; Secure` were specially configured. Single-origin Express serving prevents the problem entirely.

**Q100. How would you horizontally scale WellnessLoop past a single Render/Docker node when user concurrency grows?**  
1. Replace the in-memory `Map` in `rateLimit.ts` with a shared **Redis** token bucket so multiple API replicas share identical rate-limit counters.  
2. Add connection pooling (`PgBouncer`) ahead of PostgreSQL.  
3. Move `pdfkit` booklet rendering or scheduled reminders onto an asynchronous background queue (BullMQ / worker) so CPU-bound PDF generation never blocks interactive Express event-loop requests.  
4. Add automated `auth_sessions` cleanup cron (`DELETE FROM auth_sessions WHERE expires_at < NOW()`) and observability telemetry (structured JSON logs + latency percentiles).
