import { describe, expect, it } from 'vitest';
import {
  buildExerciseWeightProgressionSeries,
  calculateSessionVolume,
  calculateSetExternalVolume,
  computeCurrentStreakDays,
  derivePersonalRecords,
  estimateOneRepMax,
} from '@/engine/progressAnalytics';
import type { WorkoutSessionRecord } from '@/types/fitness';

describe('Progress Analytics Engine', () => {
  it('calculates external load volume accurately and treats bodyweight zero-load sets as 0 kg external load', () => {
    expect(calculateSetExternalVolume(10, 60)).toBe(600);
    expect(calculateSetExternalVolume(15, 0)).toBe(0);
    expect(calculateSetExternalVolume(-5, 50)).toBe(0);
  });

  it('estimates 1RM and derives best personal records per exercise', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
    expect(estimateOneRepMax(60, 10)).toBe(80);

    const sessions: WorkoutSessionRecord[] = [
      {
        id: 's1',
        title: 'Push',
        startedAt: '2026-12-10T10:00:00Z',
        completedAt: '2026-12-10T10:40:00Z',
        durationSeconds: 2400,
        status: 'completed',
        totalVolumeKg: 1200,
        sets: [
          {
            id: 'a1',
            exerciseId: 'bench-press',
            setNumber: 1,
            reps: 10,
            weightKg: 60,
            completedAt: '2026-12-10T10:10:00Z',
            trackingSource: 'manual',
          },
          {
            id: 'a2',
            exerciseId: 'bench-press',
            setNumber: 2,
            reps: 8,
            weightKg: 70,
            completedAt: '2026-12-10T10:15:00Z',
            trackingSource: 'manual',
          },
        ],
      },
    ];

    expect(calculateSessionVolume(sessions[0])).toBe(1160);
    const prs = derivePersonalRecords(sessions);
    expect(prs).toHaveLength(1);
    expect(prs[0].bestWeightKg).toBe(70);
    expect(prs[0].estimated1RmKg).toBe(88.7);
  });

  it('computes consecutive training day streaks accurately', () => {
    const ref = new Date('2026-12-13T12:00:00Z');
    const makeDone = (dateStr: string): WorkoutSessionRecord => ({
      id: dateStr,
      title: 'Session',
      startedAt: `${dateStr}T09:00:00Z`,
      completedAt: `${dateStr}T09:45:00Z`,
      durationSeconds: 2700,
      status: 'completed',
      totalVolumeKg: 500,
      sets: [],
    });

    expect(
      computeCurrentStreakDays(
        [makeDone('2026-12-13'), makeDone('2026-12-12'), makeDone('2026-12-11'), makeDone('2026-12-08')],
        ref
      )
    ).toBe(3);

    expect(computeCurrentStreakDays([makeDone('2026-12-10')], ref)).toBe(0);
  });

  it('builds chronological weight progression series per exercise', () => {
    const sessions: WorkoutSessionRecord[] = [
      {
        id: 's2',
        title: 'Day B',
        startedAt: '2026-12-12T10:00:00Z',
        completedAt: '2026-12-12T10:40:00Z',
        durationSeconds: 2400,
        status: 'completed',
        totalVolumeKg: 650,
        sets: [
          {
            id: 'b1',
            exerciseId: 'barbell-squat',
            setNumber: 1,
            reps: 5,
            weightKg: 90,
            completedAt: '2026-12-12T10:15:00Z',
            trackingSource: 'manual',
          },
        ],
      },
      {
        id: 's1',
        title: 'Day A',
        startedAt: '2026-12-05T10:00:00Z',
        completedAt: '2026-12-05T10:40:00Z',
        durationSeconds: 2400,
        status: 'completed',
        totalVolumeKg: 400,
        sets: [
          {
            id: 'a1',
            exerciseId: 'barbell-squat',
            setNumber: 1,
            reps: 5,
            weightKg: 80,
            completedAt: '2026-12-05T10:15:00Z',
            trackingSource: 'manual',
          },
        ],
      },
    ];
    const series = buildExerciseWeightProgressionSeries(sessions, 'barbell-squat');
    expect(series).toHaveLength(2);
    expect(series[0].date).toBe('2026-12-05');
    expect(series[0].topWeightKg).toBe(80);
    expect(series[1].date).toBe('2026-12-12');
    expect(series[1].topWeightKg).toBe(90);
  });
});
