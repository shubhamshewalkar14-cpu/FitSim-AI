import { EXERCISES, EXERCISE_MAP } from '@/data/exercises';
import type {
  EquipmentType,
  Exercise,
  FitnessGoal,
  MuscleGroupId,
  PlannedExercise,
  SplitType,
  TrainingLevel,
  UserProfile,
  WorkoutDay,
  WorkoutPlan,
  WorkoutSessionRecord,
} from '@/types/fitness';
import { generateUuid } from '@/lib/utils';

export interface PlanGenerationInput {
  profile: Pick<
    UserProfile,
    | 'fitnessGoal'
    | 'experienceLevel'
    | 'availableEquipment'
    | 'preferredDays'
    | 'sessionDurationMinutes'
    | 'exercisePreferences'
    | 'physicalLimitations'
  >;
  splitType?: SplitType;
  customName?: string;
  customExerciseIds?: string[];
  recentSessions?: WorkoutSessionRecord[];
}

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const GOAL_PARAMS: Record<
  FitnessGoal,
  { repRange: string; targetReps: number; restSeconds: number; intensity: string; label: string }
> = {
  strength: {
    repRange: '4-6',
    targetReps: 5,
    restSeconds: 150,
    intensity: 'RPE 7.5–8.5 (leave 2 reps in reserve)',
    label: 'Strength Progression',
  },
  muscle_gain: {
    repRange: '8-12',
    targetReps: 10,
    restSeconds: 90,
    intensity: 'RPE 7.5–8.5 (controlled 2s eccentric)',
    label: 'Hypertrophy Focus',
  },
  recomposition: {repRange:'8-12',targetReps:10,restSeconds:105,intensity:'Moderate effort with consistent form',label:'Body Recomposition'},
  fat_loss: {
    repRange: '10-15',
    targetReps: 12,
    restSeconds: 60,
    intensity: 'RPE 7–8 (steady pace, crisp form)',
    label: 'Metabolic Conditioning & Lean Mass',
  },
  endurance: {
    repRange: '12-18',
    targetReps: 15,
    restSeconds: 45,
    intensity: 'RPE 6.5–7.5 (sustainable aerobic output)',
    label: 'Muscular Endurance',
  },
  general_fitness: {
    repRange: '8-12',
    targetReps: 10,
    restSeconds: 75,
    intensity: 'RPE 7 (balanced sustainable effort)',
    label: 'General Fitness & Mobility',
  },
};

const LEVEL_SET_BOUNDS: Record<TrainingLevel, { compoundSets: number; isolationSets: number; maxExercises: number }> = {
  beginner: { compoundSets: 3, isolationSets: 2, maxExercises: 5 },
  intermediate: { compoundSets: 3, isolationSets: 3, maxExercises: 6 },
  advanced: { compoundSets: 4, isolationSets: 3, maxExercises: 7 },
};

export function isExerciseEquipmentAvailable(exercise: Exercise, available: EquipmentType[]): boolean {
  return exercise.equipment.every((req) => available.includes(req));
}

export function isExerciseSafeForLimitations(exercise: Exercise, limitations?: string): boolean {
  if (!limitations || !limitations.trim()) return true;
  const text = limitations.toLowerCase();
  if ((text.includes('knee') || text.includes('patella')) && (exercise.id === 'barbell-squat' || exercise.id === 'lunges')) {
    return false;
  }
  if ((text.includes('lower back') || text.includes('lumbar')) && (exercise.id === 'romanian-deadlift' || exercise.id === 'bent-over-row')) {
    return false;
  }
  if ((text.includes('shoulder') || text.includes('rotator')) && (exercise.id === 'shoulder-press' || exercise.id === 'pull-up')) {
    return false;
  }
  return true;
}

export function inferRecommendedSplit(
  daysCount: number,
  equipment: EquipmentType[],
  experience: TrainingLevel
): SplitType {
  const nonBodyweight = equipment.filter((e) => e !== 'bodyweight');
  if (nonBodyweight.length === 0) return 'bodyweight';
  if (daysCount <= 3) return 'full_body';
  if (daysCount === 4) return 'upper_lower';
  if (experience === 'beginner') return 'upper_lower';
  return 'push_pull_legs';
}

