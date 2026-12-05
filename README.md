# LifeOS

A personal AI operating system web app for managing tasks, goals, habits, notes (second brain), calendar, AI assistance, and productivity analytics.

## Tech Stack

- **Frontend (`/client`)**: React 19, TypeScript, Vite, Tailwind CSS, React Router, Lucide Icons, Recharts, Framer Motion
- **Backend (`/server`)**: Node.js, Express, CORS, dotenv, Nodemon

## Project Structure

```text
lifeos/
├── client/                  # React + Vite + TypeScript frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── dashboard/   # AiHeroCard, TaskListCard, GoalsCard, HabitCard, ProductivityCard, IntegrationsCard, CalendarCard
│   │   │   ├── layout/      # AppShell, Sidebar, TopBar
│   │   │   └── ui/          # Card, Button, Badge, ProgressBar, IconButton
│   │   ├── config/          # Navigation routes & items
│   │   ├── data/            # Mock data (mock.ts)
│   │   └── pages/           # DashboardPage & placeholder route pages
│   └── tailwind.config.js
├── server/                  # Express API server
│   ├── index.js             # Entry point with GET /api/health
│   └── .env.example
├── ai-service/              # Python FastAPI AI & embedding service
│   ├── app/main.py          # /health and /embed (Gemini embeddings)
│   ├── requirements.txt
│   └── .env.example
└── package.json             # Root monorepo scripts (concurrently)
```

## Getting Started

1. **Install all dependencies** (root, client, and server):

   ```bash
   npm run install:all
   ```

2. **Configure environment variables** (optional):

   ```bash
   cp server/.env.example server/.env
   ```

3. **Run both client and server in development mode**:

   ```bash
   npm run dev
   ```

   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000`

### Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Run client, server, and Python AI service concurrently |
| `npm run dev:client` | Run Vite dev server only |
| `npm run dev:server` | Run Express server with nodemon |
| `npm run dev:ai` | Run Python FastAPI AI service (`uvicorn` on `:8000`) |
| `npm run build` | Type-check and build `/client` for production |
| `npm run migrate` | Run pending SQL migrations in `/server` |
| `npm run seed` | Seed demo user & sample data into PostgreSQL |
| `npm run embed:backfill` | Embed all notes & memories missing pgvector embeddings |
| `npm run install:all` | Install dependencies for root, client, and server |

## Python AI Service (`/ai-service`)

1. **Create a virtual environment & install dependencies**:

   ```bash
   python3 -m venv ai-service/.venv
   ai-service/.venv/bin/pip install -r ai-service/requirements.txt
   ```

2. **Configure environment variables**:

   ```bash
   cp ai-service/.env.example ai-service/.env
   # Set GEMINI_API_KEY and AI_SERVICE_SECRET in ai-service/.env
   # Ensure AI_SERVICE_SECRET matches server/.env
   ```

   Environment variables:
   - `GEMINI_API_KEY`: Google Gemini API key (never logged or returned)
   - `EMBEDDING_MODEL`: `gemini-embedding-001`
   - `EMBEDDING_DIM`: `1536`
   - `AI_SERVICE_SECRET`: Shared secret required in `X-Service-Secret` header

3. **Run standalone**:

   ```bash
   npm run dev:ai
   ```

## Agent architecture

LifeOS uses a **LangGraph** multi-agent workflow in `/ai-service` with a strict **propose-only safety rule**:

```text
User Message -> [Node /api/agent/chat] (mints 5m internal token)
                        |
                        v
                 [Orchestrator] (classifies intent & extracts params)
                        |
             +----------+----------+
             |                     |
      (plan_day /            (general_chat /
       manage_tasks)          unsupported)
             |                     |
             v                     v
      [Planner Agent]       [General Responder]
   (reads tasks/goals,             |
    proposes actions)             END
             |
             v
         [Composer] -> returns { reply, proposed_action_ids, trace }
             |
             v
   User confirms in UI -> [Node POST /api/agent/actions/:id/confirm]
                          (Zod validates & applies in DB transaction)
