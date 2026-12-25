# FitSim AI — Professional Movement Review Checklist

> **Important Notice**: As of **2026-12-25**, **0 of 19** exercises have qualified professional movement review records (`exercisesWithoutReview: 19` in `npm run audit:models`). No exercise is marked professionally approved, and automated rig/animation checks do **not** establish anatomical safety, joint-path accuracy, or clinical validity.

## Review Workflow

1. Launch the local 3D Studio (`/simulation/<exerciseId>`) on both `male` and `female` rigged athletes (`male_athlete.glb`, `female_athlete.glb`).
2. Inspect all movement phases (`starting`, `eccentric`, `bottom`, `concentric`, `completion`) at `0.5x` and `1x` playback speed across `front`, `side`, `rear`, and `orbit` camera views.
3. Verify:
   - **Joint Paths (`jointPaths`)**: Knees track over toes without valgus collapse; lumbar spine remains neutral; elbow/shoulder arcs avoid unnatural hyperextension.
   - **Ground & Prop Contact (`contact`)**: Feet stay planted without sliding/floating; hands remain anchored on bars/dumbbells; body matches bench/floor plane.
   - **Clearance (`clearance`)**: No limb-to-torso clipping, barbell-through-head/chest intersection, or sleeve/plate overlap.
   - **Exercise Variation (`variation`)**: Motion accurately matches the written step-by-step guide, breathing cues, and bilateral/unilateral classification.
4. Record signed-off reviews in `docs/simulation-reviews/<exerciseId>.json` following [VALIDATION_WORKFLOW.md](VALIDATION_WORKFLOW.md) using the exact revision hash below, then run `npm --prefix frontend run audit:models`.

---

## Exercises Requiring Qualified Professional Review (19 / 19 Pending)

| # | Exercise ID | Embedded Clips | Athletes | Asset Revision (SHA-256) | Review Status |
| --- | --- | --- | --- | --- | --- |
| 1 | `barbell-squat` | `Barbell back squat`, `BarbellSquat_Cycle` | `female`, `male` | `42e20bd6d622bcc49487ec4f82913e4e42d65d14810466057066485ab9ceee5c` | Pending Review |
| 2 | `push-up` | `Push-ups`, `PushUp_Cycle` | `female`, `male` | `fd77642e0e9f9e4ca61840b1153255e54d7b5ab7cf0ad2b98391bd3bc7d6f965` | Pending Review |
| 3 | `bicep-curl` | `Dumbbell curls`, `BicepCurl_Cycle` | `female`, `male` | `a9ac8e02b9d3400eea27bca3979662cde8c6660f83875b1946cfec78965ab04c` | Pending Review |
| 4 | `plank` | `Plank`, `Plank_Hold` | `female`, `male` | `9d0bb781ee5575470b495232502efea7bbf4cf81d7121ca873319ea598488556` | Pending Review |
| 5 | `bench-press` | `BenchPress_Cycle` | `female`, `male` | `f6d963bb60be04a296e9645420f08eb6e5ea73321ae62a93c049ba1882c90cb9` | Pending Review |
| 6 | `dumbbell-fly` | `DumbbellFly_Cycle` | `female`, `male` | `89c4c4afb0edddc0ef7ef184cf5190efff75efa3841601e04b8accc5a9d221ff` | Pending Review |
| 7 | `hammer-curl` | `HammerCurl_Cycle` | `female`, `male` | `0fc26df038c15b2ee2dba7d74c67a7e7536a8c31f49e7033da1b14e676b06806` | Pending Review |
| 8 | `shoulder-press` | `ShoulderPress_Cycle` | `female`, `male` | `60286ff5c1235dc6f5ebbbe29fda95788e8fc9e5fa15d828dcc55b7d1c1351bf` | Pending Review |
| 9 | `lateral-raise` | `LateralRaise_Cycle` | `female`, `male` | `5beac72fc9a47b69f2eb211e5d7ff73a7600fd798dd730c685c89621945c95bf` | Pending Review |
| 10 | `lat-pulldown` | `LatPulldown_Cycle` | `female`, `male` | `a9ac2a0410bdb5077ce8c29d41332113adb8212bc06a0a3ea2185b29cf0ddc15` | Pending Review |
| 11 | `bent-over-row` | `BentOverRow_Cycle` | `female`, `male` | `0b5c4d55582e276f4ab6b33ac652b4c28c5caeac39f1ebb79b5842c5a208331b` | Pending Review |
| 12 | `pull-up` | `PullUp_Cycle` | `female`, `male` | `8d230a28c2fde9d273778d50f0287aa040e500644fd6a87be38fe4ddaaf04cc4` | Pending Review |
| 13 | `triceps-pushdown` | `TricepsPushdown_Cycle` | `female`, `male` | `4015831c0fc877b94206cde911ba870ca15ff35f13da8ed740471027088cca66` | Pending Review |
| 14 | `overhead-triceps-extension` | `OverheadTriceps_Cycle` | `female`, `male` | `dcc3cab9916cc7af6ca6ca8cdca093676b722ba37d50d150c095b0a683516a82` | Pending Review |
| 15 | `lunges` | `Lunges_Cycle` | `female`, `male` | `a03137cd0ef944b3a3a6bcfbc3934d411152ec1facbc993550a7eaf8f5cfa284` | Pending Review |
| 16 | `leg-press` | `LegPress_Cycle` | `female`, `male` | `680586be5aaef1ec83b54856a2c0c222b748d6f9dee7ecc4719e2385932c3b56` | Pending Review |
| 17 | `romanian-deadlift` | `RDL_Cycle` | `female`, `male` | `49e6b89e4702722e65bc7b513ff7e5cdb96bc0aaafe1638ac451f50871fdbf30` | Pending Review |
| 18 | `crunches` | `Crunches_Cycle` | `female`, `male` | `f2bf891f418919f6c8851c6951ac8db5b7a58cdcf9689b6961785eaad159d9f4` | Pending Review |
| 19 | `leg-raises` | `LegRaises_Cycle` | `female`, `male` | `a359a28acc1740a163b5c497480c92b3b20360410f7d5ae92d75fdca24f795d7` | Pending Review |
