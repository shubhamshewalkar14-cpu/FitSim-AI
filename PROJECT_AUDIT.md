# FitSim AI — verified project audit

## Current audit delta — 2026-12-23

- **Studio lifetime:** the route, player and workout preview all used exercise-specific React keys. Even a buffer cache hit required a fresh GLB parse and WebGL canvas. The [loader](frontend/src/components/simulation/SimulationAssetLoader.tsx) now owns one mutable athlete per player. Clip, props, phase, camera and clock reset per motion or queue position. A reduced-motion browser test exposed a stale timeline update on navigation; the HUD now samples only the currently selected clock.
- **Compatibility:** WebKit reproduced an IndexedDB error when writing a File or Blob. The [photo store](frontend/src/lib/photos.ts) writes original bytes and MIME type, reads legacy rows without rewriting them and looks up keys by owner before deleting. Drawer focus no longer depends on a delayed close event. Keyboard, no-WebGL and responsive checks were run in three desktop browser engines.
- **Validation:** the old audit accepted any nonempty evidence path. The [revised check](frontend/scripts/review-evidence.mjs) requires matching asset revisions and athlete-specific observations. No genuine approvals are present. The [posture benchmark](frontend/src/engine/poseBenchmarkBatch.ts) checks participant separation and supports subgroup comparisons, but no independent camera recordings were supplied.
- **Data:** the local development SQLite database was one revision behind. The [safe upgrade helper](backend/scripts/migrate_sqlite_safely.py) rehearsed on a restored backup before the additive journal migration; checks preserved existing rows. The [launcher](scripts/Start-FitSim.ps1) now probes readiness as well as liveness. Test registrations, simulations and journal writes used disposable data, not the personal database.

See [current verification and limits](DEVELOPMENT_STATUS.md) and [the remaining gates](UPGRADE_PLAN.md).

## Prior audit delta — 2026-12-22

- The [studio manifest](frontend/public/models/manifest.json) now resolves all 19 exercises on both rigs. Geometry/contact tests and Chromium camera checks are separate from the **19 outstanding professional reviews**. No anatomical segmentation is present.
- The planner now supports readiness, a four-week training block, filtered swaps and recomposition. Equipment and limitations remain rules, not clinical screening. A camera-only jumping-jack counter, warning-label evaluation and optional speech extend local pose tracking.
- Routes added: `/nutrition` (account journal) and `/reset-password` (hosted recovery event required). The library has local favorites/sorting. Progress includes a local-calendar view, milestones and opt-in IndexedDB photos. Reminders appear inside the open app.
- API additions: `/api/v1/journal`, `/api/v1/journal/{entry_id}`, `/api/v1/ready`. Workout endpoints and request dependencies were separated from the main router. UTC events survive delayed replay; rejected writes can be preserved in an account-local exportable archive. [Rollout notes](docs/DEPLOYMENT.md).
- The first disposable PostgreSQL run revealed that five existing unique constraints were missing from ORM metadata. This is corrected without dropping them; Alembic check, cascade, and concurrent retry tests passed on PostgreSQL 16.16. The SQLite migration was tested on a copy, not applied to user data.
- Dashboard production smoke verified no eager charts or WebGL loading. Remaining risks include the large lazy Three.js core, unavailable Docker/hosted verification, physical-device performance and real-camera validation. See [current results](DEVELOPMENT_STATUS.md).

## Historical audit — December 15–16

The findings below describe the earlier snapshots; the current delta and linked test results supersede older asset counts, route gaps and service status.

Baseline audit completed 2026-12-15; updated 2026-12-16. Existing architecture/data preserved. The new professional-upgrade brief explicitly authorizes redesign; the shared workspace/dashboard UI pass is recorded in [changelog](CHANGELOG.md).

### Follow-up findings at that time

- Fixed another path to lost active-session state: quick/scheduled starts now resume an unfinished session rather than replacing it. Regression covers preserving logged sets and a running rest deadline.
- Fixed light-theme primary-button contrast and mobile Live Trainer overflow; added responsive workspace tests across all main routes. Sidebar collapse, theme persistence, accessible loading and keyboard drawer recovery are implemented.
- Dashboard weekly metrics derive from completed records in the local calendar week, excluding abandoned/future sessions and counting unique training days. Demo records remain visibly labeled as sample data.
- Latest evidence: **57 frontend tests, 20 backend tests (1 PostgreSQL skip), 6 browser flows**, successful typecheck/build and healthy local servers. See [status](DEVELOPMENT_STATUS.md).
- Phase 3 remains externally gated: 13 production assets absent, 13 provenance records incomplete, 5 animation reviews absent. Later nutrition, advanced recommendations/curriculum, camera validation and hosted deployment are not claimed as implemented by the UI pass.

## Scope and architecture

Reviewed application source, routes/pages, store/API contracts, database models/migrations, recommendations, animation/pose pipelines, tests and deployment configuration. Generated dependencies and private environment values are not application source.

Verified stack: React 18.3.1, TypeScript (upgraded 5.6.3 to 7.0.2), Vite 6.4.6, Tailwind 3, Zustand, React Hook Form, Zod 4.6.7, Router 7.18.7, Three.js 0.170/Fiber 8/Drei 9, MediaPipe 0.10.35, FastAPI/Pydantic/SQLAlchemy/Uvicorn, SQLite/Alembic. PostgreSQL is configured for deployment; Supabase and Gemini are optional integrations. See [frontend manifest](frontend/package.json) and [backend lockfile](backend/requirements.lock.txt).

