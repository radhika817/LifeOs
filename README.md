# LifeOS

A personal AI operating system web app for managing tasks, goals, habits, notes (Second Brain), AI planning, background reminders, and productivity analytics.

## Features

- **Dashboard**: Friendly AI Hero mascot with quick prompts, live Morning Briefing, Today (coral) & Tomorrow task cards, Goals overview, 7-day Habit consistency chart, Productivity ring, real scheduled Calendar timeline, and My Notes / Pending Requests shortcuts.
- **Planner (`/planner`)**: List view (`Today`, `Tomorrow`, `Upcoming`, `Overdue`) with quick-add, category filters, priority dots, and 6 AM–11 PM Day Timeline view with scheduled blocks & unscheduled sidebar.
- **Goals (`/goals`)**: OKR stat tiles, active objectives with cyan-to-blue progress bars, expandable milestones with purple-to-pink progress, automatic server-side `at_risk` / `completed` status logic, and AI `"Suggest next steps"`.
- **Habits (`/habits`)**: Daily progress ring, one-tap check-off, 7-day dot rows, 30-day calendar heatmap drawer, and Habit Stacking chains.
- **Second Brain (`/second-brain`)**: Capture notes, markdown preview, autosave drafts, SSRF-protected link saving (`/from-url`), semantic pgvector search with PostgreSQL `tsvector` keyword fallback, and a collapsible Memories panel.
- **AI Assistant (`/ai-assistant`)**: Multi-agent **LangGraph** workflow (Orchestrator, Goal, Planner, Memory, Analysis, Synthesizer) with **propose-then-confirm** safety, per-agent trace chips, and structured weekly reviews.
- **Analytics (`/analytics`)**: Consistency Score (`0–100`), 5-component breakdown, color-coded weekly trend, task area/donut charts, and rule-based insights.
- **Notifications & Settings (`/notifications`, `/settings`)**: BullMQ background jobs (morning briefing, carry-over proposals, reminders, weekly review, daily maintenance), timezone-aware scheduling, quiet hours, AI privacy controls, and Agent Activity audit log.
- **Light, Dark & System Theming**: Semantic CSS variable design system (`[data-theme="light"]` / `[data-theme="dark"]`), zero-flash pre-render theme script, top-bar & Settings segmented switcher (`Light` / `Dark` / `System`), `localStorage` + PostgreSQL (`user_settings.theme`) persistence, theme-aware Recharts charts, and WCAG AA verified contrast in both modes.

## System Architecture

```mermaid
flowchart LR
  Client["React + Vite Client (Vercel)"] -->|HTTPS / JWT| API["Node.js + Express API (Render)"]
  API -->|SQL + pgvector| DB[("PostgreSQL 16 + pgvector")]
  API -->|BullMQ Enqueue| Redis[("Redis 7")]
  Worker["BullMQ Worker Process"] -->|Consume Jobs| Redis
  Worker -->|Read & Propose| DB
  API -->|X-Service-Secret + 5m Internal JWT| AI["Python FastAPI + LangGraph AI Service (Render)"]
  AI -->|Read & Propose Only| API
  AI -->|Embeddings & LLM| Gemini["Google Gemini API"]
```

## Agent Graph & Safety Model

**Core Safety Rule**: AI agents and background jobs **never write directly to user tables**. They read via scoped internal endpoints and write only `pending` rows into `agent_actions`. The user must click **Confirm** in the UI before the Node API applies the change inside a Zod-validated database transaction.

```text
User Message -> [Conversation Memory] -> [Orchestrator] -> [Memory Prefetch]
                                                                   |
                          +--------------------+-------------------+-------------------+
                          v                    v                   v                   v
                    [Goal Agent]        [Memory Agent]      [Analysis Agent]    [General Chat]
                          |                    |                   |                   |
                    (if planner)               |                   |                   |
                          v                    |                   |                   |
                   [Planner Agent]             |                   |                   |
                          +--------------------+-------------------+-------------------+
                                               |
                                               v
                                         [Synthesizer] -> { reply, actions, trace }
```

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod, Recharts, Framer Motion, Lucide Icons
- **Backend**: Node.js, Express, PostgreSQL (`pg` + `pgvector`), Redis (`ioredis` + `bullmq`), JWT, `bcrypt` (cost 12), Helmet (CSP), `express-rate-limit`, Zod
- **AI Service**: Python 3.12+, FastAPI, Uvicorn, LangGraph, LangChain, `google-genai`, Pydantic
- **Testing & CI**: `node --test`, Python `unittest`, Playwright + `@axe-core/playwright`, GitHub Actions

