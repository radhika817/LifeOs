# Deploying LifeOS (Vercel + Render)

This guide deploys:
- **Client (`/client`)** on **Vercel**
- **API (`/server`), BullMQ Worker (`/server/src/worker.js`), AI Service (`/ai-service`), PostgreSQL (`pgvector`), and Redis** on **Render** using [render.yaml](file:///home/radhika/Programming/lifeos/render.yaml).

---

## 1. Prerequisites

1. Push this repository to GitHub (confirm no `.env` files are tracked).
2. Create accounts on [Render](https://render.com) and [Vercel](https://vercel.com).
3. Obtain a `GEMINI_API_KEY` from Google AI Studio.

---

## 2. Deploy Backend & Databases on Render (Blueprint)

1. In Render Dashboard, click **New + → Blueprint** and connect your GitHub repository.
2. Render detects `render.yaml` and creates:
   - `lifeos-db` (PostgreSQL — `001_init.sql` automatically enables `vector` and `pgcrypto`)
   - `lifeos-redis` (Key Value / Redis)
   - `lifeos-ai` (FastAPI web service)
   - `lifeos-api` (Node Express API, runs `npm run migrate` as `preDeployCommand` — demo seed is **not** run)
   - `lifeos-worker` (BullMQ background worker)
3. Set the required manual environment variables when prompted:
   - On `lifeos-ai`: `GEMINI_API_KEY`
   - On `lifeos-api`: `CLIENT_ORIGIN` (set temporarily to `http://localhost:5173`, then update to your Vercel URL in Step 4)
4. Wait for the Blueprint deploy to finish and copy the `lifeos-api` URL (e.g. `https://lifeos-api.onrender.com`).

---

## 3. Deploy Frontend on Vercel

1. In Vercel Dashboard, click **Add New → Project** and import the same GitHub repo.
2. Set **Root Directory** to `client`.
3. Add Environment Variable:
   - `VITE_API_URL` = `https://lifeos-api.onrender.com` (your Render API URL, no trailing slash).
4. Deploy. `client/vercel.json` automatically configures the SPA rewrite so deep links (`/planner`, `/goals`, `/second-brain`) work on refresh.

---

## 4. Connect CORS Origin & Smoke Test

1. Copy your Vercel URL (e.g. `https://lifeos.vercel.app`).
2. In Render → `lifeos-api` → **Environment**, set `CLIENT_ORIGIN` = `https://lifeos.vercel.app` and save (triggers a quick redeploy).
3. Run a smoke test:
   ```bash
   curl https://lifeos-api.onrender.com/api/health/db
   curl https://lifeos-ai.onrender.com/health
   ```
4. Open your Vercel URL, register a new account (passwords require min 8 chars), create a task, refresh the page, and confirm persistence.

---

## 5. Troubleshooting

- **Cold starts**: Render free-tier web services sleep after 15 minutes of inactivity; the first request may take 30–50 seconds.
- **CORS errors**: Verify `CLIENT_ORIGIN` on `lifeos-api` matches your exact Vercel URL (`https://...`, no trailing slash).
- **Migration failures**: Check `lifeos-api` deploy logs; ensure `lifeos-db` supports `pgvector` (if managed Postgres lacks `vector`, enable it or use a pgvector-enabled Postgres add-on).
- **Redis connection**: Confirm `lifeos-redis` is in the same Render region as `lifeos-api` and `lifeos-worker`.

---

## 6. Free-Tier Limits Note

- Render free PostgreSQL databases expire after 30 days unless upgraded; back up important data or upgrade to a paid plan before relying on it long-term.
- Render Background Workers (`lifeos-worker`) require at least the `starter` plan (free tier does not include background workers).
- Gemini API free tier has per-minute and daily rate limits; `AGENT_DAILY_CAP` (default `50`) protects per-user usage.

