import { expect, it } from 'vitest';
import { evaluatePoseRecording, type PoseRecording } from '../poseBenchmark';
import { buildSyntheticFrame, ExerciseRepFiniteStateMachine } from '../poseAnalysis';
import { EXERCISE_MAP } from '@/data/exercises';

function recording(): PoseRecording {
  return { schemaVersion: 1, source: 'synthetic', exerciseId: 'bicep-curl', annotator: 'Test fixture (not human review)',
    conditions: { device: 'synthetic', view: 'front', lighting: 'not applicable', participantGroup: 'not applicable' },
    width: 640, height: 640, expectedRepEndTimesMs: [],
    frames: Array.from({ length: 201 }, (_, i) => ({ timestampMs: i * 100,
      landmarks: buildSyntheticFrame('bicep-curl', (i % 40) / 40).map((p) => ({ ...p, visibility: p.visibility ?? 1 })) })) };
}
it('replays the production FSM and reports synthetic provenance, misses and false positives honestly', () => {
  const data = recording(), fsm = new ExerciseRepFiniteStateMachine(EXERCISE_MAP[data.exerciseId].poseConfig);
  for (const frame of data.frames) if (fsm.step(frame.landmarks, frame.timestampMs).repIncremented) data.expectedRepEndTimesMs.push(frame.timestampMs);
  expect(data.expectedRepEndTimesMs.length).toBeGreaterThan(0);
  const report = evaluatePoseRecording(data);
  expect(report.precision).toBe(1); expect(report.recall).toBe(1);
  expect(report.interpretation).toContain('not camera accuracy');
  data.expectedRepEndTimesMs = [];
  expect(evaluatePoseRecording(data).falsePositives).toBe(report.detectedReps);
});
it('rejects invalid recordings and out-of-order annotations', () => {
  const data = recording(); data.frames[1].timestampMs = 0;
  expect(() => evaluatePoseRecording(data)).toThrow('strictly increase');
  expect(() => evaluatePoseRecording({ ...recording(), exerciseId: 'plank' })).toThrow('no supported');
  expect(() => evaluatePoseRecording({ ...recording(), expectedRepEndTimesMs: [999999] })).toThrow('within');
});
it('reports tracking loss without fabricating repetitions', () => {
  const data = recording(); data.frames.forEach((frame) => { frame.landmarks = []; });
  data.expectedRepEndTimesMs = [1000];
  const report = evaluatePoseRecording(data);
  expect(report.detectedReps).toBe(0); expect(report.missedReps).toBe(1);
  expect(report.trackedFrameFraction).toBe(0); expect(report.precision).toBeNull();
});

it('reports missing frames separately from warning false negatives',()=>{
  const data=recording();
  data.frames[0].expectedWarning=true;data.frames[0].landmarks=[];
  data.frames[1].expectedWarning=false;
  const w=evaluatePoseRecording(data).annotatedFrameWarnings;
  expect(w.untracked).toBe(1);
  expect(w.trueNegative+w.falsePositive).toBe(1);
  expect(w.falseNegative).toBe(0);
});
