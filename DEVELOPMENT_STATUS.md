# FitSim AI — development status

## Active Workout progression — 2026-12-23

Fixed and verified from checkpoint `264cadc`. No schema change or user data migration.

- Reproduced lost transitions when the highlighted exercise was reselected during rest, when Auto Advance was re-enabled after expiry, and when another tab wrote an older countdown back to storage. The rest clock now runs at app level. It checks session and rest identity, reconciles persisted deadlines, and shares the progression logic with Skip Rest. An explicit manual-mode preference is preserved.
- Verified the set counter, next exercise name, input reset, 3D playback restart, and summary. Signed-in refresh no longer leaves a second local history entry when saving.
- [Progression browser suite](./frontend/e2e/workout-advance.spec.ts): 12/12 passed across Chromium, Firefox and WebKit. Each engine completed four exercises × three sets in Sample Demo and with a signed-in local API account. Automated runs shortened rest to four seconds and used real expiry and Skip Rest. Chromium also checked the live animation. Separate demo runs used the original 75-second quick-session and 90-second planner rests at exercise boundaries and completed 12 and 15 sets respectively.
- Additional browser regressions: 12/12 passed. Frontend: 94 tests passed, TypeScript and production build passed. Backend: 31 passed, optional PostgreSQL test skipped. Signed-in tests used the local development identity and an isolated SQLite database, not hosted authentication.

## AI Coach — 2026-12-23

Continued from local checkpoint `a1dddea`. No database migration or rewrite of existing workout logs.

- **Personalization:** [Coach](frontend/src/pages/AiCoachPage.tsx) shows the active session or next planned day, local-week stats, and the same daily readiness choice as the planner. The check-in is scoped to the account, local date and browser tab. Reports use completed sessions only, compare recent sets and distinguish timed holds, weight, reps and effort. Demo history is labeled and excluded from real accounts.
- **User control:** [Workout previews](frontend/src/engine/coachWorkout.ts) reuse the planner and exercise catalog. Time requests are estimated upper bounds, not promises to fill every minute. One-off sessions do not attach to a fictitious day. Scheduled changes require confirmation and support undo of the latest edit while the page is open. The existing outbox retries writes; stale weekly orders return a conflict. An unfinished workout is resumed, never automatically replaced.
- **Conversation and privacy:** Local previews, reports, guides and demo chat work without Gemini. For other questions, the [API](backend/app/api/v1/coach.py) derives context from the signed-in profile, up to five completed sessions and ten prior server messages. The prompt omits email, workout notes and raw limitation text; user-entered questions may be sent to the configured provider. Model text cannot execute actions. Clearing a linked conversation requires server acknowledgement before local deletion.
- **Try it:** “I only have dumbbells at home for 30 minutes” → “Make it lighter” → Review workout. Other examples: “How did I do last time on plank?”, “Show me how to squat”, “Replace bench press with pushups”, “Move Monday to Tuesday”.

### Verification for this change

| Check | Result |
|---|---|
| Frontend | TypeScript and production build passed; 85 Vitest tests across 22 files. Existing Zod annotation and Three.js chunk-size warnings remain. |
| API | 31 pytest tests passed. One optional PostgreSQL contract test skipped: no disposable service supplied. |
| Browsers | Four [coach scenarios](frontend/e2e/coach.spec.ts) passed in Chromium, Firefox and WebKit (12 runs), including a mobile viewport, recovery, reload, undo, offline guidance, failed deletion and real API writes. Seven additional Chromium regressions passed, including workout completion and offline replay. |
| Services | Local Vite coach route responded on 5173. Restarted the API on 8000 and verified database readiness and both new routes. Browser tests used isolated accounts and disposable SQLite on 5174/8001. |

Live Gemini, hosted sign-in, physical phone testing and professional review remain unverified. The local command interpreter covers supported phrases, not arbitrary natural language. A server fallback test is not a live-provider evaluation.

## Prior studio and platform update — 2026-12-23