export function computeConservativeProgressionNote(
  recentSessions: WorkoutSessionRecord[] | undefined,
  exerciseId: string
): string {
  if (!recentSessions || recentSessions.length === 0) {
    return 'Baseline week: focus on smooth tempo and leave 2–3 reps in reserve.';
  }
  const relevant = recentSessions
    .filter((s) => s.status === 'completed' && s.sets.some((st) => st.exerciseId === exerciseId))
    .sort((a, b) => Date.parse(b.completedAt ?? b.startedAt) - Date.parse(a.completedAt ?? a.startedAt))
    .slice(0, 3);

  if (relevant.length === 0) {
    return 'Establish working weight conservatively with technical control.';
  }

  const latest = relevant[0];
  if (latest.perceivedDifficulty === 'very_hard') {
    return 'Recovery check: previous session felt very hard — maintain or reduce load by 5% today.';
  }
  if (latest.perceivedDifficulty === 'hard') {
    return 'Consolidate current weight and aim to match target reps cleanly.';
  }
  if (latest.perceivedDifficulty === 'easy') {
    return 'Conservative progression ready: increase load by +2.5% to +5% or add 1 rep per set.';
  }
  return 'Steady progression: add 1 rep if all sets felt controlled below RPE 8.';
}

function selectExercisesForFocus(
  focusMuscles: MuscleGroupId[],
  availableEquipment: EquipmentType[],
  experienceLevel: TrainingLevel,
  preferences: string[],
  limitations: string | undefined,
  maxCount: number,
  bodyweightOnly: boolean
): Exercise[] {
  const effectiveEquipment: EquipmentType[] = bodyweightOnly
    ? ['bodyweight']
    : availableEquipment.length > 0
      ? availableEquipment
      : ['bodyweight'];

  const candidates = EXERCISES.filter((ex) => {
    if (bodyweightOnly && !ex.isBodyweight) return false;
    if (!isExerciseEquipmentAvailable(ex, effectiveEquipment)) return false;
    if (!isExerciseSafeForLimitations(ex, limitations)) return false;
    if (experienceLevel === 'beginner' && ex.difficulty === 'advanced') return false;
    return ex.primaryMuscles.some((m) => focusMuscles.includes(m));
  });

  // Never relax eligibility to fill a sparse catalog.
  const pool = candidates;

  const prefLower = preferences.map((p) => p.toLowerCase());
  const scored = pool.map((ex) => {
    let score = 0;
    const isCompound = ex.primaryMuscles.length + ex.secondaryMuscles.length >= 3;
    if (isCompound) score += 4;
    if (ex.primaryMuscles.some((m) => focusMuscles.includes(m))) score += 3;
    if (prefLower.some((p) => ex.name.toLowerCase().includes(p) || ex.primaryMuscles.includes(p as MuscleGroupId))) {
      score += 5;
    }
    if (ex.difficulty === experienceLevel) score += 2;
    return { ex, score };
  });

  scored.sort((a, b) => b.score - a.score);

  const picked: Exercise[] = [];
  const coveredPatterns = new Set<string>();
  for (const item of scored) {
    if (picked.length >= maxCount) break;
    if (coveredPatterns.has(item.ex.movementPattern) && picked.length < maxCount - 1) {
      continue;
    }
    picked.push(item.ex);
    coveredPatterns.add(item.ex.movementPattern);
  }

  for (const item of scored) {
    if (picked.length >= maxCount) break;
    if (!picked.some((p) => p.id === item.ex.id)) {
      picked.push(item.ex);
    }
  }

  return picked;
}

