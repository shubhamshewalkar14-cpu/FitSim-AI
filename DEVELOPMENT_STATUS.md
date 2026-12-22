# FitSim AI — development status

## Professional-upgrade brief — 2026-12-16, latest verification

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
> **Simulator update, 2026-12-16:** [Simulation status](SIMULATION_STATUS.md) supersedes the earlier 3D inventory and fallback notes below. Two athletes and five embedded actions now ship; qualified movement review is still outstanding.
