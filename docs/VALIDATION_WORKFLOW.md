# Demonstration and posture validation

## What is implemented

Joint overlays now measure actual world-space avatar geometry after animation evaluation, rather than interpolating configured ranges. Both sides are measured; missing/degenerate joints are omitted. These are interior geometric angles, not clinical flexion measurements, correct-technique scores, or measured camera posture.

Measurements publish at most ten times per second and are disabled when the overlay is hidden. This limits new UI updates; it is not evidence of mobile GPU performance.

Run `npm run audit:models` from the frontend directory. A nonzero exit means missing files/license metadata/review evidence, not an application compilation failure. Current baseline: two athletes, two embedded equipment families and 19 clips per athlete present with provenance. All 19 actions lack professional review evidence. See [simulation status](../SIMULATION_STATUS.md).

### Review a particular asset revision

1. From [frontend](../frontend/), run `node scripts/audit-model-assets.mjs --targets` for the exercise IDs, expected clips, athlete keys and review revisions. Each revision covers the exercise manifest entry, both GLB file hashes and any separate exercise clip. Recheck changes to the renderer, camera and separately drawn props manually; those are not part of the file hashes.
2. Inspect the actual moving demonstration on both athletes. Start with squat, push-up, curl, plank and bench press. Review all phases at normal and reduced speed; check front, side, rear and orbit views. Look for drift, clipping, joint path, range, contact and mismatches with the written variation. Automated screenshots are **not** approval.
3. Keep genuine review notes outside the public assets, in `docs/simulation-reviews/<exerciseId>.json`. Use a non-sensitive reviewer reference, not private contact details. Required fields: `exerciseId` and `revision` from step 1, `reviewer`, `qualification`, `date` (YYYY-MM-DD), `decision` and `observations`. For each athlete key under `observations`, include written findings for `jointPaths`, `contact`, `clearance` and `variation`. Only an explicit `approved` decision with complete observations counts. Do not auto-generate approvals.
4. Run `npm run audit:models`. Exit 2 includes missing, changed, rejected and incomplete evidence. `--assets-only` is a separate technical CI check; it reports pending reviews but cannot clear them. The [evidence checker](../frontend/scripts/review-evidence.mjs) cannot verify reviewer qualifications or the content of a judgment.

## Local recorded-landmark benchmark

Live Trainer now accepts an annotated JSON recording in the Recorded posture benchmark panel. No upload, workout mutation or persistence occurs. Maximum size: 10 MB, 18,000 frames. A file must have this structure:

```json
{
  "schemaVersion": 1,
  "source": "camera",
  "exerciseId": "bicep-curl",
  "annotator": "reviewer identifier",
  "conditions": {"device":"camera/device","view":"front or side","lighting":"lighting description","participantGroup":"non-identifying cohort"},
  "width": 640,
  "height": 480,
  "expectedRepEndTimesMs": [],
  "frames": [{"timestampMs":0,"landmarks":[]}]
}
```

Optional per-frame `expectedWarning: true` or `false` labels enable warning comparisons against independent annotation. Omit the property on unreviewed frames. Tracking losses are reported separately, not counted as correct negatives. Warning agreement is not equivalent to a validated form assessment.

This minimal schema example is not accuracy evidence. Real frames contain the 33 normalized MediaPipe landmarks, each with finite x/y, optional z and visibility in [0,1]. Empty arrays represent tracking loss. Timestamps strictly increase; human-annotated rep completion times must lie within the recording. Use the actual source-frame dimensions: evaluation applies the same x-aspect correction as the live counter. Preserve recording and annotation versions separately, using pseudonymous participant identifiers and consented data.

The evaluator replays the production FSM and reports detected/annotated counts, missed/extra events, one-to-one matching precision/recall (600 ms tolerance), mean timing error and tracking coverage. Undefined precision/recall is null rather than fabricated 100%. Synthetic fixtures are labeled regression-only. A landmark benchmark does not measure raw-video model inference or certify form correctness.

### Batch comparisons

Multi-select 2–50 JSON files in the same panel (10 MiB per file, 50 MiB combined). Each needs three additional top-level strings: a unique `recordingId`, a stable pseudonymous `participantId` and `split` set to `development` or `held-out`. Use stable, non-identifying condition labels, up to 120 characters. A single legacy file still works without these fields.

The [batch evaluator](../frontend/src/engine/poseBenchmarkBatch.ts) checks normalized IDs within a batch, rejects participant overlap between splits, duplicate IDs and mixed camera/synthetic inputs. A failed file invalidates the batch rather than exporting partial results. These checks cannot detect relabeled duplicates, verify consent, identify people across unrelated batches or establish provenance. Keep the same pseudonyms across recordings and freeze the held-out split before tuning.

Each file starts a new counter. Results are separate by split, with marginal groups for exercise, device, view, lighting and cohort. Counts are pooled before computing rates; timing error is weighted by matched events and coverage by frame count. Warning rates exclude untracked annotations, which are reported separately. No denominator means N/A (JSON null). The local export includes group labels and counts, not IDs, annotator, filenames, coordinates or event times. Review labels and consider small-group identification risk before sharing.

Before reporting real accuracy, gather independently annotated camera recordings across supported exercises, camera views, lighting, occlusion, devices and participant cohorts. This project currently contains no such benchmark dataset, so no real-camera accuracy claim is made.

## Remaining external gates

Qualified review of exercise contact/retargeting, annotated camera datasets, curriculum and nutrition review, physical phones, hosted auth/LLM and Docker runtime verification remain outstanding. Disposable PostgreSQL checks passed. Existing local tests cannot replace them.

## Dependable local startup

On Windows run `powershell -ExecutionPolicy Bypass -File scripts/Start-FitSim.ps1` from the project root. It reuses healthy local servers or launches hidden background processes, checks API identity, database/catalog readiness and frontend availability, and reports temporary log locations. It never resets the SQLite database. Development identity fallback is limited to the loopback backend process; use production auth for deployment. No Docker installation is required for this local route.
