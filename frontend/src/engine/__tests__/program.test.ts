import { expect, it } from 'vitest';
import { createDemoProfile } from '@/data/demoData';
import { generateDeterministicWorkoutPlan } from '../workoutRecommendation';
import { adjustDay, swapOptions } from '../program';
import type { WorkoutSessionRecord } from '@/types/fitness';

const profile = {
  ...createDemoProfile(),
  availableEquipment: ['bodyweight' as const],
  preferredDays: ['Mon'],
};
const plan = generateDeterministicWorkoutPlan({
  profile,
  splitType: 'custom',
  customExerciseIds: ['plank', 'push-up'],
});
const base = plan.days[0],
  hold = base.exercises[0];
const easy = {
  status: 'completed',
  perceivedDifficulty: 'easy',
  sets: Array.from({ length: hold.sets }, () => ({ exerciseId: 'plank', reps: 0, durationSeconds: 40 })),
} as WorkoutSessionRecord;
it('progresses only qualified movements, in seconds for a hold', () => {
  const build = adjustDay(base, [easy, easy], 3, 'normal');
  expect(build.exercises.map((x) => x.targetReps)).toEqual([45, base.exercises[1].targetReps]);
  expect(adjustDay(base, [easy], 3, 'normal').exercises[0].targetReps).toBe(40);
  expect(adjustDay(base, [easy, { ...easy, isDemoSample: true }], 3, 'normal').exercises[0].targetReps).toBe(
    40,
  );
});
it('prioritizes rest and lighter days without changing the baseline', () => {
  expect(adjustDay(base, [easy, easy], 3, 'rest').exercises).toHaveLength(0);
  expect(adjustDay(base, [easy, easy], 3, 'reduced').exercises[0].targetReps).toBe(32);
  expect(adjustDay(base, [], 4, 'normal').exercises[0].targetReps).toBe(32);
  expect(hold.targetReps).toBe(40);
});
it('swaps to available alternatives without reusing hold targets', () => {
  const swaps = swapOptions(hold, base, profile, plan);
  expect(swaps.length).toBeGreaterThan(0);
  expect(swaps.every((ex) => ['crunches', 'leg-raises'].includes(ex.exerciseId) && ex.targetReps < 40)).toBe(
    true,
  );
});

it('does not progress an easy-rated workout with high individual set effort', () => {
  const hard = { ...easy, sets: easy.sets.map((set) => ({ ...set, rpe: 9 })) };
  expect(adjustDay(base, [easy, hard], 3, 'normal').exercises[0].targetReps).toBe(40);
});
