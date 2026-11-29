# TaskFlow — Task and Time Tracking App

A full-stack task management, real-time time tracking, and daily productivity summary web application built with Node.js, Express, TypeScript, React, and SQLite/PostgreSQL.

---

## Live Demo & Test Credentials

- **Live Demo Link:** _Add your deployed URL here after pushing to Render / Railway / Fly.io (e.g. `https://taskflow-app.onrender.com`)_
- **Working Auth:** Cookie-based (`HttpOnly`) & Bearer JWT authentication with strict per-user resource ownership checks.
- **Test / Demo Credentials:**
  - **Email:** `demo@taskflow.app`
  - **Password:** `DemoPass123!`

> A "Demo Login" button is also available directly on the sign-in screen when `SEED_DEMO_USER=true` (enabled by default).

---

## Key Features

- **Secure Authentication:** Sign up, log in, and log out with `bcryptjs` password hashing and `HttpOnly` JWT cookies (plus `Authorization: Bearer <token>` support). Every task and time-log endpoint enforces user ownership.
- **Natural-Language Task Capture + AI Structuring:** Type brief notes like `"follow up with designer"` and click **AI Enhance** (or auto-enhance on save) to generate a clearer title (`"Follow up with UI Designer"`) and structured description. Uses Gemini (`GEMINI_API_KEY`) or OpenAI (`OPENAI_API_KEY`) when configured, with a built-in deterministic smart-NLP fallback so it works out of the box with zero API keys.
- **Full Task Management:** Create, search, filter by status (`Pending`, `In Progress`, `Completed`), edit title/description/status, and delete tasks.
- **Real-Time Time Tracking:** One-click **Start** and **Stop** buttons on every task, live ticking `HH:MM:SS` elapsed clock, persistent **Tracking Now** top banner, automatic switching (starting a new timer cleanly stops any previously running timer), and total tracked duration per task.
- **Time Logs History:** View all tracked work sessions across tasks, filter by task or date, add manual time entries, and delete logs.
- **Daily Productivity Summary:** Current-day dashboard (timezone-aware) showing Total Time Tracked, Tasks Worked On, Completed Tasks, and remaining In Progress / Pending tasks with a visual time breakdown.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js (v22+), Express, TypeScript, Zod validation, Helmet, CORS, JWT (`jsonwebtoken`), `bcryptjs`
- **Database:** Zero-config SQLite (`node:sqlite`) for local development & tests, with seamless PostgreSQL (`pg`) support via `DATABASE_URL` in production
- **Testing:** Node.js built-in test runner (`node:test`) + `supertest`

---

## Project Structure

```text
task-time-tracker/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loading & validation
│   │   ├── controllers/     # HTTP request/response handlers
│   │   ├── db/              # Unified SQLite/Postgres client, schema, demo seed
│   │   ├── middleware/      # Auth guard, Zod validator, error handler
│   │   ├── routes/          # REST route definitions
│   │   ├── services/        # Business logic (auth, tasks, timers, AI, summary)
│   │   ├── types/           # Shared TypeScript models & DTOs
│   │   ├── utils/           # Error helpers & timezone-aware date bounds
│   │   ├── validators/      # Zod schemas
│   │   ├── app.ts           # Express app factory
│   │   └── server.ts        # Server bootstrap & graceful shutdown
│   └── tests/
│       └── api.test.ts      # Integration & authorization isolation tests
├── frontend/
│   └── src/
│       ├── api/             # Typed REST API client
│       ├── components/      # AuthView, TaskCaptureForm, TaskCard, ActiveTimerBanner, DailySummaryView, TimeLogsView
│       ├── hooks/           # Live 1s timer hook
│       ├── types/           # Frontend DTO types
│       ├── utils/           # Duration & date formatters
│       └── App.tsx          # Main workspace shell
├── Dockerfile               # Multi-stage production container build
├── render.yaml              # Render one-click Blueprint config
├── .env.example             # Environment variable template
└── package.json             # NPM workspace scripts
```

---

