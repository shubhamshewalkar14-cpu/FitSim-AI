# FitSim AI — System Architecture

## 1. High-Level Architecture

FitSim AI separates latency-sensitive rendering and computer vision in the browser from persistent state, workout analytics, authorization, and LLM coaching on the FastAPI backend.

```text
Browser (React + Vite)
 ├── UI & State: Zustand (persisted active workout & local state) + TanStack Query
 ├── 3D Studio: React Three Fiber + Three.js + GLTFLoader/AnimationMixer + Procedural Kinematics
 ├── Live CV: MediaPipe Tasks Vision Pose Landmarker (100% browser-local video)
 └── REST Client (Supabase JWT Bearer) ──────────────────────────┐
                                                                 ▼
                                               FastAPI (/api/v1) + Pydantic v2
                                                ├── Supabase JWT Verification & Rate Limiter
                                                ├── Deterministic Recommendation Engine
                                                ├── Gemini AI Coach + Safety Guardrails
                                                └── SQLAlchemy 2 + Alembic ──▶ PostgreSQL (16 tables)
```

## 2. Frontend Architecture

- **Design System**: Dark SaaS palette (`#0B0F14` base, `#151B23` surface, `#1D2630` elevated, `#B5F23D` primary accent, `#F8FAFC` / `#94A3B8` typography in Space Grotesk + Inter).
- **Code Splitting**: All 16 routes use `React.lazy` + `Suspense` with manual vendor chunks (`three-vendor`, `charts-vendor`, `motion-vendor`).
- **Dual 3D Simulation Architecture**:
  - `GlbProductionAvatar` (`SimulationAssetLoader.tsx` + `HumanAvatar.tsx`): Loads rigged `.glb` files via `GLTFLoader` and drives clips with `THREE.AnimationMixer`.
  - `ProceduralDemoAvatar` (`proceduralPoses.ts` + `HumanAvatar.tsx`): Separate articulated joint hierarchy driven by smoothstep + quaternion `SLERP` keyframes, clearly labeled as a non-anatomically-validated demonstration when GLB assets are not hosted.
- **Browser-Local Pose Pipeline (`poseAnalysis.ts`, `LiveTrainerPage.tsx`)**:
  - Acquires webcam stream via `navigator.mediaDevices.getUserMedia` only on explicit user action and stops all media tracks on unmount.
  - Guards `requestAnimationFrame` with `inferenceBusyRef` to prevent overlapping MediaPipe calls.
  - Computes 3-landmark vector dot-product angles, enforces minimum landmark visibility confidence, applies exponential moving average smoothing (`alpha = 0.35–0.38`), and drives exercise-specific finite-state machines with hysteresis and `minPhaseDurationMs` debouncing.

## 3. Database & Security Model

- **16 Normalized Tables** (`backend/app/db/models.py`, migrated via `alembic/versions/0001_initial_schema.py`):
  `profiles`, `user_preferences`, `muscle_groups`, `exercises`, `exercise_muscles`, `exercise_animations`, `workout_plans`, `workout_days`, `workout_plan_exercises`, `workout_sessions`, `workout_sets`, `pose_session_summaries`, `personal_records`, `body_measurements`, `ai_conversations`, `ai_messages`.
- **Ownership Isolation**: Every user-scoped query filters by `user_id` derived from the verified Supabase JWT `sub` claim.
- **Privacy**: No webcam frames leave the browser; users can export or wipe their data from `/settings` or `/api/v1/profile/export` and `DELETE /api/v1/profile`.
