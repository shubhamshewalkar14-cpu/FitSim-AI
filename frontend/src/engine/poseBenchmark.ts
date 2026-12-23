import { z } from 'zod';
import { LIVE_TRAINER_SUPPORTED_EXERCISES } from '@/data/exercises';
import { ExerciseRepFiniteStateMachine } from './poseAnalysis';

const point = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite().optional(),
  visibility: z.number().min(0).max(1),
});
export const recordingSchema = z.object({
  schemaVersion: z.literal(1),
  source: z.enum(['camera', 'synthetic']),
  exerciseId: z.string(),
  annotator: z.string().trim().min(1).max(120),
  conditions: z.object({
    device: z.string().trim().min(1).max(120),
    view: z.string().trim().min(1).max(120),
    lighting: z.string().trim().min(1).max(120),
    participantGroup: z.string().trim().min(1).max(120),
  }),
  width: z.number().int().positive().max(8192),
  height: z.number().int().positive().max(8192),
  expectedRepEndTimesMs: z.array(z.number().nonnegative()).max(1000),
  frames: z
    .array(
      z.object({
        expectedWarning: z.boolean().optional(),
        timestampMs: z.number().nonnegative(),
        landmarks: z
          .array(point)
          .max(33)
          .refine(
            (points) => points.length === 0 || points.length === 33,
            'Each frame must contain 33 landmarks or an empty array for tracking loss.',
          ),
      }),
    )
    .min(1)
    .max(18000),
});
export type PoseRecording = z.infer<typeof recordingSchema>;

export function evaluatePoseRecording(input: unknown, toleranceMs = 600) {
  const recording = recordingSchema.parse(input);
  const exercise = LIVE_TRAINER_SUPPORTED_EXERCISES.find((e) => e.id === recording.exerciseId);
  if (!exercise?.poseConfig.supported) throw new Error('This exercise has no supported posture counter.');
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0 || toleranceMs > 2000)
    throw new Error('Invalid matching tolerance.');
  const frames = recording.frames;
  if (frames.some((frame, i) => i > 0 && frame.timestampMs <= frames[i - 1].timestampMs)) {
    throw new Error('Frame timestamps must strictly increase.');
  }
  const expected = recording.expectedRepEndTimesMs;
  if (
    expected.some(
      (time, i) =>
        time < frames[0].timestampMs ||
        time > frames.at(-1)!.timestampMs ||
        (i > 0 && time <= expected[i - 1]),
    )
  )
    throw new Error('Annotations must increase and fall within the recording.');
  const fsm = new ExerciseRepFiniteStateMachine(exercise.poseConfig);
  const detected: number[] = [];
  let trackedFrames = 0;
  const warnings = { truePositive: 0, falsePositive: 0, trueNegative: 0, falseNegative: 0, untracked: 0 };
  for (const frame of frames) {
    const result = fsm.step(
      frame.landmarks.map((p) => ({ ...p, x: (p.x * recording.width) / recording.height })),
      frame.timestampMs,
    );
    if (frame.expectedWarning !== undefined) {
      if (!result.confidenceOk) warnings.untracked++;
      else if (result.severity === 'warning')
        warnings[frame.expectedWarning ? 'truePositive' : 'falsePositive']++;
      else warnings[frame.expectedWarning ? 'falseNegative' : 'trueNegative']++;
    }
    if (result.confidenceOk) trackedFrames++;
    if (result.repIncremented) detected.push(frame.timestampMs);
  }
  let i = 0,
    j = 0,
    matched = 0;
  const errors: number[] = [];
  while (i < detected.length && j < expected.length) {
    if (detected[i] < expected[j] - toleranceMs) i++;
    else if (expected[j] < detected[i] - toleranceMs) j++;
    else {
      errors.push(Math.abs(detected[i++] - expected[j++]));
      matched++;
    }
  }
  return {
    exerciseId: exercise.id,
    source: recording.source,
    conditions: recording.conditions,
    annotatedReps: expected.length,
    detectedReps: detected.length,
    countError: detected.length - expected.length,
    matchedReps: matched,
    falsePositives: detected.length - matched,
    missedReps: expected.length - matched,
    precision: detected.length ? matched / detected.length : null,
    recall: expected.length ? matched / expected.length : null,
    meanTimingErrorMs: errors.length ? errors.reduce((sum, error) => sum + error, 0) / errors.length : null,
    annotatedFrameWarnings: warnings,
    trackedFrames,
    totalFrames: frames.length,
    trackedFrameFraction: trackedFrames / frames.length,
    detectedRepEndTimesMs: detected,
    toleranceMs,
    interpretation:
      recording.source === 'synthetic'
        ? 'Synthetic regression only; not camera accuracy evidence.'
        : 'Recorded-landmark counter evaluation only; not clinical form validation or a live-device benchmark.',
  };
}
