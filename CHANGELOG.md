# Changelog

## 2026-12-23 — Active Workout automatic progression

- Rest expiry and Skip Rest now use the same saved set count to start the next set, load the next unfinished exercise, or open the completion summary. The countdown names the upcoming exercise.
- Rest survives refresh and route changes. Reselecting the current exercise no longer cancels a rest, and turning Auto Advance back on releases an elapsed rest immediately.
- The 3D preview resumes for the new set, with fresh exercise-specific inputs on a movement change. Stale countdowns from another tab no longer roll back newer sets, and saving after refresh replaces the in-progress history entry.

## 2026-12-23 — Personalized AI Coach and confirmed workout actions

- Added a mobile and desktop coaching conversation, daily readiness shared with the planner, weekly training summaries, exercise records and links to the exercise guides and 3D demonstrations.
- Added one-time workout previews, equipment-aware replacements and weekly schedule exchanges. Starting a session and saving plan changes are separate, explicit actions. The latest saved edit can be undone on the coach page.
- Added authenticated coaching context, linked conversation deletion and retryable schedule writes. Corrected demo plank units, one-off workout synchronization and duration estimates after edits. No database migration.
- Added [coach tests](frontend/e2e/coach.spec.ts) and [implementation notes and verification](DEVELOPMENT_STATUS.md).

## 2026-12-23 — Studio reuse, browser compatibility and validation

- Kept the renderer and parsed athlete mounted between embedded exercises; reset the motion, clock, equipment and camera without resetting workout history. Added reduced-motion playback and a no-WebGL path that skips athlete downloads.
- Corrected mobile drawer focus and WebKit photo storage while retaining original image bytes, old Blob records and account isolation.
- Added local batch posture comparisons, a privacy-conscious aggregate export and revision-specific simulation evidence checks. No professional reviews or camera accuracy results were generated.
- Added cross-engine tests, repeated WebGL switch/recovery checks and a startup readiness probe. See [current verification](DEVELOPMENT_STATUS.md).

## 2026-12-22 — Catalog coverage, planning and tracking

- Added 14 rig-specific actions to both athletes, cable/press/pull-up equipment and framing. Extended the browser camera matrix to all 19 movements. Held countdowns use the entered seconds.
- Added the four-week planner, readiness, effort-aware progression, recomposition, filtered substitutions, equipment presets and favorites.
- Added jumping-jack counting, voice cues and frame-level benchmark labels; no camera accuracy claim.
- Added the nutrition journal, activity calendar, milestones, device-only photos and in-app reminders.
- Preserved occurrence times and account-specific rejected changes. Added hosted recovery, deployment checks, PostgreSQL schema parity, standalone workout endpoints, catalog refresh and a restore drill.
- See [current verification](DEVELOPMENT_STATUS.md) and [deployment steps](docs/DEPLOYMENT.md).

## 2026-12-16 — Professional-upgrade brief, stability and workspace UI pass

### Behavior and interface

- Starting a scheduled or quick workout resumes an existing unfinished session. Logged sets, rest deadlines and completion-summary state are not overwritten by another entry point.
- Desktop sidebar collapses to an accessible icon rail and remembers its preference. Mobile drawer retains full labels, focus restoration and Escape handling independently of the desktop preference.
- Dashboard presents actual completed-session statistics for the local Monday–Sunday week, excluding abandoned and future-dated sessions. Multiple sessions on one day count as one training day. Bodyweight/holds remain visible in set counts without fabricated external-load volume.
- Weekly training-day progress reflects the configured schedule, with recovery-oriented wording.
- Consistent workspace headings, announced route loading, styled error recovery, readable primary buttons in both themes, and larger shared action targets.
- Theme is restored before React renders, including public routes; unavailable preference storage does not crash the toggle or sidebar.
- Active workout has an explicit Previous Exercise action, a full-width mobile Complete Set action, current-step semantics and larger queue controls. Existing state-machine protections remain unchanged.
- Fixed Live Trainer horizontal overflow from the benchmark file input and protected its small-screen camera controls from clipping.
- Fixed the public document title separator. No new dependencies or database migrations.

### Files changed

- Navigation/theme/layout: [AppShell](frontend/src/components/layout/AppShell.tsx), [ThemeToggle](frontend/src/components/ui/ThemeToggle.tsx), [Button](frontend/src/components/ui/Button.tsx), [styles](frontend/src/index.css), [entry point](frontend/src/main.tsx), [document](frontend/index.html), [route loading](frontend/src/App.tsx), [error boundary](frontend/src/components/AppErrorBoundary.tsx).
- Dashboard: [page](frontend/src/pages/DashboardPage.tsx), new [calendar-week summarizer](frontend/src/engine/dashboardSummary.ts) and [tests](frontend/src/engine/dashboardSummary.test.ts).
- Workout safety: [store](frontend/src/store/useAppStore.ts), [regression](frontend/src/store/workoutProgression.test.ts), [workout page](frontend/src/pages/WorkoutSessionPage.tsx).
- Responsive trainer: [LiveTrainerPage](frontend/src/pages/LiveTrainerPage.tsx), [benchmark panel](frontend/src/components/PoseBenchmarkPanel.tsx).
- Heading consistency: [coach](frontend/src/pages/AiCoachPage.tsx), [library](frontend/src/pages/ExerciseLibraryPage.tsx), [muscle explorer](frontend/src/pages/MuscleExplorerPage.tsx), [profile](frontend/src/pages/ProfilePage.tsx), [progress](frontend/src/pages/ProgressPage.tsx), [settings](frontend/src/pages/SettingsPage.tsx), [studio](frontend/src/pages/SimulationStudioPage.tsx), [planner](frontend/src/pages/WorkoutPlannerPage.tsx).
- New [workspace browser regression](frontend/e2e/workspace.spec.ts): sidebar/theme refresh, desktop/tablet/mobile navigation, focus restoration, empty-state reset, all workspace route widths and light-theme button contrast. Screenshots are local ignored test outputs, not tracked assets.
- Documentation: this changelog, [plan](UPGRADE_PLAN.md), [status](DEVELOPMENT_STATUS.md), [audit](PROJECT_AUDIT.md), [README](README.md).

### Validation and open gates

See [development status](DEVELOPMENT_STATUS.md) for final run results. Realistic GLBs, reviewed animations and camera accuracy are not delivered by this UI pass. Nutrition, expanded curriculum, hosted deployment and other later-phase requirements remain explicitly open in the plan. Original user databases and environment files were not changed.
## 2026-12-16 — Skeletal workout studio and session preview

- Replaced the procedural mannequin with two locally bundled skinned athletes and five custom-baked exercise actions. The other exercises show written guidance.
- Added frame stepping, scrubbing, zoom, fullscreen, studio views, measured joint readings, stable timed holds and an expandable preview synchronized with workout progression.
- Added clip/contact regression checks, Chromium coverage, [asset instructions](docs/3D_ASSET_GUIDE.md) and [verification results](SIMULATION_STATUS.md). No session schema or user data migration.
