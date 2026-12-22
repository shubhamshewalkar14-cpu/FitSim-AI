# FitSim AI simulation status — 2026-12-16

**Implemented in the existing application; technical verification is not a professional form review.** Open the [local studio](http://127.0.0.1:5173/simulation/barbell-squat) after signing in or entering Demo Mode. No manual download, paid asset or additional runtime service is required for the five exercises.

## 1. Rig and rendering

- Checkpoint: local branch `checkpoint/pre-skeletal-studio-3852401` at `3852401`. The pre-change tree was clean; environment files, secrets and local databases were checked before creating the branch. No database migration, profile reset, history rewrite, push or deployment was performed.
- Diagnosis: the live [manifest](frontend/public/models/manifest.json) referenced missing models and motion files. The alternate [catalogue](frontend/public/assets/manifest.json) did not supply binaries to this loader. The old renderer substituted a procedural body when loading failed. The procedural player was removed; invalid, missing and unsupported clips now leave written guidance visible.
- Two local, clothed skinned GLBs: [male](frontend/public/models/avatars/male_athlete.glb) (6,407,972 bytes, 54,050 triangles) and [female](frontend/public/models/avatars/female_athlete.glb) (6,503,832 bytes, 55,892 triangles). Each has 73 skin joints and 27 skinned primitives. The athlete choice persists in the browser tab, independently of account and workout data.
- Source: [Ara 3D Gen](https://github.com/olatunde85/3d-gen) 0.29.1. The [pinned asset notice](https://github.com/olatunde85/3d-gen/blob/84334fbdf7a9d4f77f73daf62184db96ead2fe70/scripts/ASSETS_LICENSE.txt) documents CC0 MakeHuman-derived data and permitted commercial/noncommercial use of exports. Only the exercise-specific source actions were selected, not unrelated motion-capture clips. [Reproduction commands and Blender workflow](docs/3D_ASSET_GUIDE.md) include the tracked presets and output destinations.
- React Three Fiber, Three.js, Drei and AnimationMixer remain in the existing Vite/React application. Local softboxes, key/fill/rim lighting, ground shadows and a matte platform require no external HDRI. Loading percentages indicate pipeline stages, not measured network bytes.

## 2. Motion pipeline

| Exercise | Embedded action | Duration | Contact and timing |
|---|---|---:|---|
| Barbell squat | Barbell back squat | 4.8 s | Fixed stance, knee poles, upper-back fabric anchor and two-hand IK |
| Push-up | Push-ups | 4.0 s | Ankle pivot, planted wrists, flattened fingers and controlled return |
| Dumbbell bicep curl | Dumbbell curls | 4.6 s | Two grip-relative weights, curl before controlled lowering |
| Plank | Plank | 30 s studio default | Identical endpoint poses, no cyclic motion; session target overrides duration |
| Bench press | BenchPress_Cycle | 4.8 s | Custom supine pose, fixed bench, foot targets and bilateral IK following a shallow curved bar path |

[Offline baking](frontend/scripts/bake-workouts.mjs) adapts the source poses to each skeleton, clamps two-link reach, retimes transitions and samples quaternion tracks at 30 fps. The [runtime loader](frontend/src/components/simulation/SimulationAssetLoader.tsx) accepts named embedded or separate clips, validates the skeleton and tracks, and maps common bone aliases. Imported rigs with different rest axes, proportions or prop conventions may require re-baking. There is no claim of universal retargeting, physical collision simulation or joint safety certification.

## 3. Studio

[The shared player](frontend/src/components/simulation/SimulationCanvas.tsx) supports play/pause, restart, timeline and phase seeking, previous/next 30 fps frame, 0.25×/0.5×/1×/2× speeds, perspective/front/side/rear views, orbit, zoom, fullscreen, skeleton and measured left/right interior joint angles. Timed holds use a wall clock and stop at zero; speed and frame controls are omitted for static holds. Instructions, breathing, equipment, common mistakes and target muscle lists follow the selected exercise.

**No fabricated activation data.** The supplied meshes have skin and garments, not segmented muscles. The highlight control is therefore hidden on both bundled athletes. Explicitly mapped skinned regions on compatible imports can be highlighted separately for primary and secondary muscles. A test covers shared-material isolation and restoration.

## 4. Active Workout

[Active Workout](frontend/src/pages/WorkoutSessionPage.tsx) uses the same player, keyed by session, queue position and exercise. Expand studio keeps the same canvas; no second player or session is started. Rest, workout pause and pending manual advancement suspend playback. Completing or skipping rest still uses the existing store's transition logic. A new plank set starts ready for Play; the countdown is a demonstration, not an automatically logged set. The editable actual duration controls the saved record. Refresh restores workout progress and rest deadlines, not the in-progress demonstration playhead.

All five actions are present in each athlete download, so subsequent motions require no separate clip fetch. The loader retains at most two bundled avatar byte buffers; per-mount scenes, textures, skeletons, mixers, helpers, timers and aborted work have cleanup paths. Unsupported exercises do not load a different demonstration.

## Verification

| Check | Result |
|---|---|
| Local Vite and FastAPI | Studio returned HTTP 200 on port 5173; [health](http://127.0.0.1:8000/api/v1/health) reported OK. Browser regression tests used isolated ports 5174/8001 and test data. |
| TypeScript and production build | Passed. Non-blocking Zod annotation and large Three.js/chart chunk warnings remain. |
| Vitest | 59 passed in 15 files, including phase/manifest consistency, mapped materials, session logic, retry and progression. |
| [Rig checks](frontend/scripts/check-workouts.mjs) | All 10 athlete/action pairs passed. 61 samples per pair, loop endpoints, normalized quaternions, static hold and movement excursion. Foot joint and push-up wrist drift under 2 mm; max measured local grip drift 4.4 mm. These are joint/prop checks, not proof of perfect skin contact. |
| [Chromium](frontend/e2e/simulator.spec.ts) | Eight browser tests passed across the suite. Checked all five actions in front, side and rear views, screenshots, playback, seek/step, speed selection, orbit, zoom, fullscreen, layers, athlete switch and written fallback. Separate mobile run loaded all five on the second athlete and recovered from malformed local imports. |
| Workout progression | Six logged sets over all five exercises, including two plank sets, rest expiration, Skip Rest, refresh during rest, pause/resume, expansion, summary and save. Existing offline/reconnect tests verified backend synchronization without duplicate records. |
| FastAPI pytest | 20 passed; one disposable PostgreSQL contract skipped because no test PostgreSQL service was supplied. Alembic emitted a configuration deprecation warning. |
| Asset audit | 0 missing configured resources, 0 incomplete license records. Exit 2 remains intentional: **all five actions lack recorded qualified review**. |

### Rendering observations and limits

Headless Chromium with SwiftShader, Vite dev server, approximately 4.5 seconds of squat playback after warmup. A browser probe counted animation frames containing WebGL indexed draws. Desktop 1450×955: **15.2 draws-bearing frames/s**; emulated mobile 390×844 at device scale 2: **16.4/s**. Both had zero horizontal overflow and zero sampled redraws while idle/paused. The static mobile plank averaged about 0.5 draw frames/s during the sampling window while its countdown continued. These are short software-rendering samples, **not physical-device GPU benchmarks**. Playback reduces pixel density under sustained low frame rates; compact/mobile views use smaller shadow maps. Physical phone testing, longer GPU/memory profiling and further optimization remain worthwhile.

### Outstanding work

1. Obtain a qualified exercise-by-exercise review for both physiques, including joint paths, grip, bench clearance, soft-tissue/clothing intersections and camera visibility. Plates naturally obscure parts of the arms in exact side views; orbit for another angle. Record real evidence using the [validation workflow](docs/VALIDATION_WORKFLOW.md).
2. The other 14 catalogue exercises have written guidance but no bundled action. No segmented anatomy asset is installed. Add reviewed motions and anatomical meshes deliberately, not with generic motion or whole-body tinting.
3. Browser testing does not validate live-camera posture accuracy. Physical iOS/Android and non-Chromium performance, extended leak testing and the optional PostgreSQL environment remain unverified.