Continued from local checkpoint `2bc3734`. This update supersedes older verification counts and pending items below.

- **Studio and active workouts:** reuse the parsed rig and renderer across embedded exercise changes. Per-motion playback, equipment, context recovery, reduced-motion behavior and both athlete camera matrices are covered in [simulation status](SIMULATION_STATUS.md).
- **Browser compatibility:** fixed delayed drawer dismissal/focus and WebKit photo writes. New photos retain their original bytes and MIME type. Old Blob records remain readable without rewriting the store. Browser tests cover byte equality after reload and deletion; Chromium also checks an old row and a second owner.
- **Posture evaluation:** local, bounded comparison batches with separate development/held-out results, participant and duplicate checks, stratified counts and aggregate JSON export. [Validation instructions](docs/VALIDATION_WORKFLOW.md) cover the recording format and exercise review records. No real camera data was collected.
- **Local data and startup:** backed up, rehearsed and applied the existing additive journal migration to the development SQLite database. A later read-only comparison found every original row intact across 16 tables, clean integrity/foreign key checks and one additional default profile/preferences pair during runtime, left intact. The [migration helper](backend/scripts/migrate_sqlite_safely.py) now enforces checks even under optimized Python, verifies the backup and refuses unversioned databases. The launcher checks API readiness. Browser tests run on ports 5174/8001 with a disposable database. Unit tests use offline fetch defaults.

### Verification

| Local check | Result |
|---|---|
| Frontend | TypeScript and production build passed; 76 Vitest tests across 21 files. The lazy Three.js core remains 688 kB before compression. |
| API and database | 29 pytest tests passed. One optional PostgreSQL test skipped because no disposable server was supplied for this run. A separate PostgreSQL run is recorded below. |
| Browsers | All 16 Chromium tests passed. Seven focused checks each in Firefox and WebKit also passed: navigation, journal/photos, synthetic jumping jacks, two posture checks, keyboard/reduced motion and unavailable WebGL. |
| Assets | Catalog snapshot, 38 rig/action checks, asset presence/license metadata and three evidence-checker tests passed. The full model audit exits 2 for 19 missing professional reviews, not missing GLBs. |
| Local services | Vite responded at port 5173; API health and database readiness passed on port 8000. |

**Open gates:** qualified exercise, progression, curriculum and nutrition review; licensed anatomical segmentation; independent consented camera data; physical phones and prolonged GPU/heap testing; hosted auth and coaching, Docker, remote CI, monitoring and deployment restore verification. No remote deployment or external sign-off was performed. See [upgrade plan](UPGRADE_PLAN.md).

## Previous implementation — 2026-12-22

Continued from the existing application at local checkpoint `3340181`. This section supersedes the historical counts and open-work lists below. No live database reset, user-data migration, remote push or deployment was performed.

| Area | Implemented and exercised locally |
|---|---|
| Studio and workout | All 19 catalog motions embedded in both existing athletes, camera framing and synchronized props. Actual hold input controls the preview. Upcoming exercise, optional spoken rest-end cue, optional set effort and discard confirmation. [Simulation evidence](SIMULATION_STATUS.md). |
| Planning | Four-week selection per plan/device, session readiness and recovery, exercise-specific performance checks, alternative filtering, recomposition and equipment presets. A build-week increase requires two easy completed sessions at target with no high-rated set. No automatic load increase. A lighter target or rest overrides progression. |
| Synchronization | Client workout/set timestamps in UTC; profile and session race handling; manual rejected-write archive with original IDs; recovery export. Account-bound password recovery and local auth/key-rotation tests. [Workout endpoints](backend/app/api/v1/workouts.py), [transition helpers](frontend/src/engine/workoutSession.ts). |
| Trainer | Jumping jacks are camera-only, not a twentieth studio action. Bilateral arm and foot checks, optional voice, explicit synthetic-only test mode, optional annotated warning labels in the [benchmark](docs/VALIDATION_WORKFLOW.md). |
| Journal and library | Favorites, sorting, food-group estimates and custom labels, dietary filters, optional personal targets, water, daily and seven-day totals. Immutable meal/water IDs and deletion markers synchronize through the existing account queue. [Journal migration](backend/alembic/versions/0004_journal.py). |
| Progress | Calendar with session links, logged milestones without daily-streak pressure, opt-in local progress photos and in-app reminders. Photos are not sent to the API or included in JSON; download individually before local deletion. No background notifications. |
| Release | Database readiness, request IDs, slow/error reporting, explicit metadata refresh, SQLite restore rehearsal, PostgreSQL contract checks, on-demand production bundles, container smoke job and repeatable WebGL sampling. |

