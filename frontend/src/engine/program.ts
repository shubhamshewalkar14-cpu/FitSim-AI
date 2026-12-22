import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import type {
  WorkoutSessionRecord,
  WorkoutDay,
  UserProfile,
  PlannedExercise,
  WorkoutPlan,
} from '@/types/fitness';
import {
  isExerciseEquipmentAvailable,
  isExerciseSafeForLimitations,
  GOAL_PARAMS,
} from './workoutRecommendation';

export type Readiness = 'normal' | 'reduced' | 'rest';
export const weeks = [
  'Original plan',
  '1 · Learn: establish a comfortable baseline',
  '2 · Practice: repeat consistent sets',
  '3 · Build: progress only after two easy sessions',
  '4 · Recover: reduce volume and review technique',
];
export function adjustDay(
  day: WorkoutDay,
  history: WorkoutSessionRecord[],
  week: number,
  readiness: Readiness,
): WorkoutDay {
  if (day.isRestDay || (!week && readiness === 'normal')) return day;
  if (readiness === 'rest')
    return {
      ...day,
      isRestDay: true,
      exercises: [],
      title: 'Recovery day',
      warmupGuidance: 'No workout scheduled. Resume when ready.',
      estimatedMinutes: 0,
    };
  return {
    ...day,
    exercises: day.exercises.map((item) => {
      const recent = history
        .filter(
          (s) =>
            !s.isDemoSample &&
            s.status === 'completed' &&
            s.sets.some((set) => set.exerciseId === item.exerciseId),
        )
        .sort((a, b) => Date.parse(b.completedAt || b.startedAt) - Date.parse(a.completedAt || a.startedAt))
        .slice(0, 2);
      const timed = EXERCISE_MAP[item.exerciseId]?.movementPattern === 'core_stability';
      const light = readiness === 'reduced' || week === 4 || recent[0]?.perceivedDifficulty === 'very_hard';
      const earned =
        week === 3 &&
        recent.length === 2 &&
        recent.every((s) => {
          const sets = s.sets.filter((set) => set.exerciseId === item.exerciseId);
          return (
            s.perceivedDifficulty === 'easy' &&
            sets.length >= item.sets &&
            sets.every(
              (set) =>
                (timed ? (set.durationSeconds ?? 0) : set.reps) >= item.targetReps && (set.rpe ?? 0) < 8,
            )
          );
        });
      const inc = timed ? 5 : 1;
      const targetReps = light
        ? Math.max(1, Math.floor(item.targetReps * 0.8))
        : earned
          ? Math.min(timed ? 3600 : 500, item.targetReps + inc)
          : item.targetReps;
      return {
        ...item,
        sets: light ? Math.max(1, Math.ceil(item.sets * 0.65)) : item.sets,
        targetReps,
        repRange: String(targetReps) + (timed ? 's' : ' reps'),
        intensityGuidance: light
          ? 'Easy effort; no load increase.'
          : 'Keep the same load and controlled form.',
        progressionNote: light
          ? 'Reduced target for recovery, low readiness or a very hard last session.'
          : earned
            ? 'Both recent sessions met this target at easy effort. Try the small increase only if form holds.'
            : 'Repeat the baseline. Build week needs two easy sessions at the full target.',
      };
    }),
  };
}

export function swapOptions(
  item: PlannedExercise,
  day: WorkoutDay,
  profile: UserProfile | null,
  plan: WorkoutPlan,
) {
  const from = EXERCISE_MAP[item.exerciseId];
  if (!profile || !from) return [];
  return EXERCISES.filter(
    (ex) =>
      !day.exercises.some((other) => other.exerciseId === ex.id) &&
      (ex.movementPattern === from.movementPattern ||
        from.primaryMuscles.some((m) => ex.primaryMuscles.includes(m))) &&
      isExerciseEquipmentAvailable(
        ex,
        plan.splitType === 'bodyweight' || !profile.availableEquipment.length
          ? ['bodyweight']
          : profile.availableEquipment,
      ) &&
      isExerciseSafeForLimitations(ex, profile.physicalLimitations) &&
      !(profile.experienceLevel === 'beginner' && ex.difficulty === 'advanced'),
  ).map((ex) => {
    const cfg = GOAL_PARAMS[plan.goal],
      timed = ex.movementPattern === 'core_stability';
    return {
      ...item,
      exerciseId: ex.id,
      alternatives: [],
      targetMuscles: ex.primaryMuscles,
      repRange: timed ? '30-45s' : cfg.repRange,
      targetReps: timed ? 40 : cfg.targetReps,
      restSeconds:
        ex.primaryMuscles.length + ex.secondaryMuscles.length >= 3
          ? cfg.restSeconds
          : Math.max(45, cfg.restSeconds - 30),
      intensityGuidance: cfg.intensity,
      progressionNote: 'New movement: establish a comfortable baseline before progressing.',
    };
  });
}
