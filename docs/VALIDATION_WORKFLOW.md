# Demonstration and posture validation

## What is implemented

Joint overlays now measure actual world-space avatar geometry after animation evaluation, rather than interpolating configured ranges. Both sides are measured; missing/degenerate joints are omitted. These are interior geometric angles, not clinical flexion measurements, correct-technique scores, or measured camera posture.

Measurements publish at most ten times per second and are disabled when the overlay is hidden. This limits new UI updates; it is not evidence of mobile GPU performance.

Run `npm run audit:models` from the frontend directory. A nonzero exit means missing files/license metadata/review evidence, not an application compilation failure. Current baseline: two athletes, two embedded equipment families and 19 clips per athlete present with provenance. All 19 actions lack professional review evidence. See [simulation status](../SIMULATION_STATUS.md).

For each asset in the existing model manifest, supply an actual file, source URL and license. For each exercise entry, add review metadata:

```json
{"review":{"reviewer":"actual reviewer","date":"YYYY-MM-DD","evidencePath":"relative path to review notes"}}
```

The audit checks metadata presence only. The reviewer must inspect rest pose/retargeting, movement phases, equipment/hand/foot contact, clipping, range and intended variation. Start with squat, push-up, curl, shoulder press and lunges (the existing manifest's five exercises). Do not substitute an unrelated animation just because its skeleton matches.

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

Before reporting real accuracy, gather independently annotated camera recordings across supported exercises, camera views, lighting, occlusion, devices and participant cohorts. Keep development and held-out evaluation participants separate; report failures and group-level results, not only an aggregate count. This project currently contains no such benchmark dataset, so no real-camera accuracy claim is made.

## Remaining external gates

Qualified review of exercise contact/retargeting, annotated camera datasets, curriculum and nutrition review, physical phones, hosted auth/LLM and Docker runtime verification remain outstanding. Disposable PostgreSQL checks passed. Existing local tests cannot replace them.

## Dependable local startup

On Windows run `powershell -ExecutionPolicy Bypass -File scripts/Start-FitSim.ps1` from the project root. It reuses healthy local servers or launches hidden background processes, checks both endpoints and reports temporary log locations. It never resets the SQLite database. Development identity fallback is limited to the loopback backend process; use production auth for deployment. No Docker installation is required for this local route.