### Verification and limits

- TypeScript, production build, editor diagnostics, catalog snapshot and 38 rig checks passed. Vitest: **72 passed in 19 files**. FastAPI pytest: **26 passed, no skips** with an isolated temporary PostgreSQL 16.16 server and SQLite. The PostgreSQL run exposed a schema parity issue: the models now declare the same unique constraints and indexes already present in migrations. No constraint was removed.
- **12 Chromium flows passed** using [isolated browser tests](frontend/e2e) on disposable data. The 19×3 studio matrix saved 57 render samples; workout transitions, rest, hold editing, final save, offline workout and journal replay, favorites, reminders, photo storage and synthetic jumping jacks passed. Production preview smoke checked demo sign-in, nutrition, progress and leg press. The dashboard no longer preloads the charts or 3D chunks. The Three.js core remains large (~688 kB before compression). Third-party Zod annotation warnings are nonfatal.
- **Not verified:** professional exercise/curriculum or nutrition review, anatomically segmented assets, consented annotated camera data, physical mobile GPUs, hosted Supabase/Gemini, Docker runtime and remote CI. No exercise-safety or form-accuracy certification. The model audit intentionally reports 19 missing reviewer records; it found no missing configured files or incomplete license records.
- [Deployment and recovery](docs/DEPLOYMENT.md) describes schema rollout, existing catalogs, hosted reset redirect, local recovery and remaining service gates.

---

## Historical verification

### Professional-upgrade brief — 2026-12-16

Phase 1 was reverified and a session-overwrite defect was fixed: scheduled/quick workout entry points now resume unfinished work. Phase 2's shared workspace/dashboard UI pass is implemented: persistent collapsible sidebar, mobile drawer/focus behavior, calendar-week statistics, consistent headings, larger workout controls, explicit previous-exercise navigation, announced loading, styled recovery, theme restoration and light-theme contrast. Responsive testing found and fixed Live Trainer file-input overflow. See [changelog](CHANGELOG.md) for all changed/new files.

Latest checks:

- Frontend: **57 tests passed across 14 files**.
- Backend: **20 passed, 1 skipped** (PostgreSQL service unavailable).
- Chromium: **6 browser flows passed**, including automatic progression, offline/refresh recovery, registration/onboarding, all workspace routes, desktop/tablet/mobile navigation, theme persistence and mobile overflow checks.
- TypeScript check and Vite production build: passed. The project's `lint` script is TypeScript checking, not a separate ESLint suite.
- Editor diagnostics: no errors. Desktop light and mobile light/dark screenshots reviewed.
- Existing frontend on port 5173 and API health on port 8000 respond successfully. No database reset, schema migration or dependency installation in this pass.
- Warnings remain: large Three.js/charts chunks, third-party Zod annotation comments, Alembic path-separator deprecation. These are not hidden as successful performance/deployment certification.

**Next gate:** Phase 3 cannot be accepted: the model audit exits nonzero with **13 absent files, 13 incomplete license records and 5 exercise clips without recorded review**. Procedural previews remain approximations. No realistic or professionally reviewed movement claim is made. Phase 4–9 expansions remain pending under the requested ordered workflow; existing foundations are not completion of nutrition, advanced curriculum, verified camera accuracy, hosted auth, PostgreSQL, Docker or deployment. See [ordered plan](UPGRADE_PLAN.md).

