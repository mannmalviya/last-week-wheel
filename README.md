# Last Week Wheel 🎡

A spinning wheel for your last week of school. Send friends the link → they add
activities → spin the wheel → it picks one (and removes it so you don't repeat).

The activity list is **shared online** (Upstash Redis), so everyone with the link
sees the same live wheel across their phones/laptops.

## Deploy to Vercel (≈5 minutes)

### 1. Push this folder to GitHub
```bash
cd last-week-wheel
git init && git add -A && git commit -m "Last Week Wheel"
gh repo create last-week-wheel --public --source=. --push   # or create the repo in the GitHub UI
```

### 2. Import into Vercel
- Go to https://vercel.com/new and import the repo.
- Framework preset is auto-detected as **Next.js**. Click **Deploy**.
- (The first deploy works immediately, but the list won't be shared yet — do step 3.)

### 3. Add the shared database (Upstash Redis)
- In your Vercel project → **Storage** tab → **Create Database** → choose
  **Upstash for Redis** (free tier is plenty) → connect it to this project.
- Vercel automatically adds `UPSTASH_REDIS_REST_URL` and
  `UPSTASH_REDIS_REST_TOKEN` to the project's environment variables.

### 4. Redeploy
- Go to **Deployments** → ⋯ on the latest → **Redeploy** (so it picks up the new
  env vars). Done!

Grab the deployment URL (e.g. `https://last-week-wheel.vercel.app`) and send it to
your friends. 🎉

## Run it locally
```bash
npm install
npm run dev      # http://localhost:3000
```
Without Redis env vars it uses an in-memory list (resets on restart, not shared) —
fine for trying it out. To test the real shared storage locally, copy
`.env.local.example` to `.env.local` and paste the values from your Upstash
database (Vercel → Storage → your DB → `.env.local` tab).

## How it works
- `app/page.tsx` — the wheel (HTML canvas) + add form + live list (polls every 4s).
- `app/api/activities/route.ts` — GET / POST / DELETE the shared activity list.
- `lib/store.ts` — Upstash Redis hash, with an in-memory fallback for local dev.
