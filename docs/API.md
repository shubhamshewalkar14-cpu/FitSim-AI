# FitSim AI — REST API Documentation (`/api/v1`)

All authenticated endpoints require `Authorization: Bearer <supabase_jwt>` (in local development with `ALLOW_DEV_FALLBACK_AUTH=true` and `APP_ENV=development`, `X-Dev-User-Id: <uuid>` may be used for testing).

## Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/health` | Public | Service health check (`{"status":"ok"}`). |
| `GET` | `/api/v1/profile` | Required | Retrieve authenticated athlete profile & preferences. |
| `PUT` | `/api/v1/profile` | Required | Update profile, onboarding status, equipment, and limitations. |
| `GET` | `/api/v1/profile/export` | Required | Export user workout plans, sessions, and PRs. |
| `DELETE` | `/api/v1/profile` | Required | Permanently delete user profile and cascading records. |
| `GET` | `/api/v1/exercises` | Public | Paginated exercise list with `search`, `muscle`, `equipment`, `difficulty` filters. |
| `GET` | `/api/v1/exercises/{id}` | Public | Exercise detail by UUID or slug (e.g., `barbell-squat`). |
| `GET` | `/api/v1/exercises/{id}/simulation` | Public | 3D animation asset manifest, phases, camera preset, and equipment model. |
| `GET` | `/api/v1/muscles` | Public | List all 11 muscle groups with function summaries and training tips. |
| `POST` | `/api/v1/workout-plans/generate` | Required | Generate and save a deterministic workout plan (`split_type`, `custom_name`, `custom_exercise_slugs`). |
| `GET` | `/api/v1/workout-plans` | Required | List user's saved workout plans. |
| `GET` | `/api/v1/workout-plans/{id}` | Required | Get single plan (enforces `user_id` ownership). |
| `PUT` | `/api/v1/workout-plans/{id}` | Required | Rename or activate a workout plan. |
| `DELETE` | `/api/v1/workout-plans/{id}` | Required | Delete a workout plan. |
| `POST` | `/api/v1/workout-sessions` | Required | Start a new workout session (`title`, optional `plan_id`, `day_id`). |
| `GET` | `/api/v1/workout-sessions` | Required | List user's workout sessions (`limit`, `offset`). |
| `POST` | `/api/v1/workout-sessions/{id}/sets` | Required | Log a completed set (`exercise_slug`, `set_number`, `reps`, `weight_kg`, `tracking_source`) and auto-update PRs. |
| `POST` | `/api/v1/workout-sessions/{id}/complete` | Required | Mark session complete with `duration_seconds`, `perceived_difficulty`, and `notes`. |
| `POST` | `/api/v1/pose-summaries` | Required | Store aggregated rep/confidence summary from Live AI Trainer (no video). |
| `GET` | `/api/v1/pose-summaries` | Required | List user's saved Live AI Trainer pose summaries. |
| `GET` | `/api/v1/analytics/overview` | Required | Completed workouts, total sets, total reps, external volume (kg), duration. |
| `GET` | `/api/v1/analytics/progress` | Required | Body weight measurement history. |
| `POST` | `/api/v1/analytics/progress` | Required | Record a new body weight measurement. |
| `GET` | `/api/v1/personal-records` | Required | Best sets and estimated 1RMs per exercise. |
| `POST` | `/api/v1/coach/chat` | Required | Contextual AI fitness Q&A (Gemini API or deterministic fallback + safety guardrails). |

## Standard Error Responses

- `401 Unauthorized`: Missing or invalid JWT token.
- `404 Not Found`: Resource does not exist or belongs to another user.
- `422 Unprocessable Entity`: Pydantic schema validation failure (e.g., negative reps or invalid age).
- `429 Too Many Requests`: Per-client sliding window rate limit exceeded.
