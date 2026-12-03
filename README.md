# LifeOS

Personal AI Operating System web app (tasks, goals, habits, second brain, AI assistant, analytics).

## Structure

- `/client` — React + TypeScript + Vite + Tailwind CSS
- `/server` — Node.js + Express API

## Getting Started

Install all dependencies:

```bash
npm run install:all
```

Run both client and server in development mode:

```bash
npm run dev
```

Or run them individually:

```bash
npm run dev:client   # Vite dev server (http://localhost:5173)
npm run dev:server   # Express API server (http://localhost:5000)
```

## Health Check

`GET http://localhost:5000/api/health` returns:

```json
{ "status": "ok" }
```

