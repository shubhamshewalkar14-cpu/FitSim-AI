# FitSim AI project audit

**Scope:** existing application, December 14, 2026. Build, browser, API and migration checks used the existing application, not a replacement implementation.

## Architecture and route coverage

React 18, TypeScript and Vite serve a lazy-loaded SPA. Zustand persists client state; React Router gates private routes on local authentication and onboarding. React Hook Form and Zod validate forms. Three.js is integrated through Fiber and Drei. FastAPI exposes 25 operations under /api/v1 through one router; SQLAlchemy owns persistence. Development uses SQLite; PostgreSQL/psycopg is a deployment path. Supabase authentication and Gemini coaching are optional integrations, not the local database or the recommendation engine.

| Screens | Implementation and limits |
|---|---|
| Landing, login, register, onboarding | Public entry points and protected onboarding. With no Supabase configuration the local path is not password-backed identity. Registration and onboarding exercised locally; hosted login not verified. |
| Dashboard, planner, workout session, progress | Persisted store plus asynchronous API calls, generated days, set logging, derived volume/PRs and charts. A successful UI transition alone does not prove a write reached the server. |
| Library, exercise detail, muscle explorer | Bundled exercise and muscle data; separate backend seeds can diverge. Explorer is a simplified diagram, not a segmented anatomical model. |
| Simulation studio | Manifest loader, skeletal retargeting, mixer, camera, attachments and procedural fallback. No avatar, animation or equipment GLBs ship with this checkout. |
| Live trainer | MediaPipe landmarks plus confidence gating, joint angles and a rep-counting state machine. Synthetic mode tests the UI without validating live camera accuracy. |
| AI coach, profile, settings | Remote coach with deterministic fallback; profile editing, export and deletion. Local data clearing and successful remote deletion are not equivalent. |

## Principal findings

1. **Account and sync consistency.** In [the store](frontend/src/store/useAppStore.ts), hydration can finish after the initiating account changes. Empty remote lists preserve local lists. Session creation replaces a provisional ID asynchronously: a fast set write can target the provisional ID. Several failures become only an offline flag; remote deletion failures are swallowed. Test account switches, rapid logging, failed deletion and reconnection before treating local state as durable remote history.
2. **Schema lifecycle.** Sixteen ORM tables cover identity/preferences, catalog/animations, plans/days/exercises, sessions/sets, measurements/PRs/pose summaries and conversations/messages. The initial Alembic revision upgrades an empty SQLite database successfully. Alembic check then reports missing ORM indexes, including the unique user/exercise PR index. Startup create_all and seed are not migrations: an existing unversioned database needs inspection before upgrade. No migration was applied to either existing database.
3. **Motion accuracy.** [Procedural poses](frontend/src/components/simulation/proceduralPoses.ts) interpolate hand-authored joint rotations; unknown exercise IDs use squat keyframes. These are not measured movement, foot-contact constraints or validated demonstrations. Unit-tested skeletal plumbing is not evidence of correct motion on a production rig.
4. **Planning and guidance.** Independent [TypeScript](frontend/src/engine/workoutRecommendation.ts) and [Python](backend/app/services/recommendation.py) rules rank a small catalog using equipment, muscle focus, preferences and level; difficulty feedback influences progression. Both sparse-pool branches omit the initial beginner/advanced exclusion. Keyword-based limitations and per-exercise notes do not constitute a progressive curriculum. Custom selections need separate eligibility checks.
5. **Posture.** Live tracking targets squat, curl, push-up, shoulder press and lunges. Landmark confidence and angle transitions estimate reps, not whole-body form. Runtime WASM and model downloads require network availability. Test occlusion, camera angle, partial reps and real-device latency before extending exercise coverage.
6. **Dependencies and performance.** No unreferenced frontend runtime package was found by source-name scan. PostgreSQL and Gemini packages are conditional, not dead. Pytest is used; pytest-asyncio is a removal candidate (current tests use synchronous TestClient). Do not remove optional packages solely because SQLite/demo smoke tests pass. The production build reports chunks above 500 kB; measure studio load separately. The lint script runs TypeScript against an empty solution config, not a full project build.
7. **UI.** The project already has reusable primitives, responsive navigation, charts, reduced motion and lazy routes. The mannequin and limited content are substantive product gaps rather than styling failures. No visual redesign was made.

See [development status](DEVELOPMENT_STATUS.md) for observed failures, fixes and test boundaries.
