import { z } from 'zod';
import { evaluatePoseRecording } from './poseBenchmark';

const id = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .transform((value) => value.normalize('NFKC').toLowerCase());
const batchMetadata = z.object({
  recordingId: id,
  participantId: id,
  split: z.enum(['development', 'held-out']),
});
type Metadata = z.infer<typeof batchMetadata>;
type Evaluation = ReturnType<typeof evaluatePoseRecording>;
type Sample = Omit<Evaluation, 'detectedRepEndTimesMs'> & Pick<Metadata, 'participantId' | 'split'>;
const dimensions = ['exerciseId', 'device', 'view', 'lighting', 'participantGroup'] as const;
const ratio = (num: number, den: number) => (den ? num / den : null);

function summarize(samples: Sample[]) {
  let annotated = 0,
    detected = 0,
    matched = 0,
    totalError = 0,
    tracked = 0,
    frames = 0;
  const warnings = { truePositive: 0, falsePositive: 0, trueNegative: 0, falseNegative: 0, untracked: 0 };
  for (const sample of samples) {
    annotated += sample.annotatedReps;
    detected += sample.detectedReps;
    matched += sample.matchedReps;
    totalError += (sample.meanTimingErrorMs ?? 0) * sample.matchedReps;
    tracked += sample.trackedFrames;
    frames += sample.totalFrames;
    for (const key of Object.keys(warnings) as (keyof typeof warnings)[])
      warnings[key] += sample.annotatedFrameWarnings[key];
  }
  return {
    recordings: samples.length,
    participants: new Set(samples.map((s) => s.participantId)).size,
    annotated,
    detected,
    matched,
    missed: annotated - matched,
    extra: detected - matched,
    precision: ratio(matched, detected),
    recall: ratio(matched, annotated),
    meanTimingErrorMs: ratio(totalError, matched),
    trackedFrames: tracked,
    totalFrames: frames,
    trackingCoverage: ratio(tracked, frames),
    warnings: {
      ...warnings,
      precision: ratio(warnings.truePositive, warnings.truePositive + warnings.falsePositive),
      recall: ratio(warnings.truePositive, warnings.truePositive + warnings.falseNegative),
    },
  };
}

// Retain only counts and split membership, not coordinates, event times or the annotator.
// Each file is replayed through its own FSM, so a rep cannot span recordings.
export class PoseBenchmarkBatch {
  private readonly recordings = new Set<string>();
  private readonly samples: Sample[] = [];

  add(input: unknown) {
    const metadata = batchMetadata.safeParse(input);
    if (!metadata.success)
      throw Error('Each batch file needs recordingId, participantId and split (development or held-out).');
    const { recordingId, participantId, split } = metadata.data;
    if (this.recordings.has(recordingId)) throw Error('Duplicate recording ID in this batch.');
    if (this.samples.some((sample) => sample.participantId === participantId && sample.split !== split))
      throw Error('The same participant cannot appear in development and held-out data.');
    const { detectedRepEndTimesMs: _times, ...result } = evaluatePoseRecording(input);
    if (this.samples.length && this.samples[0].source !== result.source)
      throw Error('Do not mix camera and synthetic recordings.');
    this.recordings.add(recordingId);
    this.samples.push({ ...result, participantId, split });
  }

  report() {
    const first = this.samples[0];
    if (!first) throw Error('No recordings evaluated.');
    const splits = (['development', 'held-out'] as const).flatMap((split) => {
      const samples = this.samples.filter((sample) => sample.split === split);
      if (!samples.length) return [];
      const groups = dimensions.flatMap((dimension) => {
        const buckets = new Map<string, Sample[]>();
        for (const sample of samples) {
          const label = dimension === 'exerciseId' ? sample.exerciseId : sample.conditions[dimension];
          const group = buckets.get(label) ?? [];
          group.push(sample);
          buckets.set(label, group);
        }
        return [...buckets].map(([label, group]) => ({ dimension, label, ...summarize(group) }));
      });
      return [{ split, overall: summarize(samples), groups }];
    });
    return {
      schemaVersion: 1,
      source: first.source,
      toleranceMs: first.toleranceMs,
      interpretation: first.interpretation,
      splits,
    };
  }
}
export type BatchReport = ReturnType<PoseBenchmarkBatch['report']>;
