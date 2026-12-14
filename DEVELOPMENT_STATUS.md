# Development status — 2026-12-14

Pre-fix Git checkpoint: 86db989, repository initialized in the project folder rather than staging its parent. Environment files (including example files), databases/sidecars, key files, dependencies, virtual environments and build outputs are excluded. Staged paths and common credential signatures were checked. No remote push, redesign or user-data migration.

| Check | Result |
|---|---|
| TypeScript / production bundle | Baseline failed TS2559: equipment portal key supplied as Fiber state. Moved key to React Fragment; production build passes with chunk-size warning. |
| Frontend unit/component | 24 passed in 6 files. Recharts reports zero dimensions in jsdom; this run does not measure real layout. |
| FastAPI / pytest | 5 passed; startup/seed, auth and isolation, profile validation, sessions/sets/PRs, export, pose summaries, recommendation and coach guardrails. Replaced destructive fixed test database with a temporary database and disposed pooled connections. |
| Chromium / Playwright | 1 passed, registration through onboarding, library, muscle explorer, simulation controls, synthetic trainer, session, progress and coach. Fixed Next triggering an early submit when the DOM button changed type; corrected obsolete Muscle Explorer locator. Final run had no reported browser console errors or uncaught page exceptions. |
| Backend integration | Browser exercised against a local API configured for development identity with a fresh database, no hosted auth or Gemini key. The API suite independently asserted persisted records and isolation. Browser suite does not assert every outgoing write or compare local and remote totals. |
| Migrations | Fresh SQLite upgrade succeeded; Alembic check failed on model/index drift. No repair or downgrade attempted on user databases. |

Not verified: hosted Supabase/Gemini, production PostgreSQL, physical webcam accuracy, production avatar/clip playback or visual correctness of every exercise. These are not implied by the synthetic and fallback tests. See [audit](PROJECT_AUDIT.md) and [upgrade plan](UPGRADE_PLAN.md).