The remainder of this document records prior implementation evidence, not the latest test totals.

## Workout progression fix — 2026-12-16

### Subsequent demonstration/validation foundations

- Replaced playback-derived pretend joint angles with measured left/right world-space geometry for both loaded rigs and the procedural mannequin. Missing/invalid joints are omitted; labels explicitly distinguish mannequin geometry from form assessment. Measurements are throttled to 10 Hz and disabled when hidden.
- Added finite-keyframe rejection, an asset-file/provenance/review audit, and a local annotated-landmark benchmark using the production posture FSM. Reports include count error, missed/extra detections, timing precision/recall and tracking coverage. Synthetic data is never presented as real-camera validation or saved as workout history.
- Queued plan activation/deletion with durable retry and idempotent handling of already-deleted plans. Added a Settings recovery panel with pending-write count, actionable errors, retry and recovery export. Discard now retains sets in an abandoned session and queues an owned, idempotent abandonment request; completed/abandoned states reject incompatible transitions.
- Added a verified Windows startup helper to reuse healthy servers or start hidden background processes without resetting data.

Current verification: **55 frontend tests passed**, production build/typecheck passed; **5 browser flows passed** including local benchmark import; **20 backend tests passed, 1 PostgreSQL test skipped**. Asset audit intentionally remains non-green: **13 missing files, 13 incomplete license records, 5 exercises without recorded review**. See [validation workflow](docs/VALIDATION_WORKFLOW.md).

This is a foundation phase, not completion of all eight roadmap items. Realistic licensed assets, reviewed contact/retargeting and real-camera datasets are still absent. Professionally reviewed multi-week curriculum, readiness/deload implementation, broader visual polish, hosted/PostgreSQL/Docker verification, mobile profiling and module decomposition remain open. No professional-review or accuracy claim is made; prior working features and user data remain intact.

The active workout now saves actual values, starts a persisted deadline-based rest, and transitions to the next set/exercise or completion summary. Skip Rest shares the same transition. Auto Advance defaults on; turning it off requires Continue after rest. Manual exercise navigation remains available. Pausing freezes rest; refresh reconciles elapsed time without replaying transitions. Legacy workouts stuck after their final set are recovered without discarding records.

Set logging rejects duplicate, stale, paused, resting and over-target submissions before creating IDs or sync commands. Queue-position tracking separates repeated exercises. Exercise changes reset inputs and update the keyed simulation, instructions, muscles, targets and counters. Bodyweight load defaults to zero with explicit weighted variation selection; the backend accepts weighted holds while preserving zero repetition volume.

Local progression never awaits backend acknowledgement. Existing durable outbox commands retain stable set/session IDs for retries. The browser regression completes offline, refreshes during rest and at summary, reconnects and verifies exactly three backend sets. The normal developer servers were stopped at verification and were restarted; a stopped API can explain Retry sync, but account-specific conflicts still require the displayed error to be reviewed.

Verification: full frontend suite **44 passed**; focused progression suite **11 passed** after adding one additional legacy-recovery case (45 distinct frontend tests total). Full browser suite **4 passed**. Backend **19 passed, 1 PostgreSQL test skipped**. Production build/typecheck passed; editor reported no errors. Existing bundle/annotation and Alembic warnings remain. Tests use disposable storage; no database migration or user-data reset in this fix.

Implementation: [session state](frontend/src/store/useAppStore.ts), [workout page](frontend/src/pages/WorkoutSessionPage.tsx), [live trainer](frontend/src/pages/LiveTrainerPage.tsx), [set type](frontend/src/types/fitness.ts), [backend validation](backend/app/schemas/fitness.py).
Regression coverage: [state tests](frontend/src/store/workoutProgression.test.ts), [page tests](frontend/src/pages/WorkoutSessionPage.test.tsx), [browser flow](frontend/e2e/workout-progression.spec.ts), [backend tests](backend/tests/test_api_and_logic.py).

## Prior foundation verification — 2026-12-15

