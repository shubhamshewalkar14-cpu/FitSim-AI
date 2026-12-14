import { describe, expect, it } from 'vitest';
import {
  mapPlanFromBackend,
  mapProfileFromBackend,
  mapSessionFromBackend,
} from '@/lib/api';

describe('API DTO Mappers', () => {
  it('maps snake_case backend profile to camelCase UserProfile', () => {
    const mapped = mapProfileFromBackend({
      id: '11111111-1111-1111-1111-111111111111',
      email: 'alex@fitsim.ai',
      full_name: 'Alex Morgan',
      age: 28,
      height_cm: 178,
      weight_kg: 76,
      fitness_goal: 'strength',
      experience_level: 'intermediate',
      onboarding_completed: true,
      available_equipment: ['barbell', 'dumbbell'],
      preferred_days: ['Mon', 'Wed', 'Fri'],
      session_duration_minutes: 45,
      exercise_preferences: ['Squats'],
      physical_limitations: '',
    });
    expect(mapped.fullName).toBe('Alex Morgan');
    expect(mapped.fitnessGoal).toBe('strength');
    expect(mapped.availableEquipment).toEqual(['barbell', 'dumbbell']);
    expect(mapped.onboardingCompleted).toBe(true);
  });

  it('maps snake_case backend workout plan and session DTOs', () => {
    const plan = mapPlanFromBackend({
      id: 'plan-1',
      name: 'Upper Lower',
      split_type: 'upper_lower',
      goal: 'muscle_gain',
      experience_level: 'intermediate',
      days_per_week: 4,
      rationale: 'Balanced split',
      progression_rule: 'Double progression',
      is_active: true,
      created_at: '2026-12-14T00:00:00Z',
      days: [
        {
          id: 'day-1',
          day_index: 0,
          day_name: 'Mon',
          title: 'Upper 1',
          is_rest_day: false,
          warmup_guidance: '5 min mobility',
          estimated_minutes: 45,
          exercises: [
            {
              id: 'pe-1',
              exercise_slug: 'bench-press',
              order_index: 0,
              sets: 3,
              rep_range: '8-12',
              target_reps: 10,
              rest_seconds: 90,
              intensity_guidance: 'RPE 8',
              target_muscles: ['chest'],
              alternatives: ['push-up'],
              progression_note: 'Add 2.5kg when ready',
            },
          ],
        },
      ],
    });
    expect(plan.splitType).toBe('upper_lower');
    expect(plan.days[0].exercises[0].exerciseId).toBe('bench-press');

    const session = mapSessionFromBackend({
      id: 'sess-1',
      title: 'Upper 1',
      status: 'completed',
      started_at: '2026-12-14T01:00:00Z',
      completed_at: '2026-12-14T01:45:00Z',
      duration_seconds: 2700,
      perceived_difficulty: 'moderate',
      total_volume_kg: 1200,
      sets: [
        {
          id: 'set-1',
          exercise_slug: 'bench-press',
          set_number: 1,
          reps: 10,
          weight_kg: 60,
          tracking_source: 'manual',
        },
      ],
    });
    expect(session.totalVolumeKg).toBe(1200);
    expect(session.sets[0].exerciseId).toBe('bench-press');
  });
});
