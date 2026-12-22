# FitSim AI — upgrade plan

Updated 2026-12-16. Preserve existing architecture and data. The latest professional-upgrade brief explicitly authorizes UI redesign, superseding the earlier no-redesign scope.

## Current brief: ordered implementation and acceptance gates

| Phase | Status | Acceptance / next work |
|---|---|---|
| 1. Audit, bugs, progression | Reverified; additional session-overwrite fix implemented | Existing state machine, offline retries and refresh regressions retained. Starting any workout resumes unfinished work instead of overwriting it. |
| 2. UI/UX | Shared workspace/dashboard pass implemented and tested | Persistent collapsible desktop navigation, full mobile drawer, accessible loading/recovery, consistent headings/touch targets, light-theme contrast, calendar-week statistics, mobile route overflow tests. This is an incremental redesign, not a claim of exhaustive usability/accessibility certification. |
| 3. Realistic simulation | Blocked on assets and review | Asset audit: 13 files absent, 13 incomplete provenance records, 5 exercise clips without recorded review. Supply licensed rigged male/female avatars, props and exercise-specific clips; validate retargeting, contact and technique before representing them as verified. |
| 4. Advanced planner | Existing foundation; new expansion pending | Reviewed multi-week templates, readiness/deload rules, substitutions, body recomposition and home/gym onboarding; cross-stack recommendation fixtures. |
| 5. Backend integration | Existing foundation; hosted verification pending | Secure hosted auth/recovery, PostgreSQL concurrency/migrations and deployment service contracts; nutrition persistence when its schema is implemented. |
| 6. Live AI trainer | Existing local inference and benchmark foundation | Annotated camera recordings, device/lighting/body-type coverage, per-exercise accuracy evidence; jumping-jack support and voice feedback remain pending. |
| 7. Library/nutrition | Existing exercise catalog; nutrition not implemented | Reviewed Indian-food reference data, bounded estimated targets, preferences, meal/water persistence and reports; favorites/sorting. |
| 8. Analytics/gamification | Existing workout analytics; expanded features pending | Real-data measurements/calendar/photos, recovery-aware achievements and configurable reminders; no fabricated goals or XP. |
| 9. Release preparation | Local tests/build available; production gate open | Mobile GPU profiling, larger bundle reduction, service monitoring, backup restore drills, hosted auth and Docker/PostgreSQL smoke tests. |

Do not skip the requested phase ordering or label later foundations as completed phases. The local environment can validate software behavior, but cannot establish exercise correctness, camera accuracy or asset redistribution rights without the missing evidence. See [changelog](CHANGELOG.md) for this implementation and [validation workflow](docs/VALIDATION_WORKFLOW.md) for the next gate.

## Earlier completed foundation work

1. Stabilization: safe checkpoint, audit, compile/startup fixes, missing components, onboarding/navigation and isolated tests.
2. Reliability/guidance foundation: additive migrations and backups; ownership/idempotency/concurrency guards; durable account-scoped writes; history/auth protection; timed holds; recommendation parity; level checklists; structural animation and camera lifecycle fixes; dependency updates, locking and deployment/CI wiring.

3. Progression/reliability and validation tools: automatic workout progression; durable plan activation/deletion and abandonment; Settings recovery controls; measured avatar geometry; local annotated-landmark replay; provenance audit; Windows startup helper.

Latest acceptance evidence: 55 frontend tests, 20 backend tests, 5 Chromium flows, typecheck/build. PostgreSQL skipped locally. See [status](DEVELOPMENT_STATUS.md). Earlier npm audit found no advisories; it was not rerun for this code-only phase.

## Next: remaining correctness and external validation

| Work | Acceptance gate |
|---|---|
| Broader cross-device/offline reconciliation | Extend beyond current account-scoped queue and idempotent activation/deletion/abandonment |
| Conflict resolution and event timestamps | Recoverable 409/422 UI, documented merge policy and client occurrence times |
| Hosted Supabase/Gemini | Confirmation/refresh/sign-out/JWKS rotation and account-isolation tests against configured services |
| PostgreSQL/Docker | Run service contract tests, migrations/cascades/concurrency and SPA/API/auth smoke tests |
| Catalog lifecycle | Non-destructive versioned update policy and cross-stack fixtures |

Committed CI configuration is not remote CI success.

## Realistic simulation and validated posture

Obtain licensed rigged humans/props and exercise clips with license metadata. Establish canonical skeleton/rest-pose contracts; reconcile retargeting; validate contacts/clipping/phases with qualified reviewers. Geometric angle measurement and a recorded-landmark benchmark are now implemented, but real rigs and annotated recordings must still be supplied and evaluated. Profile mobile frame time and repeated asset-swap memory behavior. Follow [validation workflow](docs/VALIDATION_WORKFLOW.md).

No production GLBs or annotated recordings were available. Structural/synthetic tests do not establish movement correctness or camera accuracy.

## Curriculum

Expand professionally reviewed regressions, prerequisites, progression, deload/readiness and beginner-to-advanced programs; validate timing against real sessions. UI redesign is now authorized and has begun in the current ordered plan above.

## Release gate

Relevant CI passes; deployment verified; secret/data exclusions retained; migration backups/rehearsal verified; no account-isolation/data-loss defect; movement/accuracy claims match evidence. No push or deployment performed.
> **Simulator update, 2026-12-16:** [Simulation status](SIMULATION_STATUS.md) supersedes the earlier 3D inventory and fallback notes below. Two athletes and five embedded actions now ship; qualified movement review is still outstanding.