The following records the preceding checkpoint, not the later progression patch. See [audit](PROJECT_AUDIT.md) and [plan](UPGRADE_PLAN.md).

## Completed

Stabilization and locally verifiable reliability/guidance foundations implemented. Existing stack/design retained; no rebuild, redesign, push or deployment. Repairs include compile/startup, onboarding/navigation, animation seeking/structural checks, durable offline/account-safe writes, idempotent APIs, history/auth guards, timed holds/pause accounting, recommendation parity, editorial guidance, camera/worker lifecycle, migrations and deployment wiring.

## Preservation

Pre-repair Git checkpoint: **0180dd9**; earlier 86db989 retained. Completed phase is saved in a subsequent commit (git log -1 identifies it). Git identity is command-scoped Codex Audit; no global Git changes.

Environment files, databases/sidecars/backups, keys, dependencies and generated outputs are ignored. [Config templates](config) intentionally contain sanitized examples. Candidate-path/common-credential scans supplement exclusions, not exhaustive secret detection.

Development database is now **0003_timed_sets**. Copy rehearsal and post-migration checks preserved counts/hashes of every pre-existing column value; integrity/FK checks and Alembic drift checks passed. Whole-file hash changed because schema changed. Ignored backups:

- backend/fitsim_dev.pre-index-20261215-115518.db
- backend/fitsim_dev.pre-upgrade-20261215-234647-897699.db

Legacy test database was not migrated/reset: SHA-256 remains **4AE09BD2E7E1367F23D32FAD5CD18DBD900DFEE104D964B7578586DCB72F9C23**. Shared-browser storage was not cleared. [Migration helper](backend/scripts/migrate_sqlite_safely.py) defaults to rehearsal; --apply backs up before changing a quiet, versioned database; unversioned files are refused.

## Final checks

| Check | Result |
|---|---|
| Clean npm ci | Passed |
| Compiler/layout | TypeScript 5.6.3 to **7.0.2**, plain typescript, not side-by-side |
| npm run lint | Passed; tsc -b, not ESLint |
| npm run build | Passed, Vite 6.4.6 |
| npm test | **32 passed / 9 files** |
| Backend pytest | **18 passed, 1 skipped** (PostgreSQL unavailable) |
| Playwright Chromium | **3 passed**, including offline timed-workout reload/reconnect |
| Browser console | Flows assert no console errors/page exceptions |
| API persistence | Disposable API verifies profile/plan/session/set/completion/coach |
| Migration checks | Existing values, integrity, foreign keys and schema parity passed |
| npm audit | **0 known vulnerabilities** at verification |
| Editor Problems | No errors |
| Docker/hosted services/remote CI | Not executed |

Immediately before compiler upgrade, TypeScript 5.6.3 build/typecheck, 32 frontend tests and 3 browser tests passed. These gates also passed with TypeScript 7 after clean installation. Explicit rootDir/types and compatible React/Three/Node declarations were updated. No ts-ignore/ts-nocheck suppression or strictness reduction introduced.

Non-failing warnings: large Three.js/charts chunks, dependency annotations/deprecations and Alembic path_separator fallback. Advisory output is time-specific.

## Reproduce

From [frontend](frontend): npm ci; npm run lint; npm run build; npm test; npm run test:e2e.
From [backend](backend): .venv/Scripts/python.exe -m pytest -q (Windows), or python -m pytest -q in the configured environment. Install from [backend lockfile](backend/requirements.lock.txt). Browser tests require Chromium and start isolated servers. PostgreSQL contract tests require a dedicated disposable TEST_POSTGRES_URL, never user data.

## Remaining

Realistic licensed GLBs and reviewed movement/contact/retargeting; measured angle overlays; real-camera benchmarks; complete reviewed periodization/readiness curriculum; durable activation/deletion and conflict resolution; hosted services/PostgreSQL/Docker/deployment verification; bundle/performance profiling and catalog-update policy. These are not claimed complete. No UI redesign undertaken.
