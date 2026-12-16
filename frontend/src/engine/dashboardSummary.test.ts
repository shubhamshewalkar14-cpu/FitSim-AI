import { expect, it } from 'vitest';
import { summarizeTrainingWeek } from './dashboardSummary';
import type { WorkoutSessionRecord } from '@/types/fitness';

it('counts completed sessions in the local calendar week, excluding future and abandoned records', () => {
  const now = new Date(2026, 11, 16, 12);
  const record = (day: number, status = 'completed') => ({
    status, completedAt: new Date(2026, 11, day, 10).toISOString(), durationSeconds: 120,
    sets: [{ reps: 8, weightKg: 10 }],
  } as WorkoutSessionRecord);
  expect(summarizeTrainingWeek([record(13), record(14), record(14), record(15, 'abandoned'), record(17)], now))
    .toEqual({ sessions: 2, trainingDays: 1, sets: 2, minutes: 4, volumeKg: 160 });
  expect(summarizeTrainingWeek([], now)).toEqual({ sessions: 0, trainingDays: 0, sets: 0, minutes: 0, volumeKg: 0 });
});
