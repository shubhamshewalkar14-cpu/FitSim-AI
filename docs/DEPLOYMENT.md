# FitSim AI — Deployment Guide

## 1. Supabase Setup (Auth & Managed PostgreSQL)

1. Create a Supabase project at supabase.com.
2. Copy the **Project URL** and **anon public key** into `frontend/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
3. Copy the **JWT Secret** (Project Settings -> API -> JWT Settings) into `backend/.env` as `SUPABASE_JWT_SECRET`.
4. Copy the Postgres connection string (`postgresql+psycopg://...`) into `DATABASE_URL`.

## 2. Backend Deployment (Render)

The repository includes `render.yaml` at the root:
1. Connect your GitHub repository to Render as a Web Service (or Blueprint).
2. Configure environment variables in Render Dashboard:
   - `APP_ENV=production`
   - `ALLOW_DEV_FALLBACK_AUTH=false`
   - `DATABASE_URL=<your-postgresql-connection-string>`
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `GEMINI_API_KEY=<optional-gemini-api-key>`
3. Render runs `pip install -r requirements.txt` and starts with `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

## 3. Frontend Deployment (Vercel)

`frontend/vercel.json` is configured for React Router SPA rewrites:
1. Import the project in Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`npm run build`, output `dist`).
3. Add environment variables:
   - `VITE_API_BASE_URL=https://your-render-backend.onrender.com/api/v1`
   - `VITE_SUPABASE_URL=<your-supabase-url>`
   - `VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>`

## 4. Local Docker Compose Deployment

```bash
cp .env.example .env
docker compose up --build -d
```
