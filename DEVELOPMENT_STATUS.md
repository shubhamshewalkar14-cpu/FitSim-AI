# FitSim AI — development status

Verified 2026-12-15. Replaces earlier stale status. See [audit](PROJECT_AUDIT.md) and [plan](UPGRADE_PLAN.md).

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