function getDayBlueprint(
  split: SplitType,
  trainingOrdinal: number
): { title: string; muscles: MuscleGroupId[]; warmup: string } {
  if (split === 'full_body' || split === 'bodyweight') {
    const isVariantA = trainingOrdinal % 2 === 0;
    return isVariantA
      ? {
          title: split === 'bodyweight' ? 'Bodyweight Full Body A' : 'Full Body Strength & Balance A',
          muscles: ['quadriceps', 'glutes', 'chest', 'back', 'abdominals'],
          warmup: '5 min brisk walk or jumping jacks + hip circles, scapular push-ups, and 10 bodyweight squats.',
        }
      : {
          title: split === 'bodyweight' ? 'Bodyweight Full Body B' : 'Full Body Strength & Balance B',
          muscles: ['hamstrings', 'glutes', 'shoulders', 'back', 'biceps', 'triceps', 'abdominals'],
          warmup: '5 min dynamic mobility + arm circles, inchworms, and bodyweight reverse lunges.',
        };
  }

  if (split === 'upper_lower') {
    const isUpper = trainingOrdinal % 2 === 0;
    return isUpper
      ? {
          title: `Upper Body ${Math.floor(trainingOrdinal / 2) + 1}`,
          muscles: ['chest', 'back', 'shoulders', 'biceps', 'triceps'],
          warmup: '5 min arm swings, band/wall slides, scapular retractions, and 1 light warm-up pressing set.',
        }
      : {
          title: `Lower Body & Core ${Math.floor(trainingOrdinal / 2) + 1}`,
          muscles: ['quadriceps', 'hamstrings', 'glutes', 'abdominals'],
          warmup: '5 min leg swings, ankle mobility rocks, glute bridges, and 2 light ramp-up sets.',
        };
  }

  if (split === 'push_pull_legs') {
    const mod = trainingOrdinal % 3;
    if (mod === 0) {
      return {
        title: 'Push (Chest, Shoulders & Triceps)',
        muscles: ['chest', 'shoulders', 'triceps'],
        warmup: '5 min shoulder circles, thoracic rotations, and light incline/wall push-ups.',
      };
    }
    if (mod === 1) {
      return {
        title: 'Pull (Back, Biceps & Forearms)',
        muscles: ['back', 'biceps', 'forearms'],
        warmup: '5 min cat-cow, dead hangs or scapular pulls, and light row warm-up.',
      };
    }
    return {
      title: 'Legs & Core',
      muscles: ['quadriceps', 'hamstrings', 'glutes', 'abdominals'],
      warmup: '5 min dynamic hip flexor stretch, bodyweight squats, and glute activation.',
    };
  }

  return {
    title: 'Custom Mixed Training',
    muscles: ['chest', 'back', 'quadriceps', 'shoulders', 'abdominals'],
    warmup: '5 min light cardio pulse raiser and joint-specific dynamic mobility.',
  };
}

// Estimate only: preparation, work, inter-set rest and transitions, not a prescribed tempo.
export function estimateWorkoutMinutes(items: PlannedExercise[]) {
  return items.length ? Math.ceil((300 + items.reduce((total, ex) => total +
    ex.sets * ex.targetReps * (EXERCISE_MAP[ex.exerciseId].movementPattern === 'core_stability' ? 1 : 3) +
    Math.max(0, ex.sets - 1) * ex.restSeconds + 60, 0)) / 60) : 0;
}