## Local Setup

1. **Start PostgreSQL (`pgvector`) & Redis**:

   ```bash
   docker compose up -d
   ```

2. **Install dependencies**:

   ```bash
   npm run install:all
   python3 -m venv ai-service/.venv
   ai-service/.venv/bin/pip install -r ai-service/requirements.txt
   ```

3. **Configure environment variables**:

   ```bash
   cp server/.env.example server/.env
   cp ai-service/.env.example ai-service/.env
   # Add GEMINI_API_KEY to ai-service/.env for live AI & embeddings
   ```

4. **Run migrations & seed demo data** (`demo@lifeos.dev` / `demo1234`):

   ```bash
   npm run migrate
   npm run seed
   ```

5. **Run all 4 services** (Client `:5173`, API `:5000`, AI `:8000`, Worker):

   ```bash
   npm run dev
   ```

## Environment Variables

| Service | Variable | Description |
| --- | --- | --- |
| `server` | `DATABASE_URL` | PostgreSQL connection string |
| `server` | `REDIS_URL` | Redis connection string (`redis://localhost:6379`) |
| `server` | `JWT_SECRET` | User JWT signing secret (min 32 chars in prod) |
| `server` | `INTERNAL_JWT_SECRET` | Internal agent token secret |
| `server` | `AI_SERVICE_URL` | Python AI service base URL |
| `server` | `AI_SERVICE_SECRET` | Shared secret for `X-Service-Secret` |
| `server` | `CLIENT_ORIGIN` | Allowed CORS origin (e.g. Vercel URL) |
| `server` | `AGENT_DAILY_CAP` | Max AI messages per user per day (default `50`) |
| `ai-service` | `GEMINI_API_KEY` | Google Gemini API key |
| `ai-service` | `LLM_MODEL` | Gemini chat model (default `gemini-2.5-flash`) |
| `ai-service` | `EMBEDDING_MODEL` | Embedding model (`gemini-embedding-001`, dim `1536`) |
| `ai-service` | `AI_SERVICE_SECRET` | Must match `server` |
| `ai-service` | `NODE_API_URL` | Node API URL for internal tool callbacks |
| `client` | `VITE_API_URL` | Backend API URL for production builds |

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Run client, API, AI service, and BullMQ worker |
| `npm run build` | Type-check and build `/client` |
| `npm run migrate` | Apply pending SQL migrations |
| `npm run seed` | Seed demo user (disabled when `NODE_ENV=production`) |
| `npm run embed:backfill` | Backfill pgvector embeddings for notes & memories |
| `npm run test:all` | Run server tests, Python tests, and Playwright E2E |

## Deployment

