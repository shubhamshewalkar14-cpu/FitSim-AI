# FitSim AI — upgrade plan

Updated 2026-12-15. Preserve existing architecture, data and design.

## Completed phases

1. Stabilization: safe checkpoint, audit, compile/startup fixes, missing components, onboarding/navigation and isolated tests.
2. Reliability/guidance foundation: additive migrations and backups; ownership/idempotency/concurrency guards; durable account-scoped writes; history/auth protection; timed holds; recommendation parity; level checklists; structural animation and camera lifecycle fixes; dependency updates, locking and deployment/CI wiring.

Acceptance evidence: 32 frontend tests, 18 backend tests, 3 Chromium flows, typecheck/build and zero-advisory npm audit. PostgreSQL skipped locally. See [status](DEVELOPMENT_STATUS.md).

## Next: remaining correctness and external validation

| Work | Acceptance gate |
|---|---|
| Queue plan activation/deletion; define abandoned-session lifecycle | Offline/reload/reconnect tests without silent loss |
| Conflict resolution and event timestamps | Recoverable 409/422 UI, documented merge policy and client occurrence times |
| Hosted Supabase/Gemini | Confirmation/refresh/sign-out/JWKS rotation and account-isolation tests against configured services |
| PostgreSQL/Docker | Run service contract tests, migrations/cascades/concurrency and SPA/API/auth smoke tests |
| Catalog lifecycle | Non-destructive versioned update policy and cross-stack fixtures |

Committed CI configuration is not remote CI success.

## Realistic simulation and validated posture

Obtain licensed rigged humans/props and exercise clips with license metadata. Establish canonical skeleton/rest-pose contracts; reconcile retargeting; measure bone angles; validate contacts/clipping/phases with qualified reviewers. Benchmark annotated real-camera recordings across devices, lighting, angles and occlusion. Profile mobile frame time and repeated asset-swap memory behavior.

No production GLBs or annotated recordings were available. Structural/synthetic tests do not establish movement correctness or camera accuracy.

## Curriculum and later design

Expand professionally reviewed regressions, prerequisites, progression, deload/readiness and beginner-to-advanced programs; validate timing against real sessions. A visual redesign remains outside the original no-redesign scope until explicitly changed.

## Release gate

Relevant CI passes; deployment verified; secret/data exclusions retained; migration backups/rehearsal verified; no account-isolation/data-loss defect; movement/accuracy claims match evidence. No push or deployment performed.
