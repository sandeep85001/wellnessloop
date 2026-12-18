# How to Share & Deploy WellnessLoop (Beginner Guide)

Right now WellnessLoop runs on `localhost` (`127.0.0.1`), which means **only your own laptop can open it**. To share it with a friend, client, or connect a real `.com` / `.in` domain, follow either option below.

---

## Is it safe to share with friends and clients?

**Yes — with your `.env` secrets kept private.** Each friend creates their own account and only sees their own data.

Security protections built into the backend & Nginx:
- **Password Security (`scrypt`)**: Passwords are salted with random bytes and hashed using high-cost `scrypt`; raw passwords are never stored.
- **Session Isolation (`HttpOnly` + `SameSite=Lax`)**: Login tokens are random 32-byte keys stored in PostgreSQL as SHA-256 hashes. Browser cookies use `HttpOnly` (hidden from JavaScript) and automatically set `Secure` over HTTPS.
- **Per-User Data Isolation**: Every private endpoint (`/api/v1/dashboard`, `/api/v1/plan`, `/api/v1/chat`, `/api/v1/food-log`, `/api/v1/progress`, `/api/v1/workouts/*`) reads the logged-in user strictly from the session cookie — one user cannot view or modify another user's health data.
- **Rate Limiting (`rateLimit.ts`)**: Protects login/register (15 requests / 10 min per IP), AI Coach `/api/v1/chat` (25 messages / 10 min per IP so nobody burns your Gemini quota), and food/recipe lookups (60 / min per IP).
- **Input Validation & SQL Safety**: Every API input is validated with Zod schemas and checked with regex patterns; all PostgreSQL queries are parameterized.
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `32kb` JSON payload limit, and `x-powered-by` disabled.

### What you must NEVER share
- **Never commit or send your `.env` file** (`DATABASE_URL`, `GEMINI_API_KEY`, `FDC_API_KEY`). `.gitignore` already excludes `.env`.

---

## Option 1 — Quick Live Link for a Friend (Today, Free, While Your PC is On)

If you want to send a real `https://...trycloudflare.com` link to a friend or client right now without buying a server:

1. **Build the production frontend & start the API on one port** (in PowerShell inside `se\wellnessloop`):
   ```powershell
   npm run build:web
   $env:SERVE_STATIC="true"
   npm run start
   ```
   Test locally at `http://127.0.0.1:4000` (both website + API run together on port `4000`).

2. **Open a temporary secure HTTPS tunnel** (install once with `winget install Cloudflare.cloudflared` if needed):
   ```powershell
   cloudflared tunnel --url http://127.0.0.1:4000
   ```
3. Copy the generated `https://<random-words>.trycloudflare.com` link and send it to your friend!
   - Works from any phone or laptop anywhere in the world.
   - Stops automatically the moment you close the terminal (`Ctrl+C`).

---

## Option 2 — 24/7 Cloud Hosting + Custom Domain (Recommended for Client / Real Users)

To keep WellnessLoop online 24/7 even when your laptop is closed, deploy via **GitHub + Render** using the included `render.yaml` Blueprint:

1. **Create an empty repository on GitHub** (e.g. `https://github.com/<your-username>/wellnessloop`).
2. **Push your committed `main` branch** from PowerShell inside `se\wellnessloop`:
   ```powershell
   git remote add origin https://github.com/<your-username>/wellnessloop.git
   git push -u origin main
   ```
3. **Deploy on Render (Zero server setup needed)**:
   - Sign in to [render.com](https://render.com) with GitHub.
   - Click **New + → Blueprint**, select your `wellnessloop` repository, and apply.
   - Render automatically provisions PostgreSQL (`wellnessloop-db`), runs `npm install && npm run build`, starts the server, and auto-initializes tables `001`–`010` on first boot.
   - In Render Dashboard → `wellnessloop` service → **Environment**, paste your `GEMINI_API_KEY` (and optional USDA `FDC_API_KEY`).
4. **Access & Share**:
   - You immediately get a live HTTPS URL like `https://wellnessloop.onrender.com` to share with anyone.
5. **Connect Your Custom Domain** (e.g. `app.yourdomain.com`):
   - In Render Dashboard → **Settings → Custom Domains → Add Custom Domain**.
   - Copy the `CNAME` / `A` DNS record shown by Render into your domain registrar (GoDaddy, Namecheap, Cloudflare, etc.). Render provisions free automatic SSL/HTTPS certificates.
