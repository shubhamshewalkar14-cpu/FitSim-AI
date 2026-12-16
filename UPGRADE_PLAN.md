# FitSim AI — upgrade plan

Updated 2026-12-16. Preserve existing architecture, data and design.

## Completed phases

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

## Curriculum and later design

Expand professionally reviewed regressions, prerequisites, progression, deload/readiness and beginner-to-advanced programs; validate timing against real sessions. A visual redesign remains outside the original no-redesign scope until explicitly changed.

## Release gate

Relevant CI passes; deployment verified; secret/data exclusions retained; migration backups/rehearsal verified; no account-isolation/data-loss defect; movement/accuracy claims match evidence. No push or deployment performed.