## API Overview

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Health check & active DB dialect |
| `POST` | `/api/auth/signup` | No | Register user & set auth cookie |
| `POST` | `/api/auth/login` | No | Authenticate user & set auth cookie |
| `POST` | `/api/auth/logout` | No | Clear auth cookie |
| `GET` | `/api/auth/me` | Yes | Return authenticated user profile |
| `GET` | `/api/tasks` | Yes | List user's tasks (`?status=&search=`) |
| `POST` | `/api/tasks/enhance` | Yes | Preview AI title & structured description |
| `POST` | `/api/tasks` | Yes | Create task (with optional AI structuring) |
| `GET` | `/api/tasks/:id` | Yes | Get single owned task |
| `PATCH` | `/api/tasks/:id` | Yes | Update task title, description, or status |
| `DELETE` | `/api/tasks/:id` | Yes | Delete owned task & cascade time logs |
| `POST` | `/api/tasks/:id/timer/start` | Yes | Start real-time timer on task |
| `POST` | `/api/tasks/:id/timer/stop` | Yes | Stop active timer & persist time log |
| `GET` | `/api/time-logs` | Yes | List user's time logs (`?taskId=&date=&tzOffset=`) |
| `POST` | `/api/time-logs` | Yes | Create manual time log entry |
| `PATCH` | `/api/time-logs/:id` | Yes | Update time log note or timestamps |
| `DELETE` | `/api/time-logs/:id` | Yes | Delete owned time log |
| `GET` | `/api/summary/daily` | Yes | Daily productivity summary (`?date=&tzOffset=`) |

---

## Local Development Setup

### Prerequisites
- **Node.js >= 22.5.0** (uses built-in `node:sqlite` for zero-config local DB)
- **npm >= 10**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables (optional)
The app runs out of the box without a `.env` file in development, or you can customize settings:
```bash
cp .env.example .env
```
Optional AI API keys in `.env`:
- `GEMINI_API_KEY=...` or `OPENAI_API_KEY=...` (if omitted, the built-in smart NLP enhancer handles task structuring).

### 3. Run in development mode
Starts both the Express API (`http://localhost:4000`) and Vite React dev server (`http://localhost:5173`):
```bash
npm run dev
```

### 4. Build & run in production mode
Builds the React frontend into `frontend/dist` and serves the full app from Express on port `4000`:
```bash
npm run build
npm run start
```

### 5. Run tests & typechecking
```bash
npm run typecheck
npm test
```

---

## Deployment

### Option A: Vercel (Full-Stack via `vercel.json` + `api/index.mjs`)
1. Push this repository to GitHub.
2. Create a free PostgreSQL database (for example on [Neon](https://neon.tech/) or [Supabase](https://supabase.com/)) and copy its connection string. *(Recommended so tasks and time logs persist across serverless cold starts.)*
3. In the [Vercel Dashboard](https://vercel.com/new), import your GitHub repository.
4. Keep the root directory as `.` — Vercel automatically uses `vercel.json` (`npm run build`, output `frontend/dist`, serverless API at `api/index.mjs`).
5. Set Environment Variables in Vercel:
   - `JWT_SECRET`: a random string (at least 32 characters)
   - `DATABASE_URL`: your PostgreSQL connection string
   - `SEED_DEMO_USER`: `true`
   - *(Optional)* `GEMINI_API_KEY` or `OPENAI_API_KEY`
6. Click **Deploy** and copy the generated `https://<your-app>.vercel.app` link into the Live Demo section above.

### Option B: Render (using `render.yaml`)
1. Push this repository to GitHub.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New + -> Blueprint** and select your repository.
3. Render automatically reads `render.yaml`, builds frontend + backend, generates `JWT_SECRET`, and exposes `/api/health`.
4. *(Recommended for persistent storage across redeploys)*: Provision a free PostgreSQL database (Render Postgres, Neon, or Supabase) and set `DATABASE_URL` in the service's Environment tab.

### Option C: Docker
```bash
docker build -t taskflow-app .
docker run -p 4000:4000 -e JWT_SECRET="your-production-secret-32chars" taskflow-app
```
