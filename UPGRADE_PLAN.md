# FitSim AI — upgrade plan

Updated 2026-12-23. The existing product and its data model have been extended, not replaced. See [current results](DEVELOPMENT_STATUS.md) and [simulation evidence](SIMULATION_STATUS.md).

| Phase | Implemented | Remaining acceptance gate |
|---|---|---|
| 1–2. Reliability and UI | Progression and recovery retained. Drawer focus, keyboard playback, reduced motion, photo persistence and written fallback tested across Chromium, Firefox and WebKit. | Physical device, screen reader and independent accessibility review. |
| 3. Simulation | Both rigs and 19 motions checked in three views. Per-player rig reuse, switch stress, context recovery and version-specific review checks. | Qualified assessment of both rigs and all 19 actions; mapped anatomical surfaces before enabling highlighting on these athletes. |
| 4. Planning | Four-week program, shared daily readiness, recovery, swaps, equipment presets, recomposition, shared recommendation cases and prior effort. The coach adds local training reports, one-off previews, confirmed substitutions and schedule changes with undo. | Coaching review and longitudinal validation of timing, eligibility and progression. |
| 5. Services | Recovery route, synchronization conflicts and event times, journal, versioned seed refresh, real PostgreSQL migration/concurrency tests. | Hosted sign-in, confirmation, password recovery, token renewal and Gemini tests using an authorized staging tenant. |
| 6. Live trainer | Six counters, optional frame warning labels, separate development/held-out replay and local subgroup export. | Run the [comparison workflow](docs/VALIDATION_WORKFLOW.md) with consented, independently annotated real recordings and evaluate errors across cameras and participant groups. |
| 7–8. Library and tracking | Favorites, sorting, local preferences, food and water journal, calendar, milestones, device-only photos and reminders. | Dietitian review before expanding group estimates into dish-specific or personalized recommendations. |
| 9. Release | Startup readiness, safe SQLite upgrade, CI container and browser checks, lazy-loading verification and local WebGL handle sampling. | Docker and remote CI execution, physical Android/iOS GPU and long-duration memory testing, hosted monitoring and restore rehearsal in the actual deployment. |

Software tests alone cannot clear external review gates. Do not record invented sign-offs or substitute synthetic camera data for reviewed observations.

## Earlier completed foundation work

1. Stabilization: safe checkpoint, audit, compile/startup fixes, missing components, onboarding/navigation and isolated tests.
2. Reliability/guidance foundation: additive migrations and backups; ownership/idempotency/concurrency guards; durable account-scoped writes; history/auth protection; timed holds; recommendation parity; level checklists; structural animation and camera lifecycle fixes; dependency updates, locking and deployment/CI wiring.

3. Progression/reliability and validation tools: automatic workout progression; durable plan activation/deletion and abandonment; Settings recovery controls; measured avatar geometry; local annotated-landmark replay; provenance audit; Windows startup helper.

Historical test totals are recorded in the [development log](DEVELOPMENT_STATUS.md). Local verification is not remote CI or deployment approval.