export function generateDeterministicWorkoutPlan(input: PlanGenerationInput): WorkoutPlan {
  const { profile, recentSessions } = input;
  const preferredDays = profile.preferredDays.length > 0 ? profile.preferredDays : ['Mon', 'Wed', 'Fri'];
  const split =
    input.splitType ?? inferRecommendedSplit(preferredDays.length, profile.availableEquipment, profile.experienceLevel);

  const goalCfg = GOAL_PARAMS[profile.fitnessGoal];
  const levelCfg = LEVEL_SET_BOUNDS[profile.experienceLevel];
  const durationScale = Math.max(3, Math.min(levelCfg.maxExercises, Math.round(profile.sessionDurationMinutes / 10)));
  const bodyweightOnly = split === 'bodyweight';

  const eligible = (ex: Exercise) =>
    isExerciseEquipmentAvailable(ex, bodyweightOnly ? ['bodyweight'] : profile.availableEquipment.length ? profile.availableEquipment : ['bodyweight']) &&
    isExerciseSafeForLimitations(ex, profile.physicalLimitations) &&
    !(profile.experienceLevel === 'beginner' && ex.difficulty === 'advanced');
  let trainingOrdinal = 0;

  const days: WorkoutDay[] = WEEK_DAYS.map((dayName, dayIndex) => {
    const isTrainingDay = preferredDays.includes(dayName);
    if (!isTrainingDay) {
      return {
        id: generateUuid(),
        dayIndex,
        dayName,
        title: 'Active Recovery & Mobility',
        isRestDay: true,
        warmupGuidance: 'Optional 20–30 min low-intensity walk and gentle stretching.',
        estimatedMinutes: 20,
        exercises: [],
      };
    }

    const blueprint = getDayBlueprint(split, trainingOrdinal);
    trainingOrdinal += 1;

    let selected: Exercise[];
    if (split === 'custom' && input.customExerciseIds && input.customExerciseIds.length > 0) {
      selected = input.customExerciseIds
        .map((id) => EXERCISE_MAP[id])
        .filter((e): e is Exercise => Boolean(e) && eligible(e))
        .slice(0, durationScale);
    } else {
      selected = selectExercisesForFocus(
        blueprint.muscles,
        profile.availableEquipment,
        profile.experienceLevel,
        profile.exercisePreferences,
        profile.physicalLimitations,
        durationScale,
        bodyweightOnly
      );
    }

    const plannedExercises: PlannedExercise[] = selected.map((ex, idx) => {
      const isCompound = ex.primaryMuscles.length + ex.secondaryMuscles.length >= 3;
      const sets = isCompound ? levelCfg.compoundSets : levelCfg.isolationSets;
      const isTimedIsometric = ex.movementPattern === 'core_stability';

      return {
        id: generateUuid(),
        exerciseId: ex.id,
        orderIndex: idx,
        sets,
        repRange: isTimedIsometric ? '30-45s' : goalCfg.repRange,
        targetReps: isTimedIsometric ? 40 : goalCfg.targetReps,
        restSeconds: isCompound ? goalCfg.restSeconds : Math.max(45, goalCfg.restSeconds - 30),
        intensityGuidance: goalCfg.intensity,
        targetMuscles: ex.primaryMuscles,
        alternatives: ex.alternatives.filter((id) => EXERCISE_MAP[id] && eligible(EXERCISE_MAP[id])),
        progressionNote: computeConservativeProgressionNote(recentSessions, ex.id),
      };
    });

    const estimate = () => estimateWorkoutMinutes(plannedExercises);
    while (plannedExercises.length > 1 && estimate() > profile.sessionDurationMinutes) plannedExercises.pop();

    return {
      id: generateUuid(),
      dayIndex,
      dayName,
      title: blueprint.title,
      isRestDay: false,
      warmupGuidance: profile.physicalLimitations?.trim()
        ? 'Warm-up selection needs review against your stated limitations; no automatic movement-specific warm-up is prescribed.'
        : blueprint.warmup,
      estimatedMinutes: estimate(),
      exercises: plannedExercises,
    };
  });

  const splitLabel =
    split === 'full_body'
      ? 'Full-Body'
      : split === 'upper_lower'
        ? 'Upper / Lower'
        : split === 'push_pull_legs'
          ? 'Push / Pull / Legs'
          : split === 'bodyweight'
            ? 'Bodyweight'
            : 'Custom';

  const equipmentSummary =
    bodyweightOnly || profile.availableEquipment.length === 0
      ? 'bodyweight movements'
      : profile.availableEquipment.join(', ');

  return {
    id: generateUuid(),
    name: input.customName?.trim() || `${splitLabel} — ${goalCfg.label}`,
    splitType: split,
    goal: profile.fitnessGoal,
    experienceLevel: profile.experienceLevel,
    daysPerWeek: preferredDays.length,
    rationale: `Generated deterministically for ${profile.experienceLevel} level targeting ${profile.fitnessGoal.replace('_', ' ')} across ${preferredDays.length} days/week (~${profile.sessionDurationMinutes} min/session) using ${equipmentSummary}.${profile.physicalLimitations ? ` Filtered around stated limitation: "${profile.physicalLimitations}".` : ''}`,
    progressionRule:
      'Conservative double-progression: complete all prescribed sets at the top of the rep range with RPE ≤ 8 before increasing load by 2.5–5%. Hold or reduce load by 5% after very hard sessions.',
    createdAt: new Date().toISOString(),
    isActive: true,
    days,
  };
}
