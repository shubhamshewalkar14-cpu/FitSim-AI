import { generateDeterministicWorkoutPlan } from '@/engine/workoutRecommendation';
import type {
  BodyMeasurement,
  UserProfile,
  WorkoutPlan,
  WorkoutSessionRecord,
} from '@/types/fitness';

export function createDemoProfile(): UserProfile {
  return {
    id: 'demo-user-001',
    email: 'demo@fitsim.ai',
    fullName: 'Alex Mercer (Demo)',
    age: 28,
    heightCm: 176,
    weightKg: 74,
    fitnessGoal: 'muscle_gain',
    experienceLevel: 'intermediate',
    availableEquipment: ['barbell', 'dumbbell', 'bench', 'cable', 'bodyweight'],
    preferredDays: ['Mon', 'Tue', 'Thu', 'Fri'],
    sessionDurationMinutes: 50,
    exercisePreferences: ['Barbell Squat', 'Bench Press', 'Bicep Curl'],
    physicalLimitations: '',
    onboardingCompleted: true,
    isDemoMode: true,
  };
}

export function createDemoPlan(profile: UserProfile): WorkoutPlan {
  return generateDeterministicWorkoutPlan({
    profile,
    splitType: 'upper_lower',
    customName: 'Sample Upper/Lower Hypertrophy Split (Demo)',
  });
}