```

- Agents **never write directly to PostgreSQL**; they call `POST /internal/agent-actions` using the short-lived internal token to create `pending` rows in `agent_actions`.
- Users review proposed actions in the AI Assistant chat and click **Confirm**, **Confirm all**, or **Reject**.

### AI Assistant & Internal Endpoints
- `POST /api/agent/chat` — Send chat message, run LangGraph, return `{ reply, actions, trace }`
- `GET /api/agent/chat/history` — Fetch recent chat messages
- `GET /api/agent/actions?status=pending` — List proposed agent actions
- `POST /api/agent/actions/:id/confirm` — Validate & apply a pending action in a DB transaction
- `POST /api/agent/actions/confirm-all` — Apply a batch of pending actions in a DB transaction
- `POST /api/agent/actions/:id/reject` — Reject a pending action
- `POST /internal/agent-actions` & `GET /internal/{tasks,goals,habits,dashboard}` — Internal-token-only routes for the Python agents

## Database setup

1. **Start PostgreSQL with pgvector**:

   ```bash
   docker compose up -d
   ```

2. **Copy server environment variables** (if not already present):

   ```bash
   cp server/.env.example server/.env
   ```

3. **Run database migrations**:

   ```bash
   npm run migrate --prefix server
   ```

4. **Seed demo data** (`demo@lifeos.dev` / `demo1234`):

   ```bash
   npm run seed --prefix server
   ```

5. **Verify database connectivity**:

   ```bash
   curl http://localhost:5000/api/health/db
   ```

## API Endpoints

### Health
- `GET /api/health` — Server health check (`{ "status": "ok" }`)
- `GET /api/health/db` — Database connectivity check (`SELECT 1`)

### Auth (`/api/auth`, rate-limited)
- `POST /api/auth/register` — Register user (`name`, `email`, `password`) -> `{ token, user }`
- `POST /api/auth/login` — Sign in (`email`, `password`) -> `{ token, user }`
- `GET /api/auth/me` — Get current authenticated user (Bearer JWT)

### Tasks (`/api/tasks`, protected)
- `GET /api/tasks` — List user tasks (query filters: `date`, `status`, `category`)
- `POST /api/tasks` — Create a task
- `PATCH /api/tasks/:id` — Update a task
- `PATCH /api/tasks/:id/toggle` — Toggle task status (`todo` <-> `done`) and `completed_at`
- `DELETE /api/tasks/:id` — Delete a task

### Goals & Milestones (`/api/goals`, protected)
- `GET /api/goals` — List goals with milestones and computed progress
- `POST /api/goals` — Create a goal
- `PATCH /api/goals/:id` — Update a goal
- `DELETE /api/goals/:id` — Delete a goal
- `POST /api/goals/:id/milestones` — Add a milestone (recomputes goal progress)
- `PATCH /api/goals/:id/milestones/:milestoneId` — Update a milestone (recomputes goal progress)
- `DELETE /api/goals/:id/milestones/:milestoneId` — Delete a milestone (recomputes goal progress)

### Habits (`/api/habits`, protected)
- `GET /api/habits` — List habits with last 7 days of logs, current streak, and success rate
- `POST /api/habits` — Create a habit
- `PATCH /api/habits/:id` — Update a habit
- `DELETE /api/habits/:id` — Delete a habit
- `POST /api/habits/:id/log` — Upsert a habit log for a date

### Dashboard (`/api/dashboard`, protected)
- `GET /api/dashboard` — Aggregated summary (today/tomorrow tasks, top 3 goals, goal stats, 7-day habit summary, weekly productivity stats)

### Analytics (`/api/analytics`, protected)
- `GET /api/analytics?range=week|month` — Tasks, goals, habit consistency breakdown, and rule-based insights

### Second Brain — Notes & Memories (`/api/notes`, `/api/memories`, protected)
- `GET /api/notes` — List notes (filters: `tag`, `q`, `pinned`)
- `GET /api/notes/search?q=...` — Semantic pgvector search with automatic PostgreSQL full-text keyword fallback
- `POST /api/notes` — Create a note (embeds in background)
- `POST /api/notes/from-url` — Save a link note with SSRF protection
- `PATCH /api/notes/:id` — Update a note
- `DELETE /api/notes/:id` — Delete a note
- `GET /api/memories` — List saved memories
- `POST /api/memories` — Save a memory fact/preference (embeds in background)
- `DELETE /api/memories/:id` — Delete a memory
