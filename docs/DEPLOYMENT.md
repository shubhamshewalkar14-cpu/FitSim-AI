# FitSim AI — Deployment Guide

## 1. Supabase Setup (Auth & Managed PostgreSQL)

1. Create a Supabase project at supabase.com.
2. Copy the **Project URL** and **anon public key** into `frontend/.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
3. Set `SUPABASE_URL` on the backend for issuer and public-key verification. For a legacy HS256 tenant only, configure its signing secret on the **backend**; never add secrets or service-role keys to frontend settings. In the tenant's Auth redirect allowlist add the exact deployed frontend URL ending in `/reset-password`. Use a test account to exercise confirmation, login, password reset, session refresh, sign-out and a second account. Automated recovery tests use mocks, not a live tenant.
4. Copy the Postgres connection string (`postgresql+psycopg://...`) into `DATABASE_URL`.

## 2. Backend Deployment (Render)

The repository includes `render.yaml` at the root configured with `plan: free` (so Blueprint deploys do not require a paid Render instance; note free instances sleep after 15 minutes of inactivity and take ~30–50s on cold start):
1. Connect your GitHub repository to Render as a Web Service (or Blueprint).
2. Configure environment variables in Render Dashboard:
   - `APP_ENV=production`
   - `ALLOW_DEV_FALLBACK_AUTH=false`
   - `DATABASE_URL=<your-postgresql-connection-string>` (on Render Free Web Services, outbound traffic is IPv4-only, so copy the **Supabase Session Pooler** URI `postgres.<project-ref>@aws-0-<region>.pooler.supabase.com:5432`, not the IPv6 direct `db.<project-ref>.supabase.co` host)
   - `CORS_ORIGINS=https://your-vercel-app.vercel.app`
   - `SUPABASE_URL=<project-url>`; legacy HS256 only: `SUPABASE_JWT_SECRET=<backend-only-secret>`
   - `GEMINI_API_KEY=<optional-gemini-api-key>`
3. Render runs `pip install -r requirements.lock.txt` and starts with `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`.

## 3. Frontend Deployment (Vercel)

`frontend/vercel.json` is configured for React Router SPA rewrites:
1. Import the project in Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite** (`npm run build`, output `dist`).
3. Add environment variables:
   - `VITE_API_BASE_URL=https://your-render-backend.onrender.com/api/v1`
   - `VITE_SUPABASE_URL=<your-supabase-url>`
   - `VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>`

## 4. Local Docker Compose Deployment

Compose requires a nonempty `POSTGRES_PASSWORD` in the ignored root `.env` or shell environment. For a new database use a unique, URL-safe value, e.g. 32 random bytes encoded as hex. For an existing volume use its current password. Changing the environment does **not** change an initialized database password. If you previously used the published development default, rotate the password interactively with `\password postgres` in a trusted psql session and update the ignored configuration to match. Do not delete the volume. Avoid posting resolved Compose configuration or logs with credentials.

```bash
# Only on a fresh install; keep existing environment files.
test -f .env || cp config/compose.env.example .env
# Fill POSTGRES_PASSWORD privately before the next command.
docker compose up --build --wait
```

Compose is **local development only**, bound to loopback, with the dev identity header enabled. It is not a production authentication configuration. The static Vite production build does not enable dev identity headers: use Demo Mode or supply hosted public frontend settings before building. Do not remove persistent volumes to troubleshoot startup.

## 5. Database and catalog rollout

Run commands from [backend](../backend/) with its virtual environment activated. Use a recent backup and a quiet database. PostgreSQL: rehearse `python -m alembic upgrade head` and `python -m alembic check` on a restored copy before deploying. The new [0004 migration](../backend/alembic/versions/0004_journal.py) adds an account-owned journal table and index. Existing workout data is not rewritten.

For a **versioned** local SQLite database, `python scripts/migrate_sqlite_safely.py fitsim_dev.db` rehearses on a temporary copy. Add `--apply` only for a deliberate rollout: it creates a backup, restores that backup into a new temporary file, compares previous column contents and checks integrity and foreign keys before updating the original. Never stamp an unknown unversioned database. Development startup can create missing tables but does not mark migrations applied.

For existing stock catalog rows, `python -m app.db.upgrade_catalog` lists candidates. After reviewing that list and backing up, `python -m app.db.upgrade_catalog --apply` updates the legacy procedural metadata with default model paths only; custom paths and user history are untouched. New seeds use [the tracked snapshot](../backend/app/db/animations_v2.json). Regenerate it with `node frontend/scripts/export-catalog.mjs` from the root after changing exercise metadata. A CI check compares the snapshot.

## 6. Operational checks and recovery

- Probe `/api/v1/health` for process liveness and `/api/v1/ready` for database, journal schema and catalog readiness. Monitor 503s and slow/5xx logs by route template and request ID. Configure alerts in the deployment environment; this code does not send personal data to an external telemetry vendor.
- Test migrations, cascades and simultaneous retries with `TEST_POSTGRES_URL` set to a **disposable** database. The tests apply schema and catalog updates there. Never point them at production or the user's database.
- Per-account offline commands replay FIFO with stable IDs. Server values refresh profile and plans after successful drain. Completed local sessions missing remotely are retained. Workout start, set and completion times are sent as timezone-aware instants. Journal IDs are immutable; removals win on replay and leave tombstones until account deletion.
- On rejected changes, retry first. Settings can export pending writes and archive a confirmed rejected group, including dependent session records. Archiving stops replay of that group and permits unrelated writes to continue; archived commands are not silently resubmitted. Session history associated with the archive is protected locally. Export before clearing browser data. Local deletion and server-account deletion are different actions.
- Production gate: verify hosted sign-in/refresh/recovery, key rotation, provider-backed coaching, separate accounts, monitoring, restored backups, physical devices and the actual container build. CI wiring is not proof of a remote run.

## 7. Staging, production templates, and movement review artifacts

- **Staging environment templates**: [backend.staging.env.example](../config/backend.staging.env.example) and [frontend.staging.env.example](../config/frontend.staging.env.example) (configure on a dedicated Render Web Service, Vercel Preview/Staging branch, and separate staging Supabase project with `<staging-vercel-url>/reset-password` in its Auth redirect allowlist).
- **Production environment templates**: [backend.production.env.example](../config/backend.production.env.example) and [frontend.production.env.example](../config/frontend.production.env.example).
- `DATABASE_URL` values using `postgres://` or `postgresql://` are automatically normalized to `postgresql+psycopg://` by both backend settings and Alembic (`alembic/env.py`).
- `X-Forwarded-For` rate-limit attribution is ignored by default and is only trusted from verified proxy peers matching `TRUSTED_PROXY_CIDRS` (resolving the rightmost untrusted hop).
- In `APP_ENV=production`, the FastAPI backend fails fast if `ALLOW_DEV_FALLBACK_AUTH` is enabled, if neither `SUPABASE_URL` nor `SUPABASE_JWT_SECRET` is configured, if `CORS_ORIGINS` includes `*`, or if Alembic is not at head, logs a warning if `sqlite` is configured, and disables `/docs`, `/redoc`, and `/openapi.json`.
- Before public exercise publication, complete qualified professional movement review for all 19 exercises tracked in [PROFESSIONAL_REVIEW_CHECKLIST.md](PROFESSIONAL_REVIEW_CHECKLIST.md).