export function createDemoSessions(): WorkoutSessionRecord[] {
  const now = new Date();
  const daysAgo = (n: number) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString();
  };

  return [
    {
      id: 'demo-sess-1',
      title: 'Sample Upper Body 1',
      startedAt: daysAgo(12),
      completedAt: daysAgo(12),
      durationSeconds: 2760,
      status: 'completed',
      perceivedDifficulty: 'moderate',
      isDemoSample: true,
      totalVolumeKg: 3560,
      sets: [
        { id: 'ds-1', exerciseId: 'bench-press', setNumber: 1, reps: 10, weightKg: 60, completedAt: daysAgo(12), trackingSource: 'manual' },
        { id: 'ds-2', exerciseId: 'bench-press', setNumber: 2, reps: 10, weightKg: 60, completedAt: daysAgo(12), trackingSource: 'manual' },
        { id: 'ds-3', exerciseId: 'bench-press', setNumber: 3, reps: 9, weightKg: 60, completedAt: daysAgo(12), trackingSource: 'manual' },
        { id: 'ds-4', exerciseId: 'bent-over-row', setNumber: 1, reps: 10, weightKg: 55, completedAt: daysAgo(12), trackingSource: 'manual' },
        { id: 'ds-5', exerciseId: 'bent-over-row', setNumber: 2, reps: 10, weightKg: 55, completedAt: daysAgo(12), trackingSource: 'manual' },
        { id: 'ds-6', exerciseId: 'bicep-curl', setNumber: 1, reps: 12, weightKg: 14, completedAt: daysAgo(12), trackingSource: 'live_pose' },
        { id: 'ds-7', exerciseId: 'bicep-curl', setNumber: 2, reps: 12, weightKg: 14, completedAt: daysAgo(12), trackingSource: 'live_pose' },
      ],
    },
    {
      id: 'demo-sess-2',
      title: 'Sample Lower Body & Core 1',
      startedAt: daysAgo(9),
      completedAt: daysAgo(9),
      durationSeconds: 3020,
      status: 'completed',
      perceivedDifficulty: 'hard',
      isDemoSample: true,
      totalVolumeKg: 4320,
      sets: [
        { id: 'ds-8', exerciseId: 'barbell-squat', setNumber: 1, reps: 8, weightKg: 80, completedAt: daysAgo(9), trackingSource: 'manual' },
        { id: 'ds-9', exerciseId: 'barbell-squat', setNumber: 2, reps: 8, weightKg: 80, completedAt: daysAgo(9), trackingSource: 'manual' },
        { id: 'ds-10', exerciseId: 'barbell-squat', setNumber: 3, reps: 8, weightKg: 80, completedAt: daysAgo(9), trackingSource: 'manual' },
        { id: 'ds-11', exerciseId: 'romanian-deadlift', setNumber: 1, reps: 10, weightKg: 70, completedAt: daysAgo(9), trackingSource: 'manual' },
        { id: 'ds-12', exerciseId: 'romanian-deadlift', setNumber: 2, reps: 10, weightKg: 70, completedAt: daysAgo(9), trackingSource: 'manual' },
        { id: 'ds-13', exerciseId: 'plank', setNumber: 1, reps: 0, durationSeconds: 45, weightKg: 0, completedAt: daysAgo(9), trackingSource: 'manual' },
      ],
    },
    {
      id: 'demo-sess-3',
      title: 'Sample Upper Body 2',
      startedAt: daysAgo(3),
      completedAt: daysAgo(3),
      durationSeconds: 2880,
      status: 'completed',
      perceivedDifficulty: 'moderate',
      isDemoSample: true,
      totalVolumeKg: 3820,
      sets: [
        { id: 'ds-14', exerciseId: 'bench-press', setNumber: 1, reps: 10, weightKg: 62.5, completedAt: daysAgo(3), trackingSource: 'manual' },
        { id: 'ds-15', exerciseId: 'bench-press', setNumber: 2, reps: 10, weightKg: 62.5, completedAt: daysAgo(3), trackingSource: 'manual' },
        { id: 'ds-16', exerciseId: 'shoulder-press', setNumber: 1, reps: 10, weightKg: 20, completedAt: daysAgo(3), trackingSource: 'live_pose' },
        { id: 'ds-17', exerciseId: 'shoulder-press', setNumber: 2, reps: 10, weightKg: 20, completedAt: daysAgo(3), trackingSource: 'live_pose' },
        { id: 'ds-18', exerciseId: 'lat-pulldown', setNumber: 1, reps: 12, weightKg: 52, completedAt: daysAgo(3), trackingSource: 'manual' },
        { id: 'ds-19', exerciseId: 'lat-pulldown', setNumber: 2, reps: 12, weightKg: 52, completedAt: daysAgo(3), trackingSource: 'manual' },
      ],
    },
    {
      id: 'demo-sess-4',
      title: 'Sample Lower Body & Core 2',
      startedAt: daysAgo(1),
      completedAt: daysAgo(1),
      durationSeconds: 2940,
      status: 'completed',
      perceivedDifficulty: 'moderate',
      isDemoSample: true,
      totalVolumeKg: 4680,
      sets: [
        { id: 'ds-20', exerciseId: 'barbell-squat', setNumber: 1, reps: 8, weightKg: 85, completedAt: daysAgo(1), trackingSource: 'live_pose' },
        { id: 'ds-21', exerciseId: 'barbell-squat', setNumber: 2, reps: 8, weightKg: 85, completedAt: daysAgo(1), trackingSource: 'live_pose' },
        { id: 'ds-22', exerciseId: 'barbell-squat', setNumber: 3, reps: 8, weightKg: 85, completedAt: daysAgo(1), trackingSource: 'live_pose' },
        { id: 'ds-23', exerciseId: 'lunges', setNumber: 1, reps: 12, weightKg: 16, completedAt: daysAgo(1), trackingSource: 'manual' },
        { id: 'ds-24', exerciseId: 'lunges', setNumber: 2, reps: 12, weightKg: 16, completedAt: daysAgo(1), trackingSource: 'manual' },
      ],
    },
  ];
}

export function createDemoMeasurements(): BodyMeasurement[] {
  const now = new Date();
  const daysAgo = (n: number) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString();
  };
  return [
    { id: 'bm-1', recordedAt: daysAgo(21), weightKg: 74.8, notes: 'Demo baseline' },
    { id: 'bm-2', recordedAt: daysAgo(14), weightKg: 74.5, notes: 'Demo week 2' },
    { id: 'bm-3', recordedAt: daysAgo(7), weightKg: 74.2, notes: 'Demo week 3' },
    { id: 'bm-4', recordedAt: daysAgo(0), weightKg: 74.0, notes: 'Demo current' },
  ];
}
