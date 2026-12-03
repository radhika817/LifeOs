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
| `npm run install:all` | Install dependencies for root, client, and server |

## API Endpoints

- `GET /api/health` — Returns `{ "status": "ok" }`
