# FitSim AI simulation status — 2026-12-23

**Implemented in the existing application; technical verification is not a professional form review.** Open the [local studio](http://127.0.0.1:5173/simulation/barbell-squat) after signing in or entering Demo Mode. No manual download, paid asset or additional runtime service is required for the 19 catalog exercises.

## Latest verification — 2026-12-23

- A [player](frontend/src/components/simulation/SimulationCanvas.tsx) retains its own parsed athlete and WebGL canvas across the 19 embedded exercises. Changes reset the motion clock, camera, zoom, layers and equipment. Imported clips are exercise-specific. A queued frame from the previous exercise cannot write its timeline position to a new paused clip. Athlete changes and explicit renderer recovery still create fresh instances.
- [Chromium studio and active workout](frontend/e2e/simulator.spec.ts) and [repeat-switch test](frontend/e2e/studio-stress.spec.ts) passed. The two athletes produced **114 camera samples** (19 exercises × three views × two athletes). A real workout flow covered six sets across five exercises, timed holds, rest, refresh, skip and summary/save on disposable data. No replacement GLBs or generic animations were used.
- Three full catalog passes on the second athlete used one canvas. Instrumented WebGL allocation-minus-deletion counts at each pass end: **85 buffers, 24 textures, 17 programs**, unchanged across all three readings. A forced context loss showed written recovery guidance, then retry restored the selected clip and joint overlay. These checks do not measure GPU bytes, general heap growth or prove leak freedom.
- [Keyboard and fallback tests](frontend/e2e/studio-accessibility.spec.ts) passed in Chromium, Firefox and WebKit. With reduced motion, playback waits for input, including after exercise changes. If the WebGL 2 API is missing, the page skips GLB downloads and keeps the written guide available.
- [Draw sampling](frontend/e2e/render-profile.spec.ts) on Chromium software rendering: 13.5 draw-bearing frames/s at 1450×955 and 40.3/s at 390×844 (DPR 2), zero draw frames in each paused window, no horizontal overflow. Short samples are not physical device measurements or a performance trend.
- The [review workflow](docs/VALIDATION_WORKFLOW.md) now checks recorded observations and ties them to the exercise and GLB revision. All 38 technical rig checks passed; **all 19 professional reviews remain open**. No independent joint-path, skin contact or safety certification is implied.

## 1. Rig and rendering

- Checkpoint: local branch `checkpoint/pre-skeletal-studio-3852401` at `3852401`. The pre-change tree was clean; environment files, secrets and local databases were checked before creating the branch. No database migration, profile reset, history rewrite, push or deployment was performed.
- Diagnosis: the live [manifest](frontend/public/models/manifest.json) referenced missing models and motion files. The alternate [catalogue](frontend/public/assets/manifest.json) did not supply binaries to this loader. The old renderer substituted a procedural body when loading failed. The procedural player was removed; invalid, missing and unsupported clips now leave written guidance visible.
- Two local, clothed skinned GLBs: [male](frontend/public/models/avatars/male_athlete.glb) (6,946,340 bytes, 54,050 triangles) and [female](frontend/public/models/avatars/female_athlete.glb) (7,039,500 bytes, 55,892 triangles). Each has 73 skin joints and 27 skinned primitives. The athlete choice persists in the browser tab, independently of account and workout data.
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

The [extended bake](frontend/scripts/extended-motions.mjs) adds dumbbell fly, hammer curl, shoulder press, lateral raise, lat pulldown, bent-over row, pull-up, triceps pushdown, overhead triceps extension, lunges, leg press, Romanian deadlift, crunches and leg raises. Anchors drive the [cable, sled and pull-up equipment](frontend/src/components/simulation/Machine.tsx); the lunge shows a single lead side. A physical asymmetry check or expert movement review is not implied. See the [manifest](frontend/public/models/manifest.json) for clip names and [catalog data](frontend/src/data/exercises.ts) for cues and timings.

[Offline baking](frontend/scripts/bake-workouts.mjs) adapts the source poses to each skeleton, clamps two-link reach, retimes transitions and samples quaternion tracks at 30 fps. The [runtime loader](frontend/src/components/simulation/SimulationAssetLoader.tsx) accepts named embedded or separate clips, validates the skeleton and tracks, and maps common bone aliases. Imported rigs with different rest axes, proportions or prop conventions may require re-baking. There is no claim of universal retargeting, physical collision simulation or joint safety certification.

## 3. Studio

[The shared player](frontend/src/components/simulation/SimulationCanvas.tsx) supports play/pause, restart, timeline and phase seeking, previous/next 30 fps frame, 0.25×/0.5×/1×/2× speeds, perspective/front/side/rear views, orbit, zoom, fullscreen, skeleton and measured left/right interior joint angles. Timed holds use a wall clock and stop at zero; speed and frame controls are omitted for static holds. Instructions, breathing, equipment, common mistakes and target muscle lists follow the selected exercise.

**No fabricated activation data.** The supplied meshes have skin and garments, not segmented muscles. The highlight control is therefore hidden on both bundled athletes. Explicitly mapped skinned regions on compatible imports can be highlighted separately for primary and secondary muscles. A test covers shared-material isolation and restoration.

## 4. Active Workout

[Active Workout](frontend/src/pages/WorkoutSessionPage.tsx) uses the same player, keyed by session, queue position and exercise. Expand studio keeps the same canvas; no second player or session is started. Rest, workout pause and pending manual advancement suspend playback. Completing or skipping rest still uses the existing store's transition logic. A new plank set starts ready for Play; the countdown is a demonstration, not an automatically logged set. The editable actual duration controls both the demonstration countdown and the saved record. Set effort is optional. Refresh restores workout progress and rest deadlines, not the in-progress demonstration playhead.

All 19 actions are present in each athlete download, so subsequent motions require no separate clip fetch. The loader retains at most two bundled avatar byte buffers; per-mount scenes, textures, skeletons, mixers, helpers, timers and aborted work have cleanup paths. Unsupported exercises do not load a different demonstration.

## Verification — 2026-12-22

- FastAPI and Vite ran on isolated ports 8001 and 5174 with disposable account data. A production preview also loaded the leg press from a mobile viewport. TypeScript and Vite build passed. The lazy Three.js core still triggers the large-chunk warning.
- [Rig checks](frontend/scripts/check-workouts.mjs): **38 athlete/action pairs** at 61 samples each. Clip validity, quaternion norms, seams, movement range and static plank were checked. Motion-specific assertions include planted joints, leading lunge stance, sled contact, leg-raise extension and grip-space drift. Maximum sampled local grip drift was 4.4 mm. Joint-space tests do not guarantee skin, hair or equipment clearance.
- [Chromium matrix](frontend/e2e/simulator.spec.ts): 12 browser flows passed across the suite, including 19 actions × three cameras, 57 screenshots. Playback, scrubbing, frames, speeds, orbit, zoom, fullscreen, skeleton, joint overlays, avatar switching, missing entry and invalid local GLB recovery checked. The five-exercise active workout covered six sets, refresh during rest, skipping rest, edited plank duration, pause/resume, summary and save. Both avatars passed automated rig checks; the full screenshot matrix was on the default athlete.
- [WebGL profile](frontend/e2e/render-profile.spec.ts): one 4.5-second Chromium SwiftShader sample after warmup measured **14.9 draw-bearing frames/s** at 1450×955 and **42.8/s** at 390×844, DPR 2. Both measured zero draw frames during a 1.5-second paused interval and zero horizontal overflow. These are software rendering observations, not GPU benchmarks on a real phone. Mobile and compact canvases avoid multisampling.
- [Model audit](frontend/scripts/audit-model-assets.mjs): no missing configured files, no incomplete license metadata, **19 missing professional review records**. Exit 2 is intentional until genuine reviews exist. The absence of missing manifest entries does not imply anatomical segmentation or independently verified technique.

## Still required

1. Qualified assessment of all movements on both physiques, including grip, joint paths, shoe contact, soft tissue, clothing, camera occlusion and exercise variation. The sled blocks some front views and plates can obscure exact side views. Use orbit or the suggested view. See [review workflow](docs/VALIDATION_WORKFLOW.md).
2. Licensed, mapped anatomical meshes for muscle highlighting on the bundled avatars. No whole-body tint or invented activation values are used.
3. Consented camera benchmarks, physical iOS/Android and longer memory/GPU stress tests. Desktop Playwright engines and mobile-sized viewports do not replace these. See [development status](DEVELOPMENT_STATUS.md) for the broader release gates.