[App](frontend/src/App.tsx) lazy-loads pages; [store](frontend/src/store/useAppStore.ts) manages optimistic persisted state; [outbox](frontend/src/lib/workoutOutbox.ts) durably orders account-scoped commands. [API client](frontend/src/lib/api.ts) guards identity. [Backend router](backend/app/api/v1/router.py) still combines HTTP, serialization and transactions and should eventually be split. Recommendations are deterministic rules, not a trained model.

## Route review

| Routes | Current behavior / limitation |
|---|---|
| /, /login, /register | Landing/demo and auth; unconfigured production auth fails explicitly; hosted auth unverified |
| /onboarding | Step validation, stable plan/day IDs and queued writes; premature submission fixed |
| /dashboard | Current schedule and history-derived overview |
| /workout-planner | Generation/day edits/activation/deletion use durable sync commands |
| /programs | Redirects to planner; no independent program library |
| /exercise-library, /exercise/:id | Catalog, instructions, filtered alternatives, editorial level checklists |
| /simulation/:id | Playback/cameras/import; labeled procedural fallback without real models |
| /live-trainer | Five exercise FSMs; synthetic preview cannot enter normal workout history |
| /workout-session/:id | Active session or read-only completed history; timed holds and pause accounting |
| /muscle-explorer | Interactive SVG, not anatomical 3D atlas |
| /progress | Paginated remote session/pose history merged with local state |
| /ai-coach | Conversation continuity and profile-constrained alternatives; hosted Gemini unverified |
| /profile, /settings | Local-save status, sync retry, account snapshots, pending-write export; local deletion does not delete server data |
| Unknown routes | Redirect; global error boundary preserves storage |

## Database and integration

Sixteen domain tables cover profiles/preferences, catalog/muscles/animations, plans/days/exercises, sessions/sets, pose summaries, PRs, measurements and coach conversations/messages.

[0002](backend/alembic/versions/0002_model_indexes.py) adds 21 missing indexes and preflights duplicate PRs without deleting them. [0003](backend/alembic/versions/0003_timed_sets.py) adds nullable duration_seconds without reinterpreting old rows. SQLite foreign keys/busy timeout, ownership/reference checks, duplicate-email conflicts, idempotent writes, atomic volume increments and aggregate deletion are implemented. Production refuses unmigrated schemas; Docker migrates before startup. Development create_all/seed remains.

Existing versioned database migrated after rehearsal/backups; all pre-existing values/counts preserved, integrity/FK checks passed and Alembic found no drift. Legacy unversioned database unchanged. Tests use temporary storage. Seeds still do not reconcile changed existing catalog rows.

Durable commands cover profile, plan generation/day edits, sessions/sets/completion, measurements and pose summaries. Stable IDs prevent duplicate retries; Web Locks serialize drains where supported. Account checks and hydration revisions prevent stale responses overwriting newer work. JWT validation requires claims/audience/issuer and supports configured JWKS or legacy HS256.

Update 2026-12-16: plan activation/deletion are queued with retry-safe deletion. Discarded sessions are marked abandoned remotely while preserving their sets locally; they cannot be completed or appended to. Settings exposes retry/error details and recovery export. Remaining: conflicts still need manual review rather than an automatic merge; offline timestamps may reflect server receipt. Hosted auth/JWKS/Gemini still require real-service validation.

## Simulation, recommendations and posture

No production avatar/animation/equipment GLBs ship in [models](frontend/public/models). Fixed portal compilation, seeking, unrelated-clip fallback, unknown-exercise squat fallback, socket fallback and helper disposal. Structural checks require core bones, 80% track matching, finite plausible height/duration and finite ordered keyframes. Overlays now measure world-space geometry and explicitly label rig versus mannequin measurements; they are not clinical flexion or form scores. Retargeting lacks arbitrary rest-pose reconciliation; contacts and GPU/memory performance remain unvalidated. The asset audit identifies 13 missing referenced files and five unreviewed exercise clips. The local posture benchmark evaluates supplied landmark recordings without saving workout data; no real-camera dataset has been evaluated.

Recommendation fixes cover equipment conjunctions, custom/fallback eligibility, latest per-exercise progression, rounding parity, duration estimates and filtered alternatives. Shared fixtures verify eligibility parity. Level-based checklists are editorial, not professionally reviewed individualized programs. Keyword limitations, estimated timing and absent full readiness/deload/periodization remain gaps.

Posture fixes cover matching WASM version, GPU-to-CPU fallback, finite coordinates, aspect ratio, tracking-loss reset, worker recovery, stale-camera cleanup, inference errors and bounded confidence storage. Reset/new recordings clear tracking state; repeated summary/cumulative rep logging are guarded. Rep counting is not whole-body form assessment. No annotated recordings or real camera/device accuracy benchmark were supplied.

## Dependencies, deployment and runtime evidence

Removed unused TanStack Query wrapper/dependency and pytest-asyncio; removed transitive three-stdlib type reliance. Updated vulnerable packages and locked backend dependencies. Added SPA fallback, public build-time API/auth wiring, sanitized templates, Docker exclusions and expanded CI. npm audit reports zero known vulnerabilities at verification, not a security certification.

Large chunks remain: Three.js 908 kB and charts 537 kB before gzip. Third-party annotation/deprecation and Alembic path_separator warnings remain. Docker/PostgreSQL/hosted services and remote CI were not run locally.

Shared dashboard inspection preserved storage; old console history included a suspended Vite WebSocket error and the normal API port 8000 was not running then. Final isolated browser flows on 5174/8001 assert no console errors/page exceptions and verify persisted API data, including offline timed-workout reload/reconnect. This does not establish the normal developer API is currently running.

Final evidence: 32 frontend tests, 18 backend tests and 3 browser flows passed; one PostgreSQL test skipped. Typecheck/build pass; editor reports no errors. See [status](DEVELOPMENT_STATUS.md) and [plan](UPGRADE_PLAN.md).
