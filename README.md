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
| `npm run dev` | Run client and server concurrently |
| `npm run dev:client` | Run Vite dev server only |
| `npm run dev:server` | Run Express server with nodemon |
| `npm run build` | Type-check and build `/client` for production |
| `npm run migrate` | Run pending SQL migrations in `/server` |
| `npm run seed` | Seed demo user & sample data into PostgreSQL |
| `npm run install:all` | Install dependencies for root, client, and server |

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
