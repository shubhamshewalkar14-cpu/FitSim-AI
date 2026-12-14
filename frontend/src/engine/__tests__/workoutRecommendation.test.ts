import { describe, expect, it } from 'vitest';
import {
  computeConservativeProgressionNote,
  generateDeterministicWorkoutPlan,
  inferRecommendedSplit,
} from '@/engine/workoutRecommendation';

describe('Deterministic Workout Recommendation Engine', () => {
  it('selects bodyweight split when only bodyweight equipment is available', () => {
    expect(inferRecommendedSplit(4, ['bodyweight'], 'intermediate')).toBe('bodyweight');
  });

  it('selects full_body for <= 3 days, upper_lower for 4 days, push_pull_legs for 5+ intermediate/advanced', () => {
    expect(inferRecommendedSplit(3, ['barbell', 'dumbbell'], 'beginner')).toBe('full_body');
    expect(inferRecommendedSplit(4, ['barbell', 'dumbbell'], 'intermediate')).toBe('upper_lower');
    expect(inferRecommendedSplit(5, ['barbell', 'dumbbell'], 'advanced')).toBe('push_pull_legs');
    expect(inferRecommendedSplit(5, ['barbell', 'dumbbell'], 'beginner')).toBe('upper_lower');
  });

  it('generates a complete 7-day schedule respecting preferred days, rest days, and equipment', () => {
    const plan = generateDeterministicWorkoutPlan({
      profile: {
        fitnessGoal: 'strength',
        experienceLevel: 'beginner',
        availableEquipment: ['bodyweight', 'dumbbell'],
        preferredDays: ['Mon', 'Wed', 'Fri'],
        sessionDurationMinutes: 45,
        exercisePreferences: ['Bicep Curl'],
        physicalLimitations: 'knee sensitivity',
      },
    });

    expect(plan.days).toHaveLength(7);
    const trainingDays = plan.days.filter((d) => !d.isRestDay);
    const restDays = plan.days.filter((d) => d.isRestDay);
    expect(trainingDays).toHaveLength(3);
    expect(restDays).toHaveLength(4);

    for (const day of trainingDays) {
      expect(day.warmupGuidance.length).toBeGreaterThan(10);
      expect(day.exercises.length).toBeGreaterThanOrEqual(2);
      for (const ex of day.exercises) {
        expect(ex.sets).toBeLessThanOrEqual(3); // Beginner volume cap
        expect(ex.exerciseId).not.toBe('barbell-squat');
        expect(ex.exerciseId).not.toBe('lunges');
        expect(ex.targetMuscles.length).toBeGreaterThan(0);
      }
    }
  });

  it('recommends conservative deload or hold when previous session was very_hard', () => {
    const note = computeConservativeProgressionNote(
      [
        {
          id: 's1',
          title: 'Leg Day',
          startedAt: '2026-12-01T10:00:00Z',
          completedAt: '2026-12-01T10:45:00Z',
          durationSeconds: 2700,
          status: 'completed',
          perceivedDifficulty: 'very_hard',
          totalVolumeKg: 2400,
          sets: [
            {
              id: 'set-1',
              exerciseId: 'barbell-squat',
              setNumber: 1,
              reps: 8,
              weightKg: 80,
              completedAt: '2026-12-01T10:15:00Z',
              trackingSource: 'manual',
            },
          ],
        },
      ],
      'barbell-squat'
    );
    expect(note.toLowerCase()).toContain('reduce load');
  });
});
