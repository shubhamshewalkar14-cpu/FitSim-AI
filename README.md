# FitSim AI — Intelligent Gym Trainer & 3D Workout Simulator

FitSim AI is a full-stack virtual fitness trainer combining an interactive Three.js 3D workout simulator, deterministic workout programming, browser-local MediaPipe pose estimation with repetition counting, progress analytics, and an optional Gemini-powered AI fitness coach.

## Key Capabilities

- **Interactive 3D Workout Studio (`/simulation/:id`)**: Two locally bundled skinned GLB athletes demonstrate all 19 catalog exercises using 19 skeletal clips per athlete. Includes synchronized prompts, views, orbit, zoom, fullscreen, playback speeds, stepping, measured rig angles, a skeleton layer and an expandable Active Workout preview. Missing or invalid actions show written guidance. See [simulation status and review limits](SIMULATION_STATUS.md).
- **AI Live Trainer (`/live-trainer`)**: Browser-local MediaPipe Tasks Vision Pose Landmarker with skeleton overlay, landmark confidence checking, 3-landmark dot-product joint angles, and exercise-specific hysteresis finite-state machines (Squat, Bicep Curl, Push-Up, Shoulder Press, Lunges, Jumping Jack), optional spoken counts/cues and a Synthetic Pose Test Feed when no webcam is attached.
- **Deterministic Workout Planner (`/workout-planner`)**: Rule-based recommendation engine generating Full-Body, Upper/Lower, Push/Pull/Legs, Bodyweight, and Custom plans with warm-ups, rest days, four-week progression, readiness, recovery, and filtered swaps—fully functional without a Gemini API key.
- **Exercise Library & Muscle Explorer (`/exercise-library`, `/muscle-explorer`)**: 19 seeded exercises across 11 muscle groups with favorites, sorting, search, filtering, instructions, common mistakes, breathing, and safety guidance.
- **Workout Session & Progress Analytics (`/workout-session/:id`, `/progress`)**: Refresh-persistent session state, rest timer, manual/pose rep logging, external-load volume tracking, personal records (estimated 1RM), streaks, and weekly/monthly charts.
- **Nutrition (`/nutrition`)**: Raw food group estimates, custom label values, dietary preferences, user-entered targets, water and seven-day reports. Non-demo accounts queue journal entries for the API.
- **Tracking**: Training calendar, milestones, optional private-browser photos (stored locally, not encrypted), in-app reminders and conflict recovery.
- **AI Fitness Coach (`/ai-coach`)**: FastAPI Gemini integration with safety guardrails and deterministic offline fallback.

## Project Structure

```text
Fit_slim_Ai/
├── frontend/                  # React 18 + TypeScript + Vite + Tailwind + R3F + MediaPipe
├── backend/                   # FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL + Pytest
├── docs/                      # Architecture, API, 3D Asset Guide, Deployment, Status
├── .github/workflows/ci.yml   # GitHub Actions CI
├── docker-compose.yml         # PostgreSQL + FastAPI + Nginx Frontend
└── config/                    # Sanitized setup templates only
```

## Bundled media

See the [asset credits and redistribution terms](frontend/public/ASSET_NOTICES.md) for the rigged athletes, exercise motions, weights and photography. The [3D asset guide](docs/3D_ASSET_GUIDE.md) documents the build process.

## Quick Start

On Windows with dependencies already installed, run `powershell -ExecutionPolicy Bypass -File scripts/Start-FitSim.ps1` from the project root. This reuses healthy local servers or starts hidden background services, preserves SQLite data, and prints diagnostic log paths. Open http://127.0.0.1:5173 afterwards.

For asset provenance checks and the recorded posture benchmark, see [validation workflow](docs/VALIDATION_WORKFLOW.md).

### 1. Frontend Setup

Use Node.js 22.12+ (or 24+) for the patched test runner.

```bash
cd frontend
cp ../config/frontend.env.example .env
npm ci
npm run dev
```

Frontend runs at `http://localhost:5173`. Click **Launch Interactive Demo** on `/` to explore with clearly labeled sample workout data, or register/onboard to build your own plan.

### 2. Backend Setup (Python 3.11+ & PostgreSQL or SQLite)

```bash
cd backend
cp ../config/backend.env.example .env
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows: .venv\Scripts\activate
pip install -r requirements.lock.txt
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```

### 3. Docker Compose (Full Stack)

```bash
test -f .env || cp config/compose.env.example .env
# Set POSTGRES_PASSWORD in .env before starting. See docs/DEPLOYMENT.md.
docker compose up --build
```

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:8000/api/v1/health`

## Running Tests

```bash
# Frontend Typecheck, Build, and Vitest Unit/Integration Suite
cd frontend
npm run lint
npm run build
npm test

# Playwright E2E (requires Playwright browsers installed)
npx playwright install chromium
npm run test:e2e

# Backend Pytest Suite
cd backend
pytest -v
```

## Documentation Index

- [Architecture Overview](docs/ARCHITECTURE.md)
- [REST API Reference](docs/API.md)
- [Blender 3D Asset Creation & GLB Pipeline](docs/3D_ASSET_GUIDE.md)
- [Deployment Guide (Vercel, Render, Supabase)](docs/DEPLOYMENT.md)
- [Implementation Status & Feature Checklist](docs/IMPLEMENTATION_STATUS.md)
- [Current ordered upgrade plan](UPGRADE_PLAN.md)
- [Latest verification and limitations](DEVELOPMENT_STATUS.md)
- [Implementation changelog and modified files](CHANGELOG.md)

## Professional-upgrade workspace pass (2026-12-16)

The existing application now includes persistent collapsible navigation, local-calendar weekly statistics, mobile layout fixes and light-theme control improvements. Starting another workout resumes an unfinished session rather than replacing it. No dependencies were added for this pass.

### Start the existing Windows installation

From the project root:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Start-FitSim.ps1
```

Or use separate terminals:

```powershell
# Frontend
cd frontend
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

```powershell
# Backend, from the project root; local development authentication only
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Run-Backend.ps1
```

Open http://127.0.0.1:5173. API health: http://127.0.0.1:8000/api/v1/health.
The startup helper reuses healthy servers; restart the backend task after changing Python source. It does not reset the database.

### Deployment gate

Follow the [deployment guide](docs/DEPLOYMENT.md), use the sanitized examples in `config/`, configure hosted authentication and production database credentials outside source control, back up the database before migrations, and run the documented Docker/hosted-service smoke tests. The local development launcher enables development authentication and is **not** a production launch command. Local PostgreSQL 16.16 contract tests passed. Docker, hosted authentication and provider-backed coaching remain unverified here; no deployment was performed.

Professional review, physical phones, an independently annotated posture dataset and segmented anatomy remain open. See the [current development status](DEVELOPMENT_STATUS.md).