See [docs/DEPLOYMENT.md](file:///home/radhika/Programming/lifeos/docs/DEPLOYMENT.md) for the step-by-step **Vercel** + **Render Blueprint** (`render.yaml`) deployment guide.

## MCP Server

The `/mcp-server` package exposes LifeOS to MCP clients (**Claude Desktop**, **Antigravity**, **MCP Inspector**) over `stdio` (default) or `StreamableHTTPServerTransport` (`MCP_TRANSPORT=http`).

### Safety Model
- **Read tools** return data wrapped in `<lifeos_data>` delimiters and are marked as untrusted user data.
- **Propose tools** never modify tasks, goals, habits, notes, or memories directly. They create `pending` rows in `agent_actions` (`source = 'mcp'`) that appear with a **`via MCP`** badge in LifeOS for explicit user confirmation.

### Security Notes
- **Token storage**: API tokens use the format `lifeos_` + 32 random base64url bytes. Only the **SHA-256 hash** and 8-character `prefix` are stored in `api_tokens`; the secret is shown once at creation.
- **Scopes**: Tokens support `read` and `propose` scopes. A `read`-only token receives `403` on any `/api/mcp/propose/*` endpoint.
- **Rotation & limits**: Create, inspect (`last_used_at`), and revoke tokens anytime in **Settings → API Tokens & MCP**. Requests are rate-limited per token (`60 req/min`).

### Setup & Claude Desktop Config

```bash
npm install --prefix mcp-server
npm run build --prefix mcp-server
```

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "lifeos": {
      "command": "node",
      "args": ["/path/to/lifeos/mcp-server/dist/src/index.js"],
      "env": {
        "LIFEOS_API_URL": "http://localhost:5000",
        "LIFEOS_API_TOKEN": "lifeos_your_token_here"
      }
    }
  }
}
```

### Exposed Tools, Resources & Prompts

| Tool | Scope | Purpose |
| --- | --- | --- |
| `get_today_summary` | `read` | Today's tasks, tomorrow count, top goals, habit status |
| `list_tasks` | `read` | Filter tasks by date range, status, category, limit |
| `list_goals` | `read` | List goals with milestones and progress |
| `list_habits` | `read` | List habits with streaks and today status |
| `search_notes` | `read` | Semantic note search with keyword fallback |
| `get_note` | `read` | Fetch a single note by ID (capped with `truncated` flag) |
| `list_memories` | `read` | List saved facts and preferences |
| `get_analytics` | `read` | Weekly or monthly analytics & consistency breakdown |
| `get_briefing` | `read` | Cached daily morning briefing |
| `list_pending_actions` | `read` | List pending proposals awaiting confirmation |
| `propose_create_task` | `propose` | Propose creating a task |
| `propose_update_task` | `propose` | Propose updating task fields |
| `propose_reschedule_tasks` | `propose` | Propose rescheduling tasks |
| `propose_complete_task` | `propose` | Propose marking a task complete |
| `propose_create_goal` | `propose` | Propose creating a goal with milestones |
| `propose_log_habit` | `propose` | Propose logging a habit completion |
| `propose_save_note` | `propose` | Propose saving a Second Brain note |
| `propose_save_memory` | `propose` | Propose saving a durable memory |

- **Resources**: `lifeos://today`, `lifeos://goals`, `lifeos://habits`, `lifeos://notes/{id}`
- **Prompts**: `plan_my_day`, `weekly_review`, `break_down_goal`, `study_plan`

## Screenshots

### Light Mode (`docs/screenshots/light/`)
- Desktop: [Dashboard](docs/screenshots/light/dashboard-desktop.png) · [Planner](docs/screenshots/light/planner-desktop.png) · [Goals](docs/screenshots/light/goals-desktop.png) · [Habits](docs/screenshots/light/habits-desktop.png) · [Second Brain](docs/screenshots/light/second-brain-desktop.png) · [AI Assistant](docs/screenshots/light/assistant-desktop.png) · [Analytics](docs/screenshots/light/analytics-desktop.png) · [Settings](docs/screenshots/light/settings-desktop.png)
- Mobile: [Dashboard](docs/screenshots/light/dashboard-mobile.png) · [Planner](docs/screenshots/light/planner-mobile.png)

### Dark Mode (`docs/screenshots/dark/`)
- Desktop: [Dashboard](docs/screenshots/dark/dashboard-desktop.png) · [Planner](docs/screenshots/dark/planner-desktop.png) · [Goals](docs/screenshots/dark/goals-desktop.png) · [Habits](docs/screenshots/dark/habits-desktop.png) · [Second Brain](docs/screenshots/dark/second-brain-desktop.png) · [AI Assistant](docs/screenshots/dark/assistant-desktop.png) · [Analytics](docs/screenshots/dark/analytics-desktop.png) · [Settings](docs/screenshots/dark/settings-desktop.png)
- Mobile: [Dashboard](docs/screenshots/dark/dashboard-mobile.png) · [Planner](docs/screenshots/dark/planner-mobile.png)
