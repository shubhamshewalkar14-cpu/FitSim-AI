import { describe, expect, it } from 'vitest';
import { PoseBenchmarkBatch } from '../poseBenchmarkBatch';
import { buildSyntheticFrame } from '../poseAnalysis';
import { evaluatePoseRecording } from '../poseBenchmark';

function sample(id: string) {
  return {
    schemaVersion: 1,
    source: 'synthetic',
    exerciseId: 'bicep-curl',
    annotator: 'Private reviewer',
    recordingId: 'r-' + id,
    participantId: 'p-' + id,
    split: 'development',
    conditions: { device: 'lab', view: 'front', lighting: 'bright', participantGroup: 'cohort' },
    width: 640,
    height: 640,
    expectedRepEndTimesMs: [500],
    frames: [
      { timestampMs: 0, landmarks: [], expectedWarning: true },
      { timestampMs: 1000, landmarks: [], expectedWarning: false },
    ],
  };
}

describe('batch benchmark', () => {
  it('keeps held-out participants separate and omits identifiers, raw landmarks and events', () => {
    const batch = new PoseBenchmarkBatch();
    batch.add(sample('alpha'));
    batch.add({ ...sample('beta'), split: 'held-out' });
    const report = batch.report();
    expect(report.splits.map((s) => s.split)).toEqual(['development', 'held-out']);
    expect(report.splits[1].overall).toMatchObject({
      recordings: 1,
      participants: 1,
      missed: 1,
      precision: null,
      recall: 0,
      trackingCoverage: 0,
      warnings: { untracked: 2, precision: null, recall: null },
    });
    expect(report.splits[0].groups).toHaveLength(5);
    expect(JSON.stringify(report)).not.toMatch(
      /alpha|beta|Private reviewer|annotator|landmarks|RepEndTimes|participantId|recordingId/,
    );
  });
  it('rejects participant overlap, duplicates, mixed sources and missing metadata', () => {
    const batch = new PoseBenchmarkBatch();
    expect(() => batch.report()).toThrow('No recordings');
    batch.add(sample('a'));
    expect(() => batch.add({ ...sample('b'), recordingId: ' R-A ' })).toThrow('Duplicate');
    expect(() => batch.add({ ...sample('b'), split: 'held-out', participantId: ' P-A ' })).toThrow(
      'same participant',
    );
    expect(() => batch.add({ ...sample('b'), source: 'camera' })).toThrow('mix');
    expect(() => batch.add({ ...sample('b'), participantId: '  ' })).toThrow('participantId');
    expect(batch.report().splits[0].overall.recordings).toBe(1);
  });
  it('weights events and frames, not file means; groups controls independently', () => {
    const batch = new PoseBenchmarkBatch();
    const long = {
      ...sample('a'),
      frames: Array.from({ length: 121 }, (_, i) => ({
        timestampMs: i * 100,
        landmarks: buildSyntheticFrame('bicep-curl', (i % 40) / 40).map((p) => ({
          ...p,
          visibility: p.visibility ?? 1,
        })),
        expectedWarning: false,
      })),
    };
    const first = evaluatePoseRecording(long);
    expect(first.detectedReps).toBeGreaterThan(1);
    long.expectedRepEndTimesMs = first.detectedRepEndTimesMs.map((ms) => ms - 25);
    batch.add(long);
    batch.add({
      ...sample('b'),
      participantId: 'p-a',
      conditions: { ...sample('b').conditions, view: 'side' },
    });
    const { overall, groups } = batch.report().splits[0];
    expect(overall.participants).toBe(1);
    expect(overall.precision).toBe(1);
    expect(overall.recall).toBe(first.detectedReps / (first.detectedReps + 1));
    expect(overall.meanTimingErrorMs).toBe(25);
    expect(overall.trackingCoverage).toBe(first.trackedFrames / 123);
    expect(groups.find((g) => g.label === 'side')?.trackingCoverage).toBe(0);
    expect(groups.find((g) => g.label === 'lab')?.recordings).toBe(2);
  });
});
